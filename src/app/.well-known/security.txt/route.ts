import { getCanonicalSiteUrl } from "@/features/seo/json-ld";
import { buildSecurityTxt } from "@/features/seo/security-txt";
import { getCachedSiteSettings } from "@/lib/cache/public-cache";

// Phase 46: RFC 9116 security contact file. Rendered per request (settings come from the
// tagged settings cache), so a contact email saved in Admin shows at once and `Expires`
// is always ~180 days ahead. A static build would bake in build-time data without the DB.
export const dynamic = "force-dynamic";

export async function GET() {
  const settings = await getCachedSiteSettings().catch(() => null);
  const body = buildSecurityTxt({
    baseUrl: getCanonicalSiteUrl(),
    contactEmail: settings?.contactEmail ?? null,
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "X-Robots-Tag": "noindex",
    },
  });
}
