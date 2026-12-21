import { randomBytes } from "node:crypto";
import { measureDatabaseSpeed } from "@/features/system/speed-check";
import { db } from "@/lib/database";
import { getEnvReadinessSummary } from "@/lib/env";
import { readMontolabEnv } from "@/lib/env-compat";
import { getCanonicalSiteUrl } from "@/features/seo/json-ld";
import { isAllowedProductionWriteHost, normalizeConfiguredWriteHost, platformWriteHosts } from "@/lib/security/write-host";
import { isTurnstileEnabled } from "@/lib/security/turnstile";
import { readIndexNowKey, resolveIndexNowHost } from "@/lib/seo/indexnow";
import { verifyStorageHealth, storeMediaFile, removeStoredMediaFile } from "@/features/media/storage";
import { revalidateCustomPagePaths } from "@/lib/cache/public-cache";
import { isCustomPageSlug } from "@/features/pages/custom-pages";
import { ADMIN_API_FAILURE_KEY, summarizeAdminApiFailures, type AdminApiFailure } from "@/features/system/admin-api-failures";
import type { MediaAsset, PageDocument } from "@/types/content";

/**
 * Phase 47 — Admin → Diagnostics → "Builder & publishing self-test".
 *
 * One click checks everything a save / upload / publish depends on and answers
 * PASS / WARN / FAIL with a one-line fix. Optional services (Turnstile, email,
 * IndexNow) are WARN when missing, never FAIL. No secret value, key, password,
 * token or connection string is ever part of the answer (see redactSecrets).
 *
 * The publishing check creates a temporary noindex page (never in the sitemap),
 * opens it, unpublishes it, checks it is gone, and deletes it — directly through
 * the database + cache helpers, so no IndexNow ping and no audit noise per step.
 */

export type SelfTestStatus = "pass" | "warn" | "fail";

export interface SelfTestCheck {
  id: string;
  label: string;
  status: SelfTestStatus;
  detail: string;
  /** One line telling the owner what to change (only when not PASS). */
  fix?: string;
  ms?: number;
}

export interface SelfTestReport {
  ranAt: string;
  overall: SelfTestStatus;
  checks: SelfTestCheck[];
  /** Step 2 of the publishing check still has to run (POST { verifyProbe }). */
  pendingProbe?: string;
}

export interface SelfTestContext {
  /** The address the Admin was opened on, e.g. https://www.montolab.com (fetches go here). */
  origin: string;
  /** The Host the request came in on. */
  requestHost: string;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  nowMs?: number;
}

const FETCH_TIMEOUT_MS = 7000;
/** A 1×1 transparent PNG (68 bytes) for the storage round trip. */
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64"
);

const SECRET_ENV_KEYS = [
  "AUTH_SECRET",
  "SESSION_SECRET",
  "DATABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_SERVICE_KEY",
  "RESEND_API_KEY",
  "TURNSTILE_SECRET_KEY",
  "INDEXNOW_KEY",
  "ADMIN_BOOTSTRAP_PASSWORD",
  "SITEMAP_MONITOR_SECRET",
  "CRON_SECRET",
];

