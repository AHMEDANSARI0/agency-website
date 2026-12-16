import { NextResponse } from "next/server";
import { z } from "@/lib/validation/zod";
import type { SiteSettings } from "@/types/content";
import { requireAdminApiAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";
import { revalidateAllPublicContent } from "@/lib/cache/public-cache";
import { getCanonicalSiteUrl } from "@/features/seo/json-ld";
import { extractClientIp } from "@/lib/security/rate-limit";
import { readIndexNowKey } from "@/lib/seo/indexnow";
import {
  indexingChecklistItems,
  normalizeChecklistState,
  sanitizeVerificationToken,
  type IndexingChecklistState,
} from "@/lib/seo/search-console";

/**
 * Phase 44 (C4) — Admin → SEO → Search Console: optional verification meta
 * tokens (public, saved in the live AND draft settings so a later settings
 * publish keeps them) and the owner's manual indexing checklist (admin-only kv).
 */
export const dynamic = "force-dynamic";

const CHECKLIST_KEY = "seo_indexing_checklist" as const;

async function loadState(settings: SiteSettings) {
  const siteUrl = getCanonicalSiteUrl();
  const items = indexingChecklistItems(siteUrl);
  const raw = await db.getAdminKvRecord<IndexingChecklistState>(CHECKLIST_KEY).catch(() => null);
  return {
    siteUrl,
    sitemapUrl: `${siteUrl}/sitemap.xml`,
    indexNowConfigured: Boolean(readIndexNowKey()),
    verification: {
      googleSiteVerification: settings.searchConsole?.googleSiteVerification ?? "",
      bingSiteVerification: settings.searchConsole?.bingSiteVerification ?? "",
    },
    items,
    checklist: normalizeChecklistState(raw, items.map((i) => i.id)),
  };
}

export async function GET(request: Request) {
  const auth = await requireAdminApiAuth(request, "seo:manage");
  if (!auth.ok) return auth.response;
  return NextResponse.json(await loadState(await db.getSiteSettings()), { headers: { "Cache-Control": "no-store" } });
}

const putSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("verification"),
    googleSiteVerification: z.string().max(400),
    bingSiteVerification: z.string().max(400),
  }),
  z.object({
    mode: z.literal("checklist"),
    id: z.string().min(1).max(60),
    done: z.boolean(),
  }),
]);

export async function PUT(request: Request) {
  const auth = await requireAdminApiAuth(request, "seo:manage");
  if (!auth.ok) return auth.response;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = putSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  const ip = extractClientIp(request.headers);
  const data = parsed.data;

  if (data.mode === "verification") {
    const google = sanitizeVerificationToken(data.googleSiteVerification);
    const bing = sanitizeVerificationToken(data.bingSiteVerification);
    if (google === null || bing === null) {
      return NextResponse.json(
        { error: "Paste only the token (letters, digits, - and _) or the whole <meta …> tag from Google / Bing." },
        { status: 400 }
      );
    }
    const searchConsole = { googleSiteVerification: google, bingSiteVerification: bing };
    const [live, draft] = await Promise.all([db.getSiteSettings(), db.getSiteSettingsDraft()]);
    const saved = await db.saveSiteSettings({ ...live, searchConsole });
    await db.saveSiteSettingsDraft({ ...draft, searchConsole });
    revalidateAllPublicContent();
    await db.recordAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "seo.verification_updated",
      entityType: "settings",
      summary: `Search verification meta tags: Google ${google ? "set" : "off"}, Bing ${bing ? "set" : "off"}.`,
      ipAddress: ip,
    });
    return NextResponse.json({ ok: true, ...(await loadState(saved)) });
  }

  const settings = await db.getSiteSettings();
  const items = indexingChecklistItems(getCanonicalSiteUrl());
  if (!items.some((i) => i.id === data.id)) return NextResponse.json({ error: "Unknown checklist step." }, { status: 400 });
  const current = normalizeChecklistState(await db.getAdminKvRecord(CHECKLIST_KEY).catch(() => null), items.map((i) => i.id));
  const next: IndexingChecklistState = { items: { ...current.items } };
  if (data.done) next.items[data.id] = { done: true, at: new Date().toISOString(), by: auth.user.name || auth.user.email };
  else delete next.items[data.id];
  await db.saveAdminKvRecord(CHECKLIST_KEY, next);
  await db.recordAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "seo.indexing_checklist",
    entityType: "seo",
    entityId: data.id,
    summary: `Indexing checklist: “${items.find((i) => i.id === data.id)?.title}” marked ${data.done ? "done" : "not done"}.`,
    ipAddress: ip,
  });
  return NextResponse.json({ ok: true, ...(await loadState(settings)) });
}
