import { buildShareCardModel } from "@/lib/og/share-card-data";
import { canDrawShareCards, renderShareCardPng } from "@/lib/og/render-share-card";

/**
 * Legacy /opengraph-image URL (shared before Phase 32). It now shows the same
 * branded home card as /og/home.png. On the live Worker it redirects to that
 * static file instead of drawing (an Admin save revalidates the whole layout,
 * which used to make the Worker redraw this image on the next request).
 */
export const runtime = "nodejs";
export const alt = "Montolab — Future Tech & Automation";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function OpenGraphImage() {
  if (!canDrawShareCards()) {
    return new Response(null, {
      status: 307,
      headers: { Location: "/og/home.png", "Cache-Control": "public, max-age=300" },
    });
  }
  const model = await buildShareCardModel("home", { logoMode: "inline" });
  if (!model) {
    return new Response(null, { status: 307, headers: { Location: "/og-image.png" } });
  }
  const png = await renderShareCardPng(model);
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600" },
  });
}
