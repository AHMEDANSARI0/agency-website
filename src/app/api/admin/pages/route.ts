import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "@/lib/validation/zod";
import type { PageDocument, PageSectionBlock, PageSectionType } from "@/types/content";
import { hasPermission } from "@/lib/auth/rbac";
import { requireAdminApiAuth } from "@/lib/auth/server";
import {
  revalidateAllPublicContent,
  revalidateCustomPagePaths,
} from "@/lib/cache/public-cache";
import { db } from "@/lib/database";
import { isPageDocumentLive } from "@/lib/pages/page-publication";
import { queueIndexNow } from "@/lib/seo/indexnow";
import { extractClientIp } from "@/lib/security/rate-limit";
import { sanitizePlainText, sanitizeSlug } from "@/lib/validation/common";
import { sanitizeExtraSectionConfig } from "@/lib/pages/section-config-extras";
import {
  CONTENT_BLOCK_TYPE,
  isContentBlockKind,
  sanitizeContentBlockConfig,
} from "@/features/content-blocks/content-blocks";
import { sanitizeNeuralBlockConfig } from "@/features/home-neural/neural-sanitize";
import {
  customPagePath,
  isBuiltInPageSlug,
  isCustomPageSlug,
  promotePageLinksToLive,
  stripLinksFromSettings,
} from "@/features/pages/custom-pages";
import {
  PREVIEWABLE_SITE_ROUTES,
  buildDefaultInnerPageSections,
} from "@/features/admin/page-builder/studio-routes";
import { withAdminApiFailureLog } from "@/features/system/admin-api-failures";

const ALLOWED_SECTION_TYPES: [PageSectionType, ...PageSectionType[]] = [
  "hero",
  "trust_strip",
  "problems_outcomes",
  "flagship_systems",
  "services_overview",
  "interactive_demos_preview",
  "how_it_works",
  "workflow_demo",
  "industry_use_cases",
  "architecture_governance",
  "roi_framing",
  "case_studies_highlight",
  "founder_intro",
  "insights_preview",
  "team_preview",
  "testimonials",
  "faq_section",
  "cta_banner",
  "rich_text",
  "neural_block",
  "content_block",
];

const sectionSchema = z.object({
  id: z.string().min(1).max(80),
  type: z.enum(ALLOWED_SECTION_TYPES),
  // Phase 47: content and text blocks may have no heading; every other section needs one (refine below).
  title: z.string().trim().max(160),
  subtitle: z.string().max(300).optional(),
  isVisible: z.boolean(),
  order: z.number().int().min(0).max(100),
  config: z
    .object({
      markdown: z.string().max(8000).optional(),
      ctaLabel: z.string().max(80).optional(),
      ctaHref: z.string().max(200).optional(),
      bannerVariant: z.enum(["default", "image", "editorial"]).optional(),
      badgeLabel: z.string().max(120).optional(),
      watermarkLabel: z.string().max(40).optional(),
    })
    .passthrough()
    .optional(),
}).refine(
  // Phase 41: a content block must name one of the known designs.
  (sec) => sec.type !== CONTENT_BLOCK_TYPE || isContentBlockKind(sec.config?.block),
  { message: "Unknown content block design." }
).refine((sec) => sec.type === CONTENT_BLOCK_TYPE || sec.type === "rich_text" || sec.title.length > 0, {
  message: "Every section needs a heading.",
  path: ["title"],
});

const seoSchema = z.object({
  seoTitle: z.string().max(120).optional(),
  seoDescription: z.string().max(240).optional(),
  canonicalUrl: z.string().max(240).optional(),
  ogTitle: z.string().max(120).optional(),
  ogDescription: z.string().max(240).optional(),
  ogImageUrl: z.string().max(300).optional(),
  noIndex: z.boolean().optional(),
});

type SeoInput = z.infer<typeof seoSchema>;

/**
 * Phase 35: `title`, `seo` and `scheduledFor` are optional — the theme editor
 * only sends sections now (title & SEO live in Admin → Pages), and whatever is
 * omitted keeps its saved value instead of being overwritten.
 */
