import { NextResponse } from "next/server";
import { z } from "@/lib/validation/zod";
import { requireAdminApiAuth } from "@/lib/auth/server";
import { revalidateAllPublicContent } from "@/lib/cache/public-cache";
import { db } from "@/lib/database";
import { extractClientIp } from "@/lib/security/rate-limit";
import { sanitizePlainText, sanitizeSafeUrl } from "@/lib/validation/common";
import { normalizeShareCard } from "@/lib/og/share-card-settings";

function cleanOptionalAssetUrl(raw: string | null | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return /[<>'"\\]/.test(trimmed) ? null : trimmed;
  }
  return sanitizeSafeUrl(trimmed);
}

const brandSchema = z
  .object({
    brandName: z.string().trim().min(1).max(60),
    tagline: z.string().trim().min(2).max(140),
    altText: z.string().trim().min(2).max(140),
    lightLogoUrl: z.string().max(500).nullable().optional(),
    darkLogoUrl: z.string().max(500).nullable().optional(),
    symbolUrl: z.string().max(500).nullable().optional(),
    faviconUrl: z.string().max(500).nullable().optional(),
    ogImageUrl: z.string().max(500).nullable().optional(),
    showTextFallback: z.boolean(),
    // Phase 32: link-preview card settings (normalised + sanitised server-side).
    shareCard: z
      .object({
        mode: z.enum(["auto", "custom"]),
        style: z.enum(["light", "dark"]),
        accentColor: z.string().max(9).nullable(),
        eyebrow: z.string().max(200),
        headline: z.string().max(300),
        subline: z.string().max(400),
        badge: z.string().max(200),
        showBadge: z.boolean(),
        ctaLabel: z.string().max(100),
        showCta: z.boolean(),
        perPageCards: z.boolean(),
      })
      .partial()
      .optional(),
    publish: z.boolean().optional(),
    updatedAt: z.string().optional(),
  })
  .strict();

export async function GET(request: Request) {
  const auth = await requireAdminApiAuth(request, "brand:manage");
  if (!auth.ok) return auth.response;

  const brandAssets = await db.getBrandAssets();
  return NextResponse.json({ brandAssets });
}

export async function PUT(request: Request) {
  const auth = await requireAdminApiAuth(request, "brand:manage");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = brandSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid brand asset configuration." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  // Older clients that do not send shareCard keep the stored card settings.
  const shareCard =
    data.shareCard !== undefined
      ? normalizeShareCard(data.shareCard)
      : normalizeShareCard((await db.getBrandAssetsDraft().catch(() => null))?.shareCard);
  const assets = {
    brandName: sanitizePlainText(data.brandName, 60),
    tagline: sanitizePlainText(data.tagline, 140),
    altText: sanitizePlainText(data.altText, 140),
    lightLogoUrl: cleanOptionalAssetUrl(data.lightLogoUrl),
    darkLogoUrl: cleanOptionalAssetUrl(data.darkLogoUrl),
    symbolUrl: cleanOptionalAssetUrl(data.symbolUrl),
    faviconUrl: cleanOptionalAssetUrl(data.faviconUrl),
    ogImageUrl: cleanOptionalAssetUrl(data.ogImageUrl),
    showTextFallback: data.showTextFallback,
    shareCard,
    updatedAt: new Date().toISOString(),
  };
  const publish = data.publish ?? true;
  const updated = publish
    ? await db.saveBrandAssets(assets)
    : await db.saveBrandAssetsDraft(assets);

  if (publish) {
    await db.saveBrandAssetsDraft(updated);
    revalidateAllPublicContent();
  }
  await db.recordAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: publish ? "brand.updated" : "brand.draft_saved",
    entityType: "brand",
    summary: `${publish ? "Published" : "Saved draft of"} Brand Identity & Asset slots for ${updated.brandName}.`,
    ipAddress: extractClientIp(request.headers),
  });


  return NextResponse.json({
    ok: true,
    brandAssets: publish ? await db.getBrandAssetsDraft() : updated,
    published: publish,
  });
}
