import { NextResponse } from "next/server";
import { db } from "@/lib/database";
import { isSafeRedirectRule, safeRedirectDestination } from "@/lib/security/redirect-safety";
import { REDIRECTS_CDN_HEADERS } from "@/lib/cache/redirects-cdn";

// Redirect edits must not be trapped in a route or browser cache.
export const dynamic = "force-dynamic";

export async function GET() {
  const headers = { "Cache-Control": "no-store, max-age=0" };
  try {
    const active = (await db.listRedirects()).filter((rule) => rule.isActive && isSafeRedirectRule(rule.sourcePath, rule.destinationPath));
    const rules = active.flatMap((rule) => {
      const destinationPath = safeRedirectDestination(rule.destinationPath);
      return destinationPath ? [{ sourcePath: rule.sourcePath, destinationPath, permanent: rule.permanent }] : [];
    });
    return NextResponse.json({ rules }, { headers: { ...headers, ...REDIRECTS_CDN_HEADERS } });
  } catch {
    // Errors are never cached anywhere, so the next ask retries the database.
    return NextResponse.json({ error: "Redirect rules unavailable." }, { status: 503, headers });
  }
}
