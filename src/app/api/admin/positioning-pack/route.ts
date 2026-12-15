import { NextResponse } from "next/server";
import { z } from "@/lib/validation/zod";
import type { PageDocument, SiteSettings } from "@/types/content";
import { requireAdminApiAuth } from "@/lib/auth/server";
import { hasPermission } from "@/lib/auth/rbac";
import { db } from "@/lib/database";
import { extractClientIp } from "@/lib/security/rate-limit";
import { revalidateAllPublicContent } from "@/lib/cache/public-cache";
import { buildDefaultInnerPageSections } from "@/features/admin/page-builder/studio-routes";
import { isPageDocumentLive } from "@/lib/pages/page-publication";
import {
  HVAC_PLAYBOOK_SLUG,
  PACK_PAGE_SLUGS,
  PACK_SETTINGS,
  POSITIONING_PACK_VERSION,
  applyPackSettings,
  buildHvacPlaybookDoc,
  buildPageDraftFromPack,
  packSettingSuggestions,
  scanRecord,
  type PackContext,
  type PackSettingKey,
  type ScanFinding,
} from "@/features/positioning/positioning-pack";

export const dynamic = "force-dynamic";

/** Region / single-industry wording that is still live (pages, settings, content). */
async function scanLiveContent(settings: SiteSettings): Promise<ScanFinding[]> {
  const [pages, services, faqs, caseStudies, posts, team] = await Promise.all([
    db.listPages(),
    db.listServices(true),
    db.listFaqs(true),
    db.listCaseStudies(true),
    db.listBlogPosts(true),
    db.listTeamMembers(true),
  ]);
  const findings: ScanFinding[] = [];
  const {
    positioning,
    tagline,
    targetMarkets,
    targetCustomers,
    supportHours,
    navigation,
    footerLinks,
    footerConfig,
    pricingConfig,
    notFoundConfig,
  } = settings;
  findings.push(
    ...scanRecord("Site settings", "Business details", "/admin/settings", { positioning, tagline, targetMarkets, targetCustomers, supportHours }),
    ...scanRecord("Site settings", "Header & footer", "/admin/editor", { navigation, footerLinks, footerConfig }),
    ...scanRecord("Site settings", "Pricing & 404", "/admin/settings", { pricingConfig, notFoundConfig })
  );
  for (const page of pages) {
    if (page.status !== "published") continue;
    findings.push(
      ...scanRecord("Pages", `/${page.slug === "home" ? "" : page.slug}`, "/admin/pages", { title: page.title, seo: page.seo, sections: page.sections }, {
        allowIndustry: page.slug === HVAC_PLAYBOOK_SLUG,
      })
    );
  }
  for (const s of services) findings.push(...scanRecord("Services", s.title, "/admin/content/services", s));
  for (const f of faqs) findings.push(...scanRecord("FAQs", f.question, "/admin/content/faqs", f));
  // A clearly labelled HVAC example is fine (it is an industry example); only regions are flagged.
  for (const c of caseStudies) findings.push(...scanRecord("Case studies", c.title, "/admin/content/case-studies", c, { allowIndustry: true }));
  for (const p of posts) findings.push(...scanRecord("Blog posts", p.title, "/admin/content/blog", { title: p.title, excerpt: p.excerpt, seo: p.seo }, { allowIndustry: true }));
  for (const m of team) findings.push(...scanRecord("Team", m.name, "/admin/content/team", m));
  return findings;
}

/** Phase 40: nav / footer suggestions only link to pages that are live. */
async function packContext(): Promise<PackContext> {
  const [team, playbook] = await Promise.all([db.listTeamMembers(true), db.getPageBySlug(HVAC_PLAYBOOK_SLUG)]);
  return {
    hasTeam: team.some((m) => m.isPublished !== false),
    playbookLive: Boolean(playbook && isPageDocumentLive(playbook)),
  };
}

async function buildPreview(settings: SiteSettings) {
  const pages = await Promise.all(PACK_PAGE_SLUGS.map((slug) => db.getPageBySlug(slug)));
  const playbook = await db.getPageBySlug(HVAC_PLAYBOOK_SLUG);
  const ctx = await packContext();
  return {
    version: POSITIONING_PACK_VERSION,
    pages: PACK_PAGE_SLUGS.map((slug, i) => ({
      slug,
      path: `/${slug}`,
      status: pages[i]?.status ?? "default",
      hasPendingDraft: Boolean(
        pages[i] && JSON.stringify(pages[i]?.draftSections) !== JSON.stringify(pages[i]?.sections)
      ),
    })),
    playbook: { slug: HVAC_PLAYBOOK_SLUG, exists: Boolean(playbook), status: playbook?.status ?? null },
    settings: packSettingSuggestions(settings, ctx),
    findings: await scanLiveContent(settings),
  };
}