const savePageSchema = z.object({
  id: z.string().max(80).optional(),
  slug: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(140).optional(),
  sections: z.array(sectionSchema).min(1).max(30),
  publish: z.boolean().optional(),
  scheduledFor: z.string().max(64).nullable().optional(),
  seo: seoSchema.optional(),
});

/** Admin → Pages: title, SEO, schedule and publish state — never the sections. */
const patchPageSchema = z.object({
  slug: z.string().trim().min(1).max(80),
  action: z.enum(["save", "publish", "unpublish"]),
  title: z.string().trim().min(1).max(140).optional(),
  scheduledFor: z.string().max(64).nullable().optional(),
  seo: seoSchema.optional(),
});

function mergeDraftSeo(
  base: PageDocument["seo"] | undefined,
  seo: SeoInput | undefined
): PageDocument["seo"] {
  const pick = (value: string | undefined, max: number, fallback: string | undefined) =>
    typeof value === "string" ? sanitizePlainText(value, max) : fallback;
  return {
    seoTitle: pick(seo?.seoTitle, 120, base?.seoTitle),
    seoDescription: pick(seo?.seoDescription, 240, base?.seoDescription),
    canonicalUrl: pick(seo?.canonicalUrl, 240, base?.canonicalUrl),
    ogTitle: pick(seo?.ogTitle, 120, base?.ogTitle),
    ogDescription: pick(seo?.ogDescription, 240, base?.ogDescription),
    ogImageUrl: pick(seo?.ogImageUrl, 300, base?.ogImageUrl),
    noIndex: seo?.noIndex ?? base?.noIndex ?? false,
  };
}

/** `undefined` keeps the saved schedule; `null`/"" clears it. */
function resolveScheduledFor(
  input: string | null | undefined,
  existing: PageDocument | null
): string | null {
  if (input === undefined) return existing?.scheduledFor ?? null;
  if (!input) return null;
  return Number.isFinite(Date.parse(input)) ? new Date(input).toISOString() : null;
}

function isFutureDate(iso: string | null): boolean {
  return Boolean(iso) && Date.parse(String(iso)) > Date.now();
}

function defaultPageTitle(slug: string): string {
  return PREVIEWABLE_SITE_ROUTES.find((r) => r.slug === slug)?.label.split(" (")[0] ?? slug;
}

async function handleGET(request: Request) {
  const auth = await requireAdminApiAuth(request, "content:edit_any");
  if (!auth.ok) return auth.response;

  const pages = await db.listPages();
  return NextResponse.json({
    pages,
    canPublish: hasPermission(
      auth.user.role,
      "content:publish",
      auth.settings.rolePolicies
    ),
  });
}

