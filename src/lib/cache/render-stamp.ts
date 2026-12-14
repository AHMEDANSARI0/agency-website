/**
 * Phase 35 — every public page carries the server time at which its HTML was
 * rendered (`<meta name="montolab-rendered-at">`). After an Admin publish the
 * browser compares it with the server time of the publish: a page rendered
 * after the publish is guaranteed to show the new content, so "Published" can
 * be confirmed against the real live site instead of being assumed.
 */
export const RENDER_STAMP_META_NAME = "montolab-rendered-at";

const STAMP_PATTERN = new RegExp(
  `<meta[^>]*name=["']${RENDER_STAMP_META_NAME}["'][^>]*content=["'](\\d{10,16})["']|<meta[^>]*content=["'](\\d{10,16})["'][^>]*name=["']${RENDER_STAMP_META_NAME}["']`,
  "i"
);

/** Render time (ms since epoch) embedded in a public page's HTML, or null. */
export function readRenderStamp(html: string): number | null {
  const match = STAMP_PATTERN.exec(html);
  const raw = match?.[1] ?? match?.[2];
  if (!raw) return null;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : null;
}
