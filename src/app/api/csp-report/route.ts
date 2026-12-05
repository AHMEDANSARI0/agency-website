import { NextResponse } from "next/server";
import { parseCspReportPayload } from "@/lib/security/public-csp";
import { checkRateLimit, extractClientIp } from "@/lib/security/rate-limit";
import { readBoundedJsonBody } from "@/lib/security/request-guards";

/**
 * CSP violation report sink (Phase 9).
 *
 * Browsers POST here automatically (no cookies, often no Origin), so the route
 * is intentionally write-free: reports are sanitized (no query strings, no
 * extension noise, max 10 per body) and logged as one structured line each for
 * the hosting log drain. Nothing is persisted, so abuse cannot fill storage.
 */
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 8 * 1024;
const WINDOW_MS = 60_000;
const PER_CLIENT_LIMIT = 20;
const GLOBAL_LIMIT = 300;
const HEADERS = { "Cache-Control": "no-store, max-age=0" };
const ACCEPTED_TYPES = new Set(["application/csp-report", "application/reports+json", "application/json"]);

const noContent = () => new NextResponse(null, { status: 204, headers: HEADERS });

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!ACCEPTED_TYPES.has(contentType)) {
    return NextResponse.json({ ok: false }, { status: 415, headers: HEADERS });
  }

  const client = extractClientIp(request.headers);
  const global = checkRateLimit("csp_report_global_v1", GLOBAL_LIMIT, WINDOW_MS);
  const perClient = checkRateLimit(`csp_report_client_v1:${client}`, PER_CLIENT_LIMIT, WINDOW_MS);
  // Browsers do not retry reports; silently drop over-limit traffic.
  if (!global.allowed || !perClient.allowed) return noContent();

  const body = await readBoundedJsonBody(request, MAX_BODY_BYTES);
  if (!body.ok) {
    return NextResponse.json({ ok: false }, { status: body.status, headers: HEADERS });
  }

  for (const violation of parseCspReportPayload(body.data)) {
    console.warn(`[csp-violation] ${JSON.stringify(violation)}`);
  }
  return noContent();
}

export function GET() {
  return NextResponse.json({ ok: false }, { status: 405, headers: { ...HEADERS, Allow: "POST" } });
}
