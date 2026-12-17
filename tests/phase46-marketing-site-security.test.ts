import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { checkAdminWriteOrigin } from "@/lib/security/admin-origin";
import { trimMapToSize } from "@/lib/security/bounded-map";
import {
  MAX_IN_MEMORY_RATE_BUCKETS,
  checkRateLimit,
  inMemoryRateBucketCount,
} from "@/lib/security/rate-limit";
import {
  MAX_IN_MEMORY_IDEMPOTENCY_ENTRIES,
  clearInMemoryIdempotencyCache,
  getRecentIdempotentLeadId,
  inMemoryIdempotencyCacheSize,
  isPendingIdempotencyClaim,
  newIdempotencyClaimToken,
  rememberIdempotentLeadId,
} from "@/lib/security/request-guards";
import { isLowVarietySecret, isUsableSigningSecret } from "@/lib/security/secret-quality";
import { getEnvReadinessSummary } from "@/lib/env";
import { buildSecurityTxt, SECURITY_TXT_PATH } from "@/features/seo/security-txt";
import { db } from "@/lib/database";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";
import { POST as submitLead } from "@/app/api/leads/route";
import { GET as securityTxtRoute } from "@/app/.well-known/security.txt/route";

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Phase 46 — 1. security.txt (RFC 9116)", () => {
  const now = new Date("2026-11-22T15:30:00Z");

  it("lists the owner's email first, then the contact page, with Expires < 1 year and a Canonical line", () => {
    const txt = buildSecurityTxt({ baseUrl: "https://www.montolab.com/", contactEmail: "hello@montolab.com", now });
    expect(txt).toBe(
      [
        "Contact: mailto:hello@montolab.com",
        "Contact: https://www.montolab.com/contact",
        "Expires: 2027-05-21T00:00:00Z",
        "Preferred-Languages: en",
        "Canonical: https://www.montolab.com/.well-known/security.txt",
        "",
      ].join("\n")
    );
    const expires = Date.parse(/Expires: (\S+)/.exec(txt)![1]!);
    expect(expires - now.getTime()).toBeLessThan(365 * 24 * 3600 * 1000);
    expect(expires).toBeGreaterThan(now.getTime());
  });

  it("without a real contact email (unset / placeholder / example) only the contact page is listed", () => {
    for (const contactEmail of [null, "", "{{CONTACT_EMAIL}}", "you@company.example", "bad address"]) {
      const txt = buildSecurityTxt({ baseUrl: "https://www.montolab.com", contactEmail, now });
      expect(txt).not.toContain("mailto:");
      expect(txt.match(/^Contact: /gm)).toHaveLength(1);
      expect(txt).toContain("Contact: https://www.montolab.com/contact\n");
    }
  });

  it("the route answers text/plain at /.well-known/security.txt and is not caught by the IndexNow rewrite or the middleware", async () => {
    expect(SECURITY_TXT_PATH).toBe("/.well-known/security.txt");
    expect(fs.existsSync(path.join(process.cwd(), "src/app/.well-known/security.txt/route.ts"))).toBe(true);
    const res = await securityTxtRoute();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    const body = await res.text();
    expect(body).toMatch(/^Contact: /m);
    expect(body).toMatch(/^Expires: \d{4}-\d{2}-\d{2}T00:00:00Z$/m);
    expect(read("src/app/.well-known/security.txt/route.ts")).toContain('export const dynamic = "force-dynamic"');
    // IndexNow rewrite matches ONE path segment only; the middleware skips *.txt.
    const indexNowRewrite = /\{ source: "\/:key\(\[A-Za-z0-9-\]\{8,128\}\)\.txt"/;
    expect(read("next.config.ts")).toMatch(indexNowRewrite);
    expect(read("src/middleware.ts")).toContain("txt|xml|webmanifest");
  });
});

