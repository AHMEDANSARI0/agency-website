import { buildShareCardModel, listShareCardKeys } from "@/lib/og/share-card-data";
import { canDrawShareCards, renderShareCardPng, writeShareCardFile } from "@/lib/og/render-share-card";
import { isValidShareCardKey } from "@/lib/og/share-image";

/**
 * Phase 32 — link-preview cards, public URL /og/<page>.png.
 *
 * Deploy: `next build` prerenders every card and also writes it to public/og/,
 * which OpenNext uploads as static assets — Cloudflare serves those files
 * directly, so this handler never runs for them on the live site.
 * Live: only a card that did not exist at deploy time (e.g. a post published
 * afterwards) reaches this handler (next.config fallback rewrite /og → /og-render); it answers with a cheap redirect to the home
 * card instead of drawing (~200 ms CPU). The next deploy draws the missing card.
 */

export const dynamic = "force-static";
export const dynamicParams = true;
export const revalidate = false;

export async function generateStaticParams() {
  const keys = await listShareCardKeys();
  return keys.map((key) => ({ key: `${key}.png`.split("/") }));
}

function redirectTo(location: string): Response {
  return new Response(null, {
    status: 307,
    headers: { Location: location, "Cache-Control": "public, max-age=300" },
  });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string[] }> }
) {
  const { key: segments } = await params;
  const joined = (segments ?? []).join("/");
  const key = joined.endsWith(".png") ? joined.slice(0, -4) : "";
  if (!isValidShareCardKey(key)) {
    return new Response("Not found", { status: 404 });
  }
  if (!canDrawShareCards()) {
    return redirectTo(key === "home" ? "/og-image.png" : "/og/home.png");
  }
  const model = await buildShareCardModel(key, { logoMode: "inline" });
  if (!model) {
    return key === "home" ? new Response("Not found", { status: 404 }) : redirectTo("/og/home.png");
  }
  const png = await renderShareCardPng(model);
  await writeShareCardFile(key, png);
  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