async function handlePUT(request: Request) {
  const auth = await requireAdminApiAuth(request, "content:edit_any");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = savePageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid page layout payload." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const wantsPublish = Boolean(data.publish);
  const canPublish = hasPermission(
    auth.user.role,
    "content:publish",
    auth.settings.rolePolicies
  );

  if (wantsPublish && !canPublish) {
    return NextResponse.json(
      { error: "Your role does not have permission to publish pages directly. Save as draft instead." },
      { status: 403 }
    );
  }

  const cleanSlug = data.slug === "home" ? "home" : sanitizeSlug(data.slug);
  if (!cleanSlug) {
    return NextResponse.json({ error: "Invalid page slug." }, { status: 400 });
  }
  if (!isBuiltInPageSlug(cleanSlug) && !isCustomPageSlug(cleanSlug)) {
    return NextResponse.json({ error: `/${cleanSlug} is reserved by the system. Choose another page URL.` }, { status: 400 });
  }

  const existing = await db.getPageBySlug(cleanSlug);

  const safeAssetOrHref = (val: unknown, maxLen = 300): string | undefined => {
    if (typeof val !== "string") return undefined;
    const t = val.trim().slice(0, maxLen);
    if (!t) return "";
    if (t.startsWith("/") && !t.startsWith("//") && !/[\\\u0000-\u0020]/.test(t)) {
      return t;
    }
    if (/^https?:\/\//i.test(t) && !/[\\\u0000-\u0020]/.test(t)) {
      return t;
    }
    return undefined;
  };

  const sanitizedBlocks: PageSectionBlock[] = data.sections.map((sec, idx) => {
    const rawCfg = (sec.config ?? {}) as Record<string, unknown>;
    const partnerItems = Array.isArray(rawCfg.partnerItems)
      ? rawCfg.partnerItems.slice(0, 12).map((item, pIdx) => {
          const obj = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
          return {
            id: sanitizePlainText(String(obj.id || `pt_${pIdx + 1}`), 40),
            name: sanitizePlainText(String(obj.name || ""), 48),
            subtext: sanitizePlainText(String(obj.subtext || ""), 48),
            badge: sanitizePlainText(String(obj.badge || ""), 12),
            logoUrl: safeAssetOrHref(obj.logoUrl, 300) || "",
          };
        }).filter((p) => p.name.length > 0)
      : undefined;

    const capabilities = Array.isArray(rawCfg.capabilities)
      ? rawCfg.capabilities.slice(0, 8).map((item, cIdx) => {
          const obj = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
          return {
            id: sanitizePlainText(String(obj.id || `cap_${cIdx + 1}`), 40),
            tag: sanitizePlainText(String(obj.tag || ""), 36),
            title: sanitizePlainText(String(obj.title || ""), 80),
            description: sanitizePlainText(String(obj.description || ""), 220),
          };
        }).filter((c) => c.title.length > 0)
      : undefined;

    const innerCards = Array.isArray(rawCfg.innerCards)
      ? rawCfg.innerCards.slice(0, 12).map((item, iIdx) => {
          const obj = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
          const bullets = Array.isArray(obj.bullets)
            ? obj.bullets
                .slice(0, 8)
                .map((b) => sanitizePlainText(String(b || ""), 180))
                .filter((b) => b.length > 0)
            : undefined;
          return {
            id: sanitizePlainText(String(obj.id || `ic_${iIdx + 1}`), 48),
            tag: sanitizePlainText(String(obj.tag || ""), 40),
            title: sanitizePlainText(String(obj.title || ""), 120),
            description: sanitizePlainText(String(obj.description || ""), 420),
            ...(bullets && bullets.length > 0 ? { bullets } : {}),
          };
        }).filter((c) => c.title.length > 0)
      : undefined;

    return {
      id: sanitizePlainText(sec.id, 80) || `sec_${randomBytes(4).toString("hex")}`,
      type: sec.type,
      title: sanitizePlainText(sec.title, 160),
      subtitle: sec.subtitle ? sanitizePlainText(sec.subtitle, 300) : undefined,
      isVisible: sec.isVisible,
      order: idx + 1,
      config: {
        markdown:
          typeof rawCfg.markdown === "string"
            ? rawCfg.markdown.slice(0, 8000)
            : undefined,
        ctaLabel:
          typeof rawCfg.ctaLabel === "string"
            ? sanitizePlainText(rawCfg.ctaLabel, 80)
            : undefined,
        ctaHref:
          typeof rawCfg.ctaHref === "string"
            ? sanitizePlainText(rawCfg.ctaHref, 200)
            : undefined,
        ...(typeof rawCfg.badgeLabel === "string"
          ? { badgeLabel: sanitizePlainText(rawCfg.badgeLabel, 120) }
          : {}),
        ...(typeof rawCfg.watermarkLabel === "string"
          ? { watermarkLabel: sanitizePlainText(rawCfg.watermarkLabel, 40) }
          : {}),
        ...(typeof rawCfg.secondParagraph === "string"
          ? { secondParagraph: sanitizePlainText(rawCfg.secondParagraph, 500) }
          : {}),
        ...(typeof rawCfg.stat1Value === "string"
          ? { stat1Value: sanitizePlainText(rawCfg.stat1Value, 24) }
          : {}),
        ...(typeof rawCfg.stat1Label === "string"
          ? { stat1Label: sanitizePlainText(rawCfg.stat1Label, 64) }
          : {}),
        ...(typeof rawCfg.stat2Value === "string"
          ? { stat2Value: sanitizePlainText(rawCfg.stat2Value, 24) }
          : {}),
        ...(typeof rawCfg.stat2Label === "string"
          ? { stat2Label: sanitizePlainText(rawCfg.stat2Label, 64) }
          : {}),
        ...(typeof rawCfg.centerBrandLabel === "string"
          ? { centerBrandLabel: sanitizePlainText(rawCfg.centerBrandLabel, 48) }
          : {}),
        ...(typeof rawCfg.videoCtaLabel === "string"
          ? { videoCtaLabel: sanitizePlainText(rawCfg.videoCtaLabel, 48) }
          : {}),
        ...(safeAssetOrHref(rawCfg.videoCtaHref, 240) !== undefined
          ? { videoCtaHref: safeAssetOrHref(rawCfg.videoCtaHref, 240) }
          : {}),
        ...(safeAssetOrHref(rawCfg.marqueeImageUrl, 300) !== undefined
          ? { marqueeImageUrl: safeAssetOrHref(rawCfg.marqueeImageUrl, 300) }
          : {}),
        ...(safeAssetOrHref(rawCfg.bentoLeftImageUrl, 300) !== undefined
          ? { bentoLeftImageUrl: safeAssetOrHref(rawCfg.bentoLeftImageUrl, 300) }
          : {}),
        ...(safeAssetOrHref(rawCfg.bentoCenterImageUrl, 300) !== undefined
          ? { bentoCenterImageUrl: safeAssetOrHref(rawCfg.bentoCenterImageUrl, 300) }
          : {}),
        ...(safeAssetOrHref(rawCfg.bannerImageUrl, 300) !== undefined
          ? { bannerImageUrl: safeAssetOrHref(rawCfg.bannerImageUrl, 300) }
          : {}),
        ...(safeAssetOrHref(rawCfg.hoverImageUrl, 300) !== undefined
          ? { hoverImageUrl: safeAssetOrHref(rawCfg.hoverImageUrl, 300) }
          : {}),
        ...(typeof rawCfg.counterValue === "string"
          ? { counterValue: sanitizePlainText(rawCfg.counterValue, 24) }
          : {}),
        ...(typeof rawCfg.counterLabel === "string"
          ? { counterLabel: sanitizePlainText(rawCfg.counterLabel, 64) }
          : {}),
        ...(typeof rawCfg.showBentoGrid === "boolean"
          ? { showBentoGrid: rawCfg.showBentoGrid }
          : {}),
        ...(typeof rawCfg.secondaryCtaLabel === "string"
          ? { secondaryCtaLabel: sanitizePlainText(rawCfg.secondaryCtaLabel, 80) }
          : {}),
        ...(typeof rawCfg.secondaryCtaHref === "string"
          ? { secondaryCtaHref: sanitizePlainText(rawCfg.secondaryCtaHref, 200) }
          : {}),
        ...(typeof rawCfg.sectionEyebrow === "string"
          ? { sectionEyebrow: sanitizePlainText(rawCfg.sectionEyebrow, 120) }
          : {}),
        ...(typeof rawCfg.sectionHeading === "string"
          ? { sectionHeading: sanitizePlainText(rawCfg.sectionHeading, 260) }
          : {}),
        ...(typeof rawCfg.accentPhrase === "string"
          ? { accentPhrase: sanitizePlainText(rawCfg.accentPhrase, 120) }
          : {}),
        ...(typeof rawCfg.sectionHeadingSuffix === "string"
          ? { sectionHeadingSuffix: sanitizePlainText(rawCfg.sectionHeadingSuffix, 180) }
          : {}),
        ...(typeof rawCfg.cardEyebrow === "string"
          ? { cardEyebrow: sanitizePlainText(rawCfg.cardEyebrow, 100) }
          : {}),
        ...(typeof rawCfg.cardTitle === "string"
          ? { cardTitle: sanitizePlainText(rawCfg.cardTitle, 140) }
          : {}),
        ...(typeof rawCfg.bodyParagraph1 === "string"
          ? { bodyParagraph1: sanitizePlainText(rawCfg.bodyParagraph1, 900) }
          : {}),
        ...(typeof rawCfg.bodyParagraph2 === "string"
          ? { bodyParagraph2: sanitizePlainText(rawCfg.bodyParagraph2, 900) }
          : {}),
        ...(typeof rawCfg.bodyParagraph3 === "string"
          ? { bodyParagraph3: sanitizePlainText(rawCfg.bodyParagraph3, 900) }
          : {}),
        ...(typeof rawCfg.secondaryEyebrow === "string"
          ? { secondaryEyebrow: sanitizePlainText(rawCfg.secondaryEyebrow, 120) }
          : {}),
        ...(typeof rawCfg.secondaryHeading === "string"
          ? { secondaryHeading: sanitizePlainText(rawCfg.secondaryHeading, 200) }
          : {}),
        ...(typeof rawCfg.secondaryDescription === "string"
          ? { secondaryDescription: sanitizePlainText(rawCfg.secondaryDescription, 500) }
          : {}),
        ...(typeof rawCfg.showBodySection === "boolean"
          ? { showBodySection: rawCfg.showBodySection }
          : {}),
        ...(typeof rawCfg.showSecondarySection === "boolean"
          ? { showSecondarySection: rawCfg.showSecondarySection }
          : {}),
        ...(partnerItems ? { partnerItems } : {}),
        ...(capabilities ? { capabilities } : {}),
        ...(innerCards ? { innerCards } : {}),
        ...sanitizeExtraSectionConfig(rawCfg, safeAssetOrHref),
        ...(sec.type === "neural_block" ? sanitizeNeuralBlockConfig(rawCfg, safeAssetOrHref) : {}),
        ...(sec.type === CONTENT_BLOCK_TYPE ? sanitizeContentBlockConfig(rawCfg) : {}),
        ...(sec.type === "hero" &&
        (rawCfg.bannerVariant === "default" ||
          rawCfg.bannerVariant === "image" ||
          rawCfg.bannerVariant === "editorial")
          ? { bannerVariant: rawCfg.bannerVariant }
          : {}),
      },
    };
  });

  const scheduledFor = resolveScheduledFor(data.scheduledFor, existing ?? null);
  const isFutureScheduled = isFutureDate(scheduledFor);

  const nextStatus: PageDocument["status"] = wantsPublish
    ? isFutureScheduled
      ? existing?.status === "published"
        ? "published"
        : "scheduled"
      : "published"
    : existing?.status === "published"
      ? "published"
      : "draft";

  const nextDraftSeo = mergeDraftSeo(existing?.draftSeo ?? existing?.seo, data.seo);

  const promoteToLiveNow = wantsPublish && !isFutureScheduled;
  const promoteNewScheduledDoc =
    wantsPublish && isFutureScheduled && existing?.status !== "published";

  const pageDoc: PageDocument = {
    id: existing?.id || data.id || `page_${randomBytes(6).toString("hex")}`,
    slug: cleanSlug,
    title: data.title
      ? sanitizePlainText(data.title, 140)
      : existing?.title || defaultPageTitle(cleanSlug),
    status: nextStatus,
    scheduledFor,
    draftSections: sanitizedBlocks,
    sections:
      promoteToLiveNow || promoteNewScheduledDoc
        ? structuredClone(sanitizedBlocks)
        : existing?.sections ?? [],
    seo:
      promoteToLiveNow || promoteNewScheduledDoc
        ? structuredClone(nextDraftSeo)
        : existing?.seo ?? { noIndex: false },
    draftSeo: structuredClone(nextDraftSeo),
    updatedAt: new Date().toISOString(),
    updatedBy: auth.user.name,
  };

  const saved = await db.savePage(pageDoc);

  if (wantsPublish) {
    revalidateAllPublicContent();
    if (isCustomPageSlug(saved.slug)) revalidateCustomPagePaths(saved.slug);
  }
  await db.recordAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: wantsPublish ? "page.published" : "page.draft_saved",
    entityType: "page",
    entityId: saved.slug,
    summary: `${wantsPublish ? "Published" : "Saved draft"} section layout for page "${saved.title}" (${saved.draftSections.length} sections).`,
    ipAddress: extractClientIp(request.headers),
  });
  if (wantsPublish) {
    await pingPageChange(saved, existing, { id: auth.user.id, email: auth.user.email, role: auth.user.role, ip: extractClientIp(request.headers) }, "page published");
  }


  return NextResponse.json({ ok: true, page: saved });
}