describe("Phase 46 — 2. lead idempotency: simultaneous retries create ONE lead", () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "montolab-phase46-"));
  const dbFile = path.join(tempDir, "db.json");
  beforeAll(() => {
    process.env.MONTOLAB_LOCAL_DB_PATH = dbFile;
    // Each simulated visitor gets its own (trusted) IP so the 5-per-10-min lead limit is per visitor.
    process.env.MONTOLAB_TRUSTED_CLIENT_IP_HEADER = "x-real-ip";
    fs.writeFileSync(dbFile, JSON.stringify(createInitialSeedSnapshot(), null, 2), "utf8");
  });
  afterAll(() => {
    delete process.env.MONTOLAB_LOCAL_DB_PATH;
    delete process.env.MONTOLAB_TRUSTED_CLIENT_IP_HEADER;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });
  beforeEach(() => clearInMemoryIdempotencyCache());

  const lead = (email: string) => ({
    name: "Ayesha Khan",
    email,
    company: "Phase 46 HVAC",
    industry: "HVAC",
    interestedService: "Workflow Automation",
    businessProblem: "Missed calls after hours need an instant text-back and a CRM entry.",
    privacyConsent: true,
  });
  const request = (body: object, key: string | null, ip: string) =>
    new Request("http://localhost:3000/api/leads", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:3000",
        Host: "localhost:3000",
        "X-Real-IP": ip,
        ...(key ? { "Idempotency-Key": key } : {}),
      },
      body: JSON.stringify(body),
    });

  it("claim tokens are 'pending:' placeholders that are never cached or returned as a lead id", () => {
    const token = newIdempotencyClaimToken();
    expect(token).toMatch(/^pending:[a-f0-9]{24}$/);
    expect(isPendingIdempotencyClaim(token)).toBe(true);
    expect(isPendingIdempotencyClaim("lead_abc")).toBe(false);
    rememberIdempotentLeadId("fp-pending", token);
    expect(getRecentIdempotentLeadId("fp-pending")).toBeNull();
  });

  it("only one of two concurrent claims wins; the other sees the saved lead once finalized", async () => {
    const [a, b] = [newIdempotencyClaimToken(), newIdempotencyClaimToken()];
    const results = await Promise.all([
      db.claimIdempotentLeadFingerprint("fp-race", a),
      db.claimIdempotentLeadFingerprint("fp-race", b),
    ]);
    expect(results.filter((r) => r.claimed)).toHaveLength(1);
    const loser = results.find((r) => !r.claimed) as { claimed: false; leadId: string | null };
    expect(loser.leadId).toBeNull(); // still saving
    expect(await db.getPersistedIdempotentLeadId("fp-race")).toBeNull(); // pending is not a lead

    const winnerToken = results[0]!.claimed ? a : b;
    await db.finalizeIdempotentLeadFingerprint("fp-race", winnerToken, "lead_race_1");
    expect(await db.getPersistedIdempotentLeadId("fp-race")).toBe("lead_race_1");
    expect(await db.claimIdempotentLeadFingerprint("fp-race", newIdempotencyClaimToken())).toEqual({
      claimed: false,
      leadId: "lead_race_1",
    });
  });

  it("a released claim (failed save) can be claimed again; an expired claim is taken over", async () => {
    const t1 = newIdempotencyClaimToken();
    expect(await db.claimIdempotentLeadFingerprint("fp-release", t1)).toEqual({ claimed: true });
    await db.releaseIdempotentLeadFingerprint("fp-release", t1);
    expect(await db.claimIdempotentLeadFingerprint("fp-release", newIdempotencyClaimToken())).toEqual({ claimed: true });

    const old = newIdempotencyClaimToken();
    const past = Date.now() - 10 * 60_000;
    expect(await db.claimIdempotentLeadFingerprint("fp-expired", old, 60_000, past)).toEqual({ claimed: true });
    expect(await db.claimIdempotentLeadFingerprint("fp-expired", newIdempotencyClaimToken())).toEqual({ claimed: true });
  });

  it("5 simultaneous submissions with the same Idempotency-Key -> exactly 1 lead, the rest deduplicated", async () => {
    const email = "race.phase46@hvac-co.example";
    const responses = await Promise.all(
      Array.from({ length: 5 }, (_, i) => submitLead(request(lead(email), "idem-phase46-race-0001", `192.0.2.${70 + i}`)))
    );
    const statuses = responses.map((r) => r.status).sort();
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    for (const s of statuses) expect([200, 201]).toContain(s);
    const bodies = await Promise.all(responses.map((r) => r.json() as Promise<{ leadId: string; deduplicated?: boolean }>));
    const ids = new Set(bodies.map((b) => b.leadId));
    expect(ids.size).toBe(1);
    expect(bodies.filter((b) => b.deduplicated)).toHaveLength(4);
    expect((await db.listLeads()).filter((l) => l.email === email)).toHaveLength(1);

    // A later retry (cold start, empty memory cache) still deduplicates.
    clearInMemoryIdempotencyCache();
    const retry = await submitLead(request(lead(email), "idem-phase46-race-0001", "192.0.2.90"));
    expect(retry.status).toBe(200);
    expect(((await retry.json()) as { leadId: string }).leadId).toBe([...ids][0]);
  });

  it("a save that fails frees the reservation, so the visitor's retry succeeds", async () => {
    const email = "retry.phase46@hvac-co.example";
    const spy = vi.spyOn(db, "createLead").mockRejectedValueOnce(new Error("db blip"));
    const failed = await submitLead(request(lead(email), "idem-phase46-retry-0001", "192.0.2.91"));
    expect(failed.status).toBe(500);
    spy.mockRestore();
    const ok = await submitLead(request(lead(email), "idem-phase46-retry-0001", "192.0.2.92"));
    expect(ok.status).toBe(201);
    expect((await db.listLeads()).filter((l) => l.email === email)).toHaveLength(1);
  });

  it("a second copy that arrives while the first is still saving waits, then answers 409 (key kept for retry)", async () => {
    const t = newIdempotencyClaimToken();
    const body = lead("inflight.phase46@hvac-co.example");
    // Reserve the fingerprint exactly like an in-flight first request would.
    const { computeLeadIdempotencyFingerprint } = await import("@/lib/security/request-guards");
    const fp = computeLeadIdempotencyFingerprint({ idempotencyKey: "idem-phase46-inflight-01", email: body.email, company: body.company });
    expect(await db.claimIdempotentLeadFingerprint(fp, t)).toEqual({ claimed: true });
    const res = await submitLead(request(body, "idem-phase46-inflight-01", "192.0.2.93"));
    expect(res.status).toBe(409);
    expect(res.headers.get("retry-after")).toBe("3");
    expect(((await res.json()) as { code: string }).code).toBe("ENQUIRY_IN_PROGRESS");
    expect((await db.listLeads()).filter((l) => l.email === body.email)).toHaveLength(0);
  }, 15_000);

  it("keyless submissions behave exactly as before (no reservation involved)", async () => {
    const spy = vi.spyOn(db, "claimIdempotentLeadFingerprint");
    const res = await submitLead(request(lead("nokey.phase46@hvac-co.example"), null, "192.0.2.94"));
    expect(res.status).toBe(201);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("Phase 46 — 3. AUTH_SECRET quality warning (never blocks sign-in)", () => {
  const LOW = "abababababababababababababababab12"; // 34 chars, 4 distinct
  const GOOD = "Zq8vR2mLx7Tn4Wc9Kp1Hs6Jd3Fg5Yb0Ue";

  it("a low-variety secret stays USABLE (sessions keep working) but is flagged", () => {
    expect(isUsableSigningSecret(LOW)).toBe(true);
    expect(isLowVarietySecret(LOW)).toBe(true);
    expect(isLowVarietySecret(GOOD)).toBe(false);
  });

  it("production readiness lists a clear warning for a low-variety secret, and nothing for a good one", () => {
    vi.stubEnv("MONTOLAB_STRICT_PRODUCTION", "true");
    vi.stubEnv("AUTH_SECRET", LOW);
    const low = getEnvReadinessSummary();
    expect(low.sessionSecretValid).toBe(true);
    expect(low.sessionSecretLowVariety).toBe(true);
    expect(low.issues.some((i) => /AUTH_SECRET looks easy to guess/.test(i) && /openssl rand -base64 48/.test(i))).toBe(true);

    vi.stubEnv("AUTH_SECRET", GOOD);
    const good = getEnvReadinessSummary();
    expect(good.sessionSecretLowVariety).toBe(false);
    expect(good.issues.some((i) => /AUTH_SECRET/.test(i))).toBe(false);
  });

  it("the warning reaches the Admin dashboard through the health report issues", () => {
    expect(read("src/features/system/health.ts")).toContain("const issues = [...envSummary.issues];");
    expect(read("src/app/admin/(protected)/page.tsx")).toContain("health.issues.map(");
  });
});

describe("Phase 46 — 4. process-local Maps have a hard size cap", () => {
  it("trimMapToSize drops the oldest keys first and never more than needed", () => {
    const m = new Map([["a", 1], ["b", 2], ["c", 3], ["d", 4]]);
    expect(trimMapToSize(m, 2)).toBe(2);
    expect([...m.keys()]).toEqual(["c", "d"]);
    expect(trimMapToSize(m, 5)).toBe(0);
  });

  it("a flood of unique rate-limit keys never grows the bucket Map beyond the cap, and the current key still counts", () => {
    const now = 1_000_000;
    for (let i = 0; i < MAX_IN_MEMORY_RATE_BUCKETS + 1500; i++) {
      checkRateLimit(`phase46-flood-${i}`, 5, 60_000, now);
    }
    expect(inMemoryRateBucketCount()).toBeLessThanOrEqual(MAX_IN_MEMORY_RATE_BUCKETS);
    const key = "phase46-flood-current";
    for (let i = 0; i < 3; i++) checkRateLimit(key, 3, 60_000, now);
    expect(checkRateLimit(key, 3, 60_000, now).allowed).toBe(false);
  });

  it("the idempotency cache is capped too", () => {
    clearInMemoryIdempotencyCache();
    for (let i = 0; i < MAX_IN_MEMORY_IDEMPOTENCY_ENTRIES + 700; i++) {
      rememberIdempotentLeadId(`phase46-fp-${i}`, `lead_${i}`);
    }
    expect(inMemoryIdempotencyCacheSize()).toBeLessThanOrEqual(MAX_IN_MEMORY_IDEMPOTENCY_ENTRIES);
    expect(getRecentIdempotentLeadId(`phase46-fp-${MAX_IN_MEMORY_IDEMPOTENCY_ENTRIES + 699}`)).toBe(
      `lead_${MAX_IN_MEMORY_IDEMPOTENCY_ENTRIES + 699}`
    );
    clearInMemoryIdempotencyCache();
  });
});

describe("Phase 46 — 5. live admin writes: an http Origin is always rejected in production", () => {
  const write = (url: string, host: string, origin: string) =>
    new Request(url, {
      method: "POST",
      headers: { host, origin, "sec-fetch-site": "same-origin", "content-type": "application/json" },
      body: "{}",
    });

  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SITE_ID", "1d01c0c0-4554-4747-93b8-34ce3448ab95");
    vi.stubEnv("SITE_NAME", "montolab-site");
    vi.stubEnv("URL", "https://www.montolab.com");
    vi.stubEnv("MONTOLAB_ALLOWED_WRITE_HOSTS", "www.montolab.com,montolab.com");
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("http Origin on the live host -> insecure_origin (also when Netlify hands the app an http request URL)", () => {
    for (const url of ["https://www.montolab.com/api/admin/pages", "http://www.montolab.com/api/admin/pages"]) {
      expect(checkAdminWriteOrigin(write(url, "www.montolab.com", "http://www.montolab.com"))).toEqual({
        ok: false,
        reason: "insecure_origin",
        host: "www.montolab.com",
      });
    }
  });

  it("https Origin on the live host passes even when the internal request URL is http (behind Netlify)", () => {
    expect(checkAdminWriteOrigin(write("http://www.montolab.com/api/admin/pages", "www.montolab.com", "https://www.montolab.com"))).toEqual({ ok: true });
  });

  it("the localhost exception never applies on Netlify (http://localhost Origin is rejected)", () => {
    expect(checkAdminWriteOrigin(write("http://localhost:3000/api/admin/pages", "localhost:3000", "http://localhost:3000")).ok).toBe(false);
  });
});

/**
 * Opt-in: the same race against a REAL PostgreSQL (the live site's database engine).
 *   PHASE46_PG_URL=postgresql://postgres:postgres@127.0.0.1:5435/postgres npx vitest run tests/phase46-marketing-site-security.test.ts
 */
describe.skipIf(!process.env.PHASE46_PG_URL)("Phase 46 — Postgres: the reservation is atomic in the real database", () => {
  // tests/setup-env.ts deletes DATABASE_URL before every test, so set it inside each test.
  beforeEach(() => {
    process.env.DATABASE_URL = process.env.PHASE46_PG_URL;
  });
  afterAll(() => {
    delete process.env.DATABASE_URL;
  });

  it("20 concurrent claims on one fingerprint -> exactly one winner; pending is never returned as a lead", async () => {
    const { getActiveDatabaseMode } = await import("@/lib/database");
    expect(getActiveDatabaseMode()).not.toBe("local_file_fallback");
    const fp = `phase46-pg-${Date.now()}`;
    const tokens = Array.from({ length: 20 }, () => newIdempotencyClaimToken());
    const results = await Promise.all(tokens.map((t) => db.claimIdempotentLeadFingerprint(fp, t)));
    expect(results.filter((r) => r.claimed)).toHaveLength(1);
    expect(results.filter((r) => !r.claimed).every((r) => !r.claimed && r.leadId === null)).toBe(true);
    expect(await db.getPersistedIdempotentLeadId(fp)).toBeNull();
    const winner = tokens[results.findIndex((r) => r.claimed)]!;
    await db.finalizeIdempotentLeadFingerprint(fp, winner, "lead_pg_phase46");
    expect(await db.getPersistedIdempotentLeadId(fp)).toBe("lead_pg_phase46");
    // release with a wrong token never deletes a finished row
    await db.releaseIdempotentLeadFingerprint(fp, newIdempotencyClaimToken());
    expect(await db.getPersistedIdempotentLeadId(fp)).toBe("lead_pg_phase46");
  });

  it("an expired reservation is taken over; a released one can be claimed again", async () => {
    const fp = `phase46-pg-exp-${Date.now()}`;
    const old = newIdempotencyClaimToken();
    expect(await db.claimIdempotentLeadFingerprint(fp, old, 60_000, Date.now() - 10 * 60_000)).toEqual({ claimed: true });
    const fresh = newIdempotencyClaimToken();
    expect(await db.claimIdempotentLeadFingerprint(fp, fresh)).toEqual({ claimed: true });
    await db.releaseIdempotentLeadFingerprint(fp, fresh);
    expect(await db.claimIdempotentLeadFingerprint(fp, newIdempotencyClaimToken())).toEqual({ claimed: true });
  });
});
