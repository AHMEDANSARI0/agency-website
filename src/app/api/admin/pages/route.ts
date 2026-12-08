import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "@/lib/validation/zod";
import type { PageDocument, PageSectionBlock, PageSectionType } from "@/types/content";
import { hasPermission } from "@/lib/auth/rbac";
import { requireAdminApiAuth } from "@/lib/auth/server";
import { revalidateAllPublicContent, revalidatePublicContent } from "@/lib/cache/public-cache";
import { db } from "@/lib/database";
import { extractClientIp } from "@/lib/security/rate-limit";
import { sanitizePlainText, sanitizeSlug } from "@/lib/validation/common";
import { normalizeHeroCanvasConfig } from "@/types/hero-canvas";
import { sanitizeExtraSectionConfig } from "@/lib/pages/section-config-extras";
import { sanitizeNeuralBlockConfig } from "@/features/home-neural/neural-sanitize";
import {
  customPagePath,
  isBuiltInPageSlug,
  isCustomPageSlug,
  stripLinksFromSettings,
} from "@/features/pages/custom-pages";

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
];

const sectionSchema = z.object({
  id: z.string().min(1).max(80),
  type: z.enum(ALLOWED_SECTION_TYPES),
  title: z.string().trim().min(1).max(160),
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
});

const savePageSchema = z.object({
  id: z.string().max(80).optional(),
  slug: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(140),
  sections: z.array(sectionSchema).min(1).max(30),
  publish: z.boolean().optional(),
  scheduledFor: z.string().max(64).nullable().optional(),
  seo: z
    .object({
      seoTitle: z.string().max(120).optional(),
      seoDescription: z.string().max(240).optional(),
      canonicalUrl: z.string().max(240).optional(),
      ogTitle: z.string().max(120).optional(),
      ogDescription: z.string().max(240).optional(),
      ogImageUrl: z.string().max(300).optional(),
      noIndex: z.boolean().optional(),
    })
    .optional(),
});

export async function GET(request: Request) {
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

export async function PUT(request: Request) {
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
        ...(sec.type === "hero" &&
        (rawCfg.bannerVariant === "default" ||
          rawCfg.bannerVariant === "image" ||
          rawCfg.bannerVariant === "editorial")
          ? { bannerVariant: rawCfg.bannerVariant }
          : {}),
        ...(sec.type === "hero" && rawCfg.heroCanvas
          ? { heroCanvas: normalizeHeroCanvasConfig(rawCfg.heroCanvas) }
          : {}),
      },
    };
  });

  const isFutureScheduled =
    Boolean(data.scheduledFor) &&
    Number.isFinite(Date.parse(String(data.scheduledFor))) &&
    Date.parse(String(data.scheduledFor)) > Date.now();

  const nextStatus: PageDocument["status"] = wantsPublish
    ? isFutureScheduled
      ? existing?.status === "published"
        ? "published"
        : "scheduled"
      : "published"
    : existing?.status === "published"
      ? "published"
      : "draft";

  const baseDraftSeo = existing?.draftSeo ?? existing?.seo;
  const nextDraftSeo = {
    seoTitle:
      typeof data.seo?.seoTitle === "string"
        ? sanitizePlainText(data.seo.seoTitle, 120)
        : baseDraftSeo?.seoTitle,
    seoDescription:
      typeof data.seo?.seoDescription === "string"
        ? sanitizePlainText(data.seo.seoDescription, 240)
        : baseDraftSeo?.seoDescription,
    canonicalUrl:
      typeof data.seo?.canonicalUrl === "string"
        ? sanitizePlainText(data.seo.canonicalUrl, 240)
        : baseDraftSeo?.canonicalUrl,
    ogTitle:
      typeof data.seo?.ogTitle === "string"
        ? sanitizePlainText(data.seo.ogTitle, 120)
        : baseDraftSeo?.ogTitle,
    ogDescription:
      typeof data.seo?.ogDescription === "string"
        ? sanitizePlainText(data.seo.ogDescription, 240)
        : baseDraftSeo?.ogDescription,
    ogImageUrl:
      typeof data.seo?.ogImageUrl === "string"
        ? sanitizePlainText(data.seo.ogImageUrl, 300)
        : baseDraftSeo?.ogImageUrl,
    noIndex: data.seo?.noIndex ?? baseDraftSeo?.noIndex ?? false,
  };

  const promoteToLiveNow = wantsPublish && !isFutureScheduled;
  const promoteNewScheduledDoc =
    wantsPublish && isFutureScheduled && existing?.status !== "published";

  const pageDoc: PageDocument = {
    id: existing?.id || data.id || `page_${randomBytes(6).toString("hex")}`,
    slug: cleanSlug,
    title: sanitizePlainText(data.title, 140),
    status: nextStatus,
    scheduledFor: data.scheduledFor ?? null,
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
    if (isCustomPageSlug(saved.slug)) revalidatePublicContent([], [customPagePath(saved.slug), "/sitemap.xml"]);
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


  return NextResponse.json({ ok: true, page: saved });
}

/** Deletes an owner-created page (built-in pages can only be edited). */
export async function DELETE(request: Request) {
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
  revalidatePublicContent([], [href, "/sitemap.xml"]);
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
  return NextResponse.json({ ok: true, slug });
}