/**
 * Phase 35 — Admin → Pages: update a page's title, SEO/meta and schedule, or
 * publish / unpublish it, without touching its sections (those are edited in
 * the theme editor). Publishing promotes the saved draft sections + draft SEO.
 */
async function handlePATCH(request: Request) {
  const auth = await requireAdminApiAuth(request, "content:edit_any");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = patchPageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid page details." },
      { status: 400 }
    );
  }
  const data = parsed.data;
  const canPublish = hasPermission(auth.user.role, "content:publish", auth.settings.rolePolicies);
  if (data.action !== "save" && !canPublish) {
    return NextResponse.json(
      { error: "Your role cannot publish or unpublish pages. Save the details as a draft instead." },
      { status: 403 }
    );
  }

  const cleanSlug = data.slug === "home" ? "home" : sanitizeSlug(data.slug);
  if (!cleanSlug || (!isBuiltInPageSlug(cleanSlug) && !isCustomPageSlug(cleanSlug))) {
    return NextResponse.json({ error: "Unknown page." }, { status: 400 });
  }
  if (data.action === "unpublish" && !isCustomPageSlug(cleanSlug)) {
    return NextResponse.json(
      { error: "Built-in pages are always online. Only pages you created can be unpublished." },
      { status: 400 }
    );
  }

  const existing = await db.getPageBySlug(cleanSlug);
  if (!existing && (cleanSlug === "home" || !isBuiltInPageSlug(cleanSlug))) {
    return NextResponse.json({ error: "Page not found." }, { status: 404 });
  }

  // Built-in pages that were never saved start from their default layout.
  const draftSections = structuredClone(
    existing?.draftSections ?? existing?.sections ?? buildDefaultInnerPageSections(cleanSlug)
  );
  const draftSeo = mergeDraftSeo(existing?.draftSeo ?? existing?.seo, data.seo);
  const scheduledFor = resolveScheduledFor(data.scheduledFor, existing ?? null);
  const scheduleInFuture = isFutureDate(scheduledFor);
  const wasPublished = existing?.status === "published";

  let status: PageDocument["status"] = existing?.status ?? "draft";
  let liveSections = existing?.sections ?? [];
  let liveSeo = existing?.seo ?? { noIndex: false };
  if (data.action === "publish") {
    if (scheduleInFuture && !wasPublished) {
      status = "scheduled";
      liveSections = structuredClone(draftSections);
      liveSeo = structuredClone(draftSeo);
    } else if (!scheduleInFuture) {
      status = "published";
      liveSections = structuredClone(draftSections);
      liveSeo = structuredClone(draftSeo);
    }
  } else if (data.action === "unpublish") {
    status = "draft";
  }

  const pageDoc: PageDocument = {
    id: existing?.id || `page_${randomBytes(6).toString("hex")}`,
    slug: cleanSlug,
    title: data.title
      ? sanitizePlainText(data.title, 140)
      : existing?.title || defaultPageTitle(cleanSlug),
    status,
    scheduledFor,
    draftSections,
    sections: liveSections,
    seo: liveSeo,
    draftSeo,
    updatedAt: new Date().toISOString(),
    updatedBy: auth.user.name,
  };
  const saved = await db.savePage(pageDoc);

  if (data.action !== "save") {
    if (data.action === "publish" && isCustomPageSlug(cleanSlug)) {
      // Header/footer links added with the page go live together with it.
      const [liveSettings, draftSettings] = await Promise.all([
        db.getSiteSettings(),
        db.getSiteSettingsDraft(),
      ]);
      const promoted = promotePageLinksToLive(liveSettings, draftSettings, customPagePath(cleanSlug));
      if (promoted) await db.saveSiteSettings(promoted);
    }
    revalidateAllPublicContent();
    if (isCustomPageSlug(cleanSlug)) revalidateCustomPagePaths(cleanSlug);
  }

  const actionLabel =
    data.action === "publish" ? "Published" : data.action === "unpublish" ? "Unpublished" : "Saved details of";
  await db.recordAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action:
      data.action === "publish"
        ? "page.published"
        : data.action === "unpublish"
          ? "page.unpublished"
          : "page.draft_saved",
    entityType: "page",
    entityId: saved.slug,
    summary: `${actionLabel} page "${saved.title}" (/${saved.slug === "home" ? "" : saved.slug}) from Admin → Pages.`,
    ipAddress: extractClientIp(request.headers),
  });
  if (data.action !== "save") {
    await pingPageChange(saved, existing, { id: auth.user.id, email: auth.user.email, role: auth.user.role, ip: extractClientIp(request.headers) }, `page ${data.action === "publish" ? "published" : "unpublished"}`);
  }

  return NextResponse.json({ ok: true, page: saved, serverNow: Date.now() });
}

