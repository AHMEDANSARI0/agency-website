import { NextResponse } from "next/server";
import { z } from "@/lib/validation/zod";
import { hasPermission } from "@/lib/auth/rbac";
import { requireAdminApiAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";
import { revalidateAllPublicContent } from "@/lib/cache/public-cache";
import { addPageLinks, customPagePath, isBuiltInPageSlug, isCustomPageSlug, pageLinkPlacement } from "@/features/pages/custom-pages";
import { isPageDocumentLive } from "@/lib/pages/page-publication";
import { extractClientIp } from "@/lib/security/rate-limit";
import { sanitizePlainText, sanitizeSlug } from "@/lib/validation/common";

/**
 * Phase 44 (C5) — after publishing a page, Admin offers "Add to main menu" and
 * "Add to footer". Links are added to the LIVE and the DRAFT settings at once
 * (only where missing), so nothing else from a pending settings draft goes live.
 */
export const dynamic = "force-dynamic";

function pageSlugFrom(raw: string | null | undefined): string | null {
  const slug = sanitizeSlug(raw ?? "");
  if (!slug || slug === "home") return null;
  return isCustomPageSlug(slug) || isBuiltInPageSlug(slug) ? slug : null;
}

export async function GET(request: Request) {
  const auth = await requireAdminApiAuth(request, "content:publish");
  if (!auth.ok) return auth.response;
  const slug = pageSlugFrom(new URL(request.url).searchParams.get("slug"));
  if (!slug) return NextResponse.json({ error: "Unknown page." }, { status: 400 });
  const live = await db.getSiteSettings();
  return NextResponse.json({
    slug,
    linked: pageLinkPlacement(live, customPagePath(slug)),
    canEditMenus: hasPermission(auth.user.role, "settings:manage", auth.settings.rolePolicies),
  });
}

const postSchema = z.object({
  slug: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(60).optional(),
  addToHeader: z.boolean(),
  addToFooter: z.boolean(),
});

export async function POST(request: Request) {
  const auth = await requireAdminApiAuth(request, "content:publish");
  if (!auth.ok) return auth.response;
  if (!hasPermission(auth.user.role, "settings:manage", auth.settings.rolePolicies)) {
    return NextResponse.json({ error: "Only roles that may edit menus can add links." }, { status: 403 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = postSchema.safeParse(body);
  const slug = parsed.success ? pageSlugFrom(parsed.data.slug) : null;
  if (!parsed.success || !slug) return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  if (!parsed.data.addToHeader && !parsed.data.addToFooter) return NextResponse.json({ error: "Choose the menu, the footer or both." }, { status: 400 });

  const page = await db.getPageBySlug(slug);
  if (isCustomPageSlug(slug) && !isPageDocumentLive(page)) {
    return NextResponse.json({ error: "Publish the page first — a menu link to an offline page would be a dead link." }, { status: 409 });
  }
  const label = sanitizePlainText(parsed.data.label || page?.title || slug, 40);
  const want = { header: parsed.data.addToHeader, footer: parsed.data.addToFooter };
  const [live, draft] = await Promise.all([db.getSiteSettings(), db.getSiteSettingsDraft()]);
  const nextLive = addPageLinks(live, slug, label, want);
  await db.saveSiteSettings(nextLive);
  await db.saveSiteSettingsDraft(addPageLinks(draft, slug, label, want));
  revalidateAllPublicContent();
  await db.recordAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "page.links_added",
    entityType: "page",
    entityId: slug,
    summary: `Added links to /${slug}: ${[want.header && "header menu", want.footer && "footer"].filter(Boolean).join(" + ")}.`,
    ipAddress: extractClientIp(request.headers),
  });
  return NextResponse.json({ ok: true, slug, linked: pageLinkPlacement(nextLive, customPagePath(slug)) });
}
