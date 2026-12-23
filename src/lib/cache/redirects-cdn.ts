/**
 * Phase 50 (Netlify credits): the middleware asks /api/redirects for the Admin
 * redirect rules about once a minute on every Netlify edge server. Before, each
 * ask started a server function and a database query (compute credits). Now
 * Netlify's CDN keeps one shared copy, tagged "redirects": saving or deleting a
 * redirect in Admin calls revalidateTag("redirects"), which the Netlify Next.js
 * runtime turns into a purge of exactly this tag, so changes still go live
 * right away. One hour is only a safety net. Browsers still never cache it;
 * other hosts ignore the Netlify-* headers.
 */
export const REDIRECTS_CDN_TAG = "redirects";

export const REDIRECTS_CDN_HEADERS: Readonly<Record<string, string>> = {
  "Netlify-CDN-Cache-Control": "public, s-maxage=3600, durable",
  "Netlify-Cache-Tag": REDIRECTS_CDN_TAG,
};