/**
 * Phase 43 (C3): tell IndexNow when what visitors see on a page changed
 * (publish, live update, unpublish). Draft saves never ping.
 */
async function pingPageChange(
  saved: PageDocument,
  existing: PageDocument | null | undefined,
  actor: { id: string; email: string; role: import("@/types/auth").UserRole; ip?: string },
  reason: string
): Promise<void> {
  const wasLive = isPageDocumentLive(existing ?? null);
  const isLive = isPageDocumentLive(saved);
  if (!wasLive && !isLive) return;
  if (existing && existing.liveUpdatedAt && saved.liveUpdatedAt === existing.liveUpdatedAt && wasLive === isLive) return;
  await queueIndexNow({ paths: [saved.slug === "home" ? "/" : `/${saved.slug}`], actor, reason });
}

/** Deletes an owner-created page (built-in pages can only be edited). */
async function handleDELETE(request: Request) {
  const auth = await requireAdminApiAuth(request, "content:publish");
  if (!auth.ok) return auth.response;
  const slug = sanitizeSlug(new URL(request.url).searchParams.get("slug") ?? "");
  if (!isCustomPageSlug(slug)) {
    return NextResponse.json({ error: "Only pages you created can be deleted." }, { status: 400 });
  }
  const existing = await db.getPageBySlug(slug);
  if (!existing) return NextResponse.json({ error: "Page not found." }, { status: 404 });
  await db.deletePage(slug);
  // Drop menu/footer links to the removed page so the live site never shows a dead link.
  const href = customPagePath(slug);
  const [liveSettings, draftSettings] = await Promise.all([db.getSiteSettings(), db.getSiteSettingsDraft()]);
  await db.saveSiteSettings(stripLinksFromSettings(liveSettings, href));
  await db.saveSiteSettingsDraft(stripLinksFromSettings(draftSettings, href));
  revalidateAllPublicContent();
  revalidateCustomPagePaths(slug);
  await db.recordAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "page.deleted",
    entityType: "page",
    entityId: slug,
    summary: `Deleted page "${existing.title}" (/${slug}).`,
    ipAddress: extractClientIp(request.headers),
  });
  if (isPageDocumentLive(existing)) {
    await queueIndexNow({
      paths: [`/${slug}`],
      actor: { id: auth.user.id, email: auth.user.email, role: auth.user.role, ip: extractClientIp(request.headers) },
      reason: "page deleted",
    });
  }
  return NextResponse.json({ ok: true, slug });
}

// Phase 47: 4xx/5xx answers are counted for Admin → Diagnostics → Builder & publishing self-test.
export const GET = withAdminApiFailureLog("/api/admin/pages", handleGET);
export const PUT = withAdminApiFailureLog("/api/admin/pages", handlePUT);
export const PATCH = withAdminApiFailureLog("/api/admin/pages", handlePATCH);
export const DELETE = withAdminApiFailureLog("/api/admin/pages", handleDELETE);