/** Replaces any secret env value (or a long part of it) that slipped into a text. */
export function redactSecrets<T>(value: T, env: Record<string, string | undefined> = process.env): T {
  const secrets = SECRET_ENV_KEYS.map((k) => (env[k] || "").trim()).filter((v) => v.length >= 8);
  if (!secrets.length) return value;
  const clean = (text: string) => {
    let out = text;
    for (const s of secrets) {
      out = out.split(s).join("[hidden]");
      // Also hide connection-string passwords and long fragments (16+ chars).
      if (s.length >= 24) {
        for (let i = 0; i + 16 <= s.length; i += 8) out = out.split(s.slice(i, i + 16)).join("[hidden]");
      }
    }
    return out.replace(/(postgres(?:ql)?:\/\/[^:\s/]+:)[^@\s]+@/gi, "$1[hidden]@");
  };
  const walk = (v: unknown): unknown => {
    if (typeof v === "string") return clean(v);
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  return walk(value) as T;
}

export function overallStatus(checks: SelfTestCheck[]): SelfTestStatus {
  if (checks.some((c) => c.status === "fail")) return "fail";
  if (checks.some((c) => c.status === "warn")) return "warn";
  return "pass";
}

function errorCode(error: unknown): string {
  if (error && typeof error === "object") {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string" && /^[A-Z0-9_]{2,40}$/i.test(code)) return code;
  }
  return error instanceof Error ? error.name : "error";
}

async function timed(id: string, label: string, run: () => Promise<Omit<SelfTestCheck, "id" | "label">>): Promise<SelfTestCheck> {
  const start = Date.now();
  try {
    return { id, label, ...(await run()), ms: Date.now() - start };
  } catch (error) {
    return {
      id,
      label,
      status: "fail",
      detail: `The check stopped with an error (${errorCode(error)}).`,
      fix: "Open Admin → Diagnostics → Live site report for details, or check the Netlify function log.",
      ms: Date.now() - start,
    };
  }
}

async function get(fetchImpl: typeof fetch, url: string): Promise<{ status: number; text: string }> {
  const res = await fetchImpl(url, {
    method: "GET",
    cache: "no-store",
    redirect: "manual",
    headers: { "cache-control": "no-cache", "user-agent": "MontolabSelfTest/1.0" },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  const text = res.status < 300 ? await res.text() : "";
  return { status: res.status, text };
}

/* ------------------------------------------------------------------ */
/* Checks                                                              */
/* ------------------------------------------------------------------ */

export async function checkDatabaseRoundTrip(env: Record<string, string | undefined>): Promise<SelfTestCheck> {
  return timed("database", "Database write / read", async () => {
    const summary = getEnvReadinessSummary();
    const token = randomBytes(9).toString("hex");
    await db.saveAdminKvRecord("self_test_probe", { token, at: new Date().toISOString() });
    const back = await db.getAdminKvRecord<{ token?: string }>("self_test_probe");
    if (back?.token !== token) {
      return {
        status: "fail",
        detail: "A test value was written but a different value was read back.",
        fix: "Check DATABASE_URL on Netlify (use the Supabase pooler URL) and redeploy.",
      };
    }
    if (!summary.databaseUrlConfigured) {
      const prod = summary.strictProduction || env.NODE_ENV === "production";
      return {
        status: prod ? "fail" : "warn",
        detail: "Saved and read back — but in the local development file, not a real database.",
        fix: "Set DATABASE_URL (Supabase Postgres) in Netlify → Site configuration → Environment variables.",
      };
    }
    return { status: "pass", detail: "A test value was saved and read back from the database." };
  });
}

export async function checkStorage(ctx: Required<Pick<SelfTestContext, "origin" | "fetchImpl">>): Promise<SelfTestCheck> {
  return timed("storage", "Image uploads (storage)", async () => {
    const health = await verifyStorageHealth();
    if (!health.configured || health.provider === "unconfigured_production") {
      return {
        status: "fail",
        detail: "No file storage is set up, so uploads cannot be saved.",
        fix: "Set SUPABASE_SERVICE_ROLE_KEY (and NEXT_PUBLIC_SUPABASE_URL) on Netlify and create a public bucket.",
      };
    }
    if (!health.healthy) {
      return {
        status: "fail",
        detail: `The storage bucket “${health.bucket}” did not answer correctly.`,
        fix: "Check that the bucket exists, is public, and that SUPABASE_SERVICE_ROLE_KEY is the service_role key.",
      };
    }
    const stored = await storeMediaFile({ originalName: "montolab-self-test.png", mimeType: "image/png", buffer: TINY_PNG, ext: "png" });
    let readable = false;
    try {
      const url = new URL(stored.url, `${ctx.origin}/`).toString();
      readable = (await get(ctx.fetchImpl, url)).status === 200;
    } finally {
      await removeStoredMediaFile({ filename: stored.filename, storageProvider: stored.storageProvider } as MediaAsset).catch(() => undefined);
    }
    if (!readable) {
      return {
        status: "fail",
        detail: "A test image was uploaded, but its public link did not open.",
        fix: "Make the storage bucket public (Supabase → Storage → bucket → Public), then run the test again.",
      };
    }
    const local = health.provider === "local_dev";
    return {
      status: local ? "warn" : "pass",
      detail: local
        ? "Upload, open and delete work — using local files (development only)."
        : `A test image was uploaded to “${health.bucket}”, opened and deleted.`,
      ...(local ? { fix: "On the live site, set the Supabase storage variables so uploads survive a redeploy." } : {}),
    };
  });
}

function testPage(slug: string, token: string, live: boolean): PageDocument {
  const now = new Date().toISOString();
  const sections = [
    {
      id: "sec_self_test",
      type: "rich_text" as const,
      title: "Publishing self-test",
      isVisible: true,
      order: 1,
      config: { markdown: `This temporary page is created and removed by the Admin self-test. ${token}` },
    },
  ];
  return {
    id: `page_${slug}`,
    slug,
    title: "Publishing self-test",
    status: live ? "published" : "draft",
    scheduledFor: null,
    sections: live ? sections : [],
    draftSections: sections,
    seo: { noIndex: true, seoTitle: "Publishing self-test" },
    updatedAt: now,
  } as PageDocument;
}

const PROBE_SLUG = /^self-test-[0-9a-f]{8}$/;
const PROBE_TITLE = "Publishing self-test";
/** A test page left behind (e.g. the browser closed between the two steps) is removed after this. */
const PROBE_MAX_AGE_MS = 10 * 60_000;

/** True for a temporary page created by this self-test (never an owner page). */
export function isSelfTestProbePage(page: Pick<PageDocument, "slug" | "title"> | null | undefined): boolean {
  return Boolean(page && PROBE_SLUG.test(page.slug) && page.title === PROBE_TITLE);
}

async function removeProbe(slug: string): Promise<void> {
  await db.deletePage(slug).catch(() => false);
  revalidateCustomPagePaths(slug);
}

/** Deletes self-test pages older than 10 minutes (left over from an interrupted run). */
async function removeStaleProbes(nowMs: number): Promise<void> {
  const pages = await db.listPages().catch(() => [] as PageDocument[]);
  for (const page of pages) {
    if (!isSelfTestProbePage(page)) continue;
    const age = nowMs - Date.parse(page.updatedAt || "");
    if (!Number.isFinite(age) || age > PROBE_MAX_AGE_MS) await removeProbe(page.slug);
  }
}

/**
 * Step 1 of the publishing check: publish a temporary noindex page, open it
 * (must be 200 with its text), check the sitemap, then unpublish it.
 *
 * Next.js applies a cache refresh (revalidatePath) only when the request that
 * asked for it has finished — so "is the unpublished page gone?" cannot be
 * answered inside the same request. The result carries `pendingProbe`; the
 * panel then calls step 2 (verifyPublishingProbe) right away.
 */
export async function checkPublishing(
  ctx: Required<Pick<SelfTestContext, "origin" | "fetchImpl">> & { nowMs?: number }
): Promise<SelfTestCheck & { pendingProbe?: string }> {
  let pendingProbe: string | undefined;
  const check = await timed("publishing", "Publish → live page → unpublish", async () => {
    await removeStaleProbes(ctx.nowMs ?? Date.now());
    const slug = `self-test-${randomBytes(4).toString("hex")}`;
    if (!isCustomPageSlug(slug)) {
      return { status: "fail", detail: "The test page address is not allowed.", fix: "Report this to the developer." };
    }
    const token = `mtst${randomBytes(6).toString("hex")}`;
    const steps: string[] = [];
    let keep = false;
    try {
      await db.savePage(testPage(slug, token, true));
      revalidateCustomPagePaths(slug);
      const live = await get(ctx.fetchImpl, `${ctx.origin}/${slug}`);
      if (live.status !== 200 || !live.text.includes(token)) {
        return {
          status: "fail",
          detail: `A published test page answered ${live.status}${live.status === 200 ? " without its text" : ""}.`,
          fix: "Publishing does not reach the live site: redeploy, and make sure no extra CDN cache (e.g. Cloudflare “Cache Everything”) sits in front.",
        };
      }
      steps.push("published page opened (200)");
      if (!/<meta[^>]+name="robots"[^>]+noindex/i.test(live.text)) steps.push("noindex tag missing");

      const sitemap = await get(ctx.fetchImpl, `${ctx.origin}/sitemap.xml`);
      if (sitemap.status !== 200 || !sitemap.text.includes("<urlset")) {
        return {
          status: "fail",
          detail: `Pages publish correctly, but /sitemap.xml answered ${sitemap.status}.`,
          fix: "Open /sitemap.xml on the live site; if it fails, check the Netlify function log for the sitemap route.",
        };
      }
      if (sitemap.text.includes(`/${slug}<`)) steps.push("noindex test page is in the sitemap");
      steps.push("sitemap OK");

      // Unpublish now; step 2 (next request) checks the page is gone, then deletes it.
      await db.savePage(testPage(slug, token, false));
      revalidateCustomPagePaths(slug);
      keep = true;
      pendingProbe = slug;
      const warn = steps.some((s) => /missing|in the sitemap/.test(s));
      return {
        status: warn ? "warn" : "pass",
        detail: `${steps.join(" · ")} · checking that the unpublished page is gone…`,
        ...(warn ? { fix: "Hidden pages should carry noindex and stay out of the sitemap; report this to the developer." } : {}),
      };
    } finally {
      if (!keep) await removeProbe(slug);
    }
  });
  return pendingProbe && check.status !== "fail" ? { ...check, pendingProbe } : check;
}

/**
 * Step 2 of the publishing check (a separate request, so the cache refresh from
 * step 1 has been applied): the unpublished test page must answer 404. The
 * test page is always deleted. Only acts on a page this self-test created.
 */
export async function verifyPublishingProbe(
  slug: string,
  ctx: { origin: string; fetchImpl?: typeof fetch; previous?: SelfTestCheck }
): Promise<SelfTestCheck> {
  const fetchImpl = ctx.fetchImpl ?? fetch;
  const origin = ctx.origin.replace(/\/+$/, "");
  return timed("publishing", "Publish → live page → unpublish", async () => {
    if (!PROBE_SLUG.test(slug)) {
      return { status: "fail", detail: "Unknown self-test page.", fix: "Run the self-test again." };
    }
    const page = await db.getPageBySlug(slug).catch(() => null);
    if (!isSelfTestProbePage(page)) {
      return { status: "fail", detail: "The self-test page was already removed.", fix: "Run the self-test again." };
    }
    try {
      const gone = await get(fetchImpl, `${origin}/${slug}`);
      if (gone.status !== 404) {
        return {
          status: "fail",
          detail: `After unpublishing, the test page still answered ${gone.status} (expected 404).`,
          fix: "Cache refresh is not working: redeploy the site; if a CDN sits in front, let it respect the site's cache headers.",
        };
      }
    } finally {
      await removeProbe(slug);
    }
    const before = (ctx.previous?.detail || "").replace(/\s*·\s*checking that the unpublished page is gone…$/, "");
    const warn = ctx.previous?.status === "warn";
    return {
      status: warn ? "warn" : "pass",
      detail: `${before ? `${before} · ` : ""}unpublished page gone (404). The test page was deleted.`,
      ...(warn && ctx.previous?.fix ? { fix: ctx.previous.fix } : {}),
    };
  });
}

export function checkAuthSecret(): SelfTestCheck {
  const summary = getEnvReadinessSummary();
  if (!summary.sessionSecretValid) {
    return {
      id: "auth-secret",
      label: "Sign-in secret (AUTH_SECRET)",
      status: "fail",
      detail: "AUTH_SECRET is missing, too short (under 32 characters) or a placeholder.",
      fix: "Set AUTH_SECRET on Netlify to a random value of 32+ characters (e.g. openssl rand -base64 48) and redeploy.",
    };
  }
  if (summary.sessionSecretLowVariety) {
    return {
      id: "auth-secret",
      label: "Sign-in secret (AUTH_SECRET)",
      status: "warn",
      detail: "AUTH_SECRET is long enough but uses very few different characters.",
      fix: "Replace AUTH_SECRET with a random value (openssl rand -base64 48); all admins are signed out once.",
    };
  }
  return { id: "auth-secret", label: "Sign-in secret (AUTH_SECRET)", status: "pass", detail: "Set, 32+ characters, random-looking." };
}

function cleanHost(host: string): string {
  return host.trim().toLowerCase().replace(/:443$/, "");
}

export function checkSiteUrl(requestHost: string, env: Record<string, string | undefined>): SelfTestCheck {
  const id = "site-url";
  const label = "Site address (NEXT_PUBLIC_SITE_URL)";
  const raw = (env.NEXT_PUBLIC_SITE_URL || "").trim();
  if (!raw) {
    return {
      id,
      label,
      status: env.NODE_ENV === "production" ? "fail" : "warn",
      detail: "NEXT_PUBLIC_SITE_URL is not set, so links in the sitemap and emails may use the wrong address.",
      fix: "Set NEXT_PUBLIC_SITE_URL=https://www.your-domain.com on Netlify and redeploy.",
    };
  }
  let siteHost = "";
  try {
    siteHost = new URL(getCanonicalSiteUrl()).host.toLowerCase();
  } catch {
    siteHost = "";
  }
  const req = cleanHost(requestHost);
  if (!siteHost) {
    return { id, label, status: "fail", detail: "NEXT_PUBLIC_SITE_URL is not a valid address.", fix: "Use the full address, e.g. https://www.your-domain.com" };
  }
  if (req === siteHost) return { id, label, status: "pass", detail: `Matches the address you are using (${siteHost}).` };
  const bare = (h: string) => h.replace(/^www\./, "");
  if (bare(req) === bare(siteHost)) {
    return {
      id,
      label,
      status: "warn",
      detail: `You opened Admin on ${req}, the site address is ${siteHost} (www difference).`,
      fix: `Open Admin on https://${siteHost}/admin so cookies and links use one address.`,
    };
  }
  return {
    id,
    label,
    status: "warn",
    detail: `You opened Admin on ${req}, but the site address is ${siteHost}.`,
    fix: `Fine for a preview; for the live site open https://${siteHost}/admin, or correct NEXT_PUBLIC_SITE_URL.`,
  };
}

export function checkWriteHosts(requestHost: string, env: Record<string, string | undefined>): SelfTestCheck {
  const id = "write-hosts";
  const label = "Allowed Admin hosts (ALLOWED_WRITE_HOSTS)";
  const configured = readMontolabEnv("ALLOWED_WRITE_HOSTS") ?? env.MONTOLAB_ALLOWED_WRITE_HOSTS ?? "";
  const entries = configured.split(",").map((s) => s.trim()).filter(Boolean);
  const bad = entries.filter((e) => !normalizeConfiguredWriteHost(e));
  if (bad.length) {
    return {
      id,
      label,
      status: "fail",
      detail: `${bad.length} entr${bad.length === 1 ? "y is" : "ies are"} not a plain host name, so the whole list is ignored.`,
      fix: "Use host names only, comma-separated, e.g. www.montolab.com,montolab.com",
    };
  }
  if (env.NODE_ENV !== "production") {
    return { id, label, status: "pass", detail: "Not needed while developing locally." };
  }
  const ok = isAllowedProductionWriteHost(cleanHost(requestHost), configured, platformWriteHosts(env));
  if (!ok) {
    return {
      id,
      label,
      status: "warn",
      detail: `${cleanHost(requestHost)} is not in the allowed list — saving from this address may be refused.`,
      fix: "Add this host to ALLOWED_WRITE_HOSTS on Netlify (comma-separated) and redeploy.",
    };
  }
  return {
    id,
    label,
    status: "pass",
    detail: entries.length ? `${entries.length} host(s) allowed, including this one.` : "This host is the site's own Netlify address.",
  };
}

export function checkOptionalKeys(origin: string, env: Record<string, string | undefined>): SelfTestCheck[] {
  const out: SelfTestCheck[] = [];
  const siteKey = Boolean(env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim());
  const secretKey = Boolean(env.TURNSTILE_SECRET_KEY?.trim());
  out.push(
    isTurnstileEnabled(env)
      ? { id: "turnstile", label: "Spam protection (Turnstile)", status: "pass", detail: "Both Turnstile keys are set." }
      : siteKey !== secretKey
        ? {
            id: "turnstile",
            label: "Spam protection (Turnstile)",
            status: "fail",
            detail: `Only the ${siteKey ? "site" : "secret"} key is set, so Turnstile stays off.`,
            fix: "Set both NEXT_PUBLIC_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY (free at Cloudflare), then redeploy.",
          }
        : {
            id: "turnstile",
            label: "Spam protection (Turnstile)",
            status: "warn",
            detail: "Optional — off. Forms use the honeypot and rate limit.",
            fix: "For extra spam protection add free Cloudflare Turnstile keys (both) on Netlify.",
          }
  );

  const resend = Boolean(env.RESEND_API_KEY?.trim());
  const to = Boolean(env.NOTIFICATION_TO_EMAIL?.trim() || env.LEAD_NOTIFICATION_EMAIL?.trim());
  out.push(
    resend && to
      ? { id: "email", label: "Lead emails (Resend)", status: "pass", detail: "Resend key and notification address are set." }
      : {
          id: "email",
          label: "Lead emails (Resend)",
          status: "warn",
          detail: resend ? "Resend key set, but no NOTIFICATION_TO_EMAIL." : "Optional — off. Leads are still saved in Admin → Leads.",
          fix: resend ? "Set NOTIFICATION_TO_EMAIL to the inbox that should get new leads." : "To get an email per lead, add a free RESEND_API_KEY and NOTIFICATION_TO_EMAIL.",
        }
  );

  const rawKey = (env.INDEXNOW_KEY || "").trim();
  const key = readIndexNowKey(env);
  if (rawKey && !key) {
    out.push({
      id: "indexnow",
      label: "IndexNow (Bing)",
      status: "fail",
      detail: "INDEXNOW_KEY is set but has an invalid format (8–128 letters, digits or dashes).",
      fix: "Generate a new key (e.g. a UUID) and set it as INDEXNOW_KEY on Netlify.",
    });
  } else if (!key) {
    out.push({
      id: "indexnow",
      label: "IndexNow (Bing)",
      status: "warn",
      detail: "Optional — off. Bing finds pages through the sitemap.",
      fix: "Set INDEXNOW_KEY (any UUID) on Netlify to tell Bing about changes instantly.",
    });
  } else {
    const host = resolveIndexNowHost(getCanonicalSiteUrl(), env.INDEXNOW_HOST);
    const originHost = (() => {
      try {
        return new URL(origin).host.toLowerCase();
      } catch {
        return "";
      }
    })();
    out.push(
      host && host === originHost
        ? { id: "indexnow", label: "IndexNow (Bing)", status: "pass", detail: `Key set; pings are sent for ${host}.` }
        : {
            id: "indexnow",
            label: "IndexNow (Bing)",
            status: "warn",
            detail: `Key set; pings are only sent from ${host || "the site address"}, not from ${originHost || "this address"}.`,
            fix: "Normal on a preview. On the live site, NEXT_PUBLIC_SITE_URL (or INDEXNOW_HOST) must be the live domain.",
          }
    );
  }
  return out;
}

export async function checkAdminApiErrors(nowMs: number): Promise<SelfTestCheck> {
  return timed("admin-api", "Admin API errors (last 24 h)", async () => {
    const [list, incidents] = await Promise.all([
      db.getAdminKvRecord<AdminApiFailure[]>(ADMIN_API_FAILURE_KEY),
      db.listSiteErrorIncidents().catch(() => []),
    ]);
    const summary = summarizeAdminApiFailures(list, nowMs);
    const apiIncidents = incidents.filter(
      (i) => i.source === "api" && !i.resolved && nowMs - Date.parse(i.lastSeenAt) < 24 * 60 * 60 * 1000
    );
    const serverErrors = summary.server + apiIncidents.reduce((n, i) => n + (i.occurrences || 1), 0);
    if (summary.total === 0 && apiIncidents.length === 0) {
      return { status: "pass", detail: "No failed saves, uploads or sign-ins in the last 24 hours." };
    }
    const top = summary.groups.slice(0, 3).map((g) => `${g.key} (${g.count}×)`);
    if (apiIncidents.length) top.push(`${apiIncidents.length} server error incident(s)`);
    return {
      status: serverErrors > 0 ? "fail" : "warn",
      detail: `${summary.total} failed request(s): ${top.join(", ")}.`,
      fix:
        serverErrors > 0
          ? "Server errors (5xx): open Admin → Diagnostics → incidents, or the Netlify function log, at the time shown."
          : "Client errors (4xx) are usually a form value that was refused — repeat the action and read the message shown.",
    };
  });
}

/** Phase 49: where the server and the database are, and one measured round trip. */
export async function checkSpeed(env: Record<string, string | undefined>): Promise<SelfTestCheck> {
  return timed("speed", "Server ↔ database distance (speed)", async () => {
    const result = await measureDatabaseSpeed(env);
    if (!result) {
      return {
        status: "warn",
        detail: "No real database is configured here, so the distance could not be measured.",
        fix: "Set DATABASE_URL on the live site (Netlify → Site configuration → Environment variables), then run this test there.",
      };
    }
    return { status: result.status, detail: result.detail, ...(result.fix ? { fix: result.fix } : {}) };
  });
}

/** Runs every check (in parallel where safe) and returns a redacted report. */
export async function runBuilderSelfTest(ctx: SelfTestContext): Promise<SelfTestReport> {
  const env = ctx.env ?? process.env;
  const fetchImpl = ctx.fetchImpl ?? fetch;
  const nowMs = ctx.nowMs ?? Date.now();
  const origin = ctx.origin.replace(/\/+$/, "");
  // The speed check runs first, alone, so the other checks do not slow its round trips.
  const speed = await checkSpeed(env);
  const [database, storage, publishing, adminApi] = await Promise.all([
    checkDatabaseRoundTrip(env),
    checkStorage({ origin, fetchImpl }),
    checkPublishing({ origin, fetchImpl, nowMs }),
    checkAdminApiErrors(nowMs),
  ]);
  const { pendingProbe, ...publishingCheck } = publishing;
  const checks: SelfTestCheck[] = [
    speed,
    database,
    storage,
    publishingCheck,
    checkAuthSecret(),
    checkSiteUrl(ctx.requestHost, env),
    checkWriteHosts(ctx.requestHost, env),
    ...checkOptionalKeys(origin, env),
    adminApi,
  ];
  return redactSecrets(
    { ranAt: new Date(nowMs).toISOString(), overall: overallStatus(checks), checks, ...(pendingProbe ? { pendingProbe } : {}) },
    env
  );
}
