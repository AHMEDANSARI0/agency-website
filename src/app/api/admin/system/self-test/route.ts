import { NextResponse } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import { extractClientIp } from "@/lib/security/rate-limit";
import { redactSecrets, runBuilderSelfTest, verifyPublishingProbe, type SelfTestCheck } from "@/features/system/self-test";

export const dynamic = "force-dynamic";
/** The publishing check opens the site a few times; allow it to finish. */
export const maxDuration = 26;

/** One run at a time per server instance (each run creates and deletes a test page). */
let running = false;
let lastRunMs = 0;
const MIN_GAP_MS = 10_000;

/**
 * Phase 47 — POST runs the "Builder & publishing self-test" (Admin →
 * Diagnostics). Super admins only (it writes a test page and a test upload).
 * The answer never contains a secret value.
 */
export async function POST(request: Request) {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin request forbidden" }, { status: 403 });
  }
  const auth = await requireAdminApiAuth(request, "settings:manage");
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  // The site opens itself on the address the request came in on. A local
  // test server can point the checks elsewhere with MONTOLAB_SELF_TEST_ORIGIN.
  const override = (process.env.MONTOLAB_SELF_TEST_ORIGIN || "").trim();
  const origin = /^https?:\/\/[^\s/]+$/i.test(override) ? override : url.origin;
  const body = (await request.json().catch(() => ({}))) as { verifyProbe?: unknown; previous?: unknown };

  // Step 2 of the publishing check (a new request, so step 1's cache refresh is
  // applied). It only touches a temporary page the self-test itself created.
  if (typeof body.verifyProbe === "string") {
    const previous = sanitizePrevious(body.previous);
    const check = await verifyPublishingProbe(body.verifyProbe.slice(0, 40), { origin, previous });
    return NextResponse.json({ check: redactSecrets(check) }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  }

  const now = Date.now();
  if (running || now - lastRunMs < MIN_GAP_MS) {
    return NextResponse.json({ error: "The self-test just ran — wait a few seconds and try again." }, { status: 429 });
  }
  running = true;
  lastRunMs = now;
  try {
    const requestHost = request.headers.get("host")?.trim() || url.host;
    const report = await runBuilderSelfTest({ origin, requestHost });
    await db
      .recordAuditLog({
        actorId: auth.user.id,
        actorEmail: auth.user.email,
        actorRole: auth.user.role,
        action: "diagnostics.self_test",
        entityType: "diagnostics",
        entityId: "builder_self_test",
        summary: `Ran the builder & publishing self-test: ${report.overall.toUpperCase()} (${report.checks.filter((c) => c.status === "fail").length} failed).`,
        ipAddress: extractClientIp(request.headers),
      })
      .catch(() => undefined);
    return NextResponse.json(report, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } finally {
    running = false;
  }
}

/** The step-1 publishing result the panel sends back (only status / short texts are kept). */
function sanitizePrevious(value: unknown): SelfTestCheck | undefined {
  if (!value || typeof value !== "object") return undefined;
  const v = value as Record<string, unknown>;
  const status = v.status === "pass" || v.status === "warn" ? v.status : undefined;
  if (!status) return undefined;
  const text = (x: unknown) => (typeof x === "string" ? x.replace(/[<>]/g, "").slice(0, 300) : undefined);
  return { id: "publishing", label: "Publish → live page → unpublish", status, detail: text(v.detail) ?? "", fix: text(v.fix) };
}
