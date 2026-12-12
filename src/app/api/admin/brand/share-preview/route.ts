import { NextResponse } from "next/server";
import { z } from "@/lib/validation/zod";
import { requireAdminApiAuth } from "@/lib/auth/server";
import { buildShareCardModel, listShareCardKeys } from "@/lib/og/share-card-data";
import { normalizeShareCard } from "@/lib/og/share-card-settings";
import { isValidShareCardKey } from "@/lib/og/share-image";

/**
 * Phase 32 — Admin → Brand → Social sharing live preview.
 * Returns the card DATA (text, colours, logo URL) for unsaved settings; the
 * browser draws it with the same <ShareCard> component the deploy uses, so the
 * preview matches the real /og/<page>.png without drawing a PNG on the Worker.
 */
const bodySchema = z
  .object({
    key: z.string().max(140).optional(),
    shareCard: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export async function POST(request: Request) {
  const auth = await requireAdminApiAuth(request, "brand:manage");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid preview request." }, { status: 400 });
  }
  const shareCard = normalizeShareCard(parsed.data.shareCard);
  const keys = await listShareCardKeys();
  const requested = parsed.data.key && isValidShareCardKey(parsed.data.key) ? parsed.data.key : "home";
  const key = shareCard.perPageCards ? requested : "home";
  const model = await buildShareCardModel(key, { shareCard, logoMode: "url" });
  if (!model) {
    return NextResponse.json({ error: "That page has no share card." }, { status: 404 });
  }
  return NextResponse.json(
    { key, keys, model },
    { headers: { "Cache-Control": "no-store" } }
  );
}