export async function GET(request: Request) {
  const auth = await requireAdminApiAuth(request, "content:edit_any");
  if (!auth.ok) return auth.response;
  return NextResponse.json({ ok: true, ...(await buildPreview(auth.settings)) });
}

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("import"), pages: z.array(z.string().max(60)).max(30).optional() }),
  z.object({
    action: z.literal("apply-settings"),
    keys: z.array(z.enum(Object.keys(PACK_SETTINGS) as [PackSettingKey, ...PackSettingKey[]])).min(1).max(10),
  }),
]);

export async function POST(request: Request) {
  const auth = await requireAdminApiAuth(request, "content:edit_any");
  if (!auth.ok) return auth.response;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const data = parsed.data;
  const now = new Date().toISOString();

  if (data.action === "import") {
    // Drafts only: live sections, live SEO and the publish status never change here.
    const wanted = data.pages?.length ? PACK_PAGE_SLUGS.filter((s) => data.pages?.includes(s)) : PACK_PAGE_SLUGS;
    const drafted: string[] = [];
    for (const slug of wanted) {
      const existing = await db.getPageBySlug(slug);
      const { draftSections, draftSeo } = buildPageDraftFromPack(existing, slug, buildDefaultInnerPageSections(slug));
      const doc: PageDocument = {
        id: existing?.id || `page_${slug.replace(/-/g, "_")}`,
        slug,
        title: existing?.title || slug,
        status: existing?.status ?? "draft",
        scheduledFor: existing?.scheduledFor ?? null,
        sections: existing?.sections ?? [],
        seo: existing?.seo ?? { noIndex: false },
        draftSections,
        draftSeo,
        updatedAt: now,
        updatedBy: auth.user.name,
      };
      await db.savePage(doc);
      drafted.push(slug);
    }
    const playbook = buildHvacPlaybookDoc(await db.getPageBySlug(HVAC_PLAYBOOK_SLUG), now, auth.user.name);
    if (playbook) await db.savePage(playbook);
    await db.recordAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "page.draft_saved",
      entityType: "page",
      entityId: "positioning-pack",
      summary: `Imported positioning pack ${POSITIONING_PACK_VERSION} as drafts (${drafted.length} pages${playbook ? " + HVAC playbook" : ""}). Nothing was published.`,
      ipAddress: extractClientIp(request.headers),
    });
    return NextResponse.json({ ok: true, drafted, playbookCreated: Boolean(playbook), ...(await buildPreview(auth.settings)) });
  }

  // apply-settings: an explicit owner action on the live site settings.
  if (!hasPermission(auth.user.role, "settings:manage", auth.settings.rolePolicies)) {
    return NextResponse.json({ error: "Your role cannot change site settings." }, { status: 403 });
  }
  const live = await db.getSiteSettings();
  const ctx = await packContext();
  const next = applyPackSettings(live, data.keys, ctx);
  const saved = await db.saveSiteSettings({ ...next, updatedAt: now });
  const draftDb = db as unknown as { getSiteSettingsDraft?: () => Promise<SiteSettings>; saveSiteSettingsDraft?: (s: SiteSettings) => Promise<SiteSettings> };
  if (typeof draftDb.getSiteSettingsDraft === "function" && typeof draftDb.saveSiteSettingsDraft === "function") {
    // Keep the editors' draft in step so a later save cannot bring the old text back.
    const draft = await draftDb.getSiteSettingsDraft();
    await draftDb.saveSiteSettingsDraft(applyPackSettings(draft, data.keys, ctx));
  }
  revalidateAllPublicContent();
  await db.recordAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "settings.updated",
    entityType: "settings",
    entityId: "positioning-pack",
    summary: `Applied positioning pack settings: ${data.keys.join(", ")}.`,
    ipAddress: extractClientIp(request.headers),
  });
  return NextResponse.json({ ok: true, applied: data.keys, ...(await buildPreview(saved)) });
}
