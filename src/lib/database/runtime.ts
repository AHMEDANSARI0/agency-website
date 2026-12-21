import { AsyncLocalStorage } from "node:async_hooks";
import { revalidatePath, revalidateTag } from "next/cache";
import { pathVariants, scheduleCdnPurge } from "@/lib/cache/cdn-revalidate";
import postgres from "postgres";
import { readMontolabEnv } from "@/lib/env-compat";
import type { BrandAssetConfig } from "@/types/brand";
import type {
  BlogPost,
  CaseStudyItem,
  FaqItem,
  PageDocument,
  RedirectRule,
  ServiceCategoryPillar,
  ServiceItem,
  SiteSettings,
  TeamMember,
  TestimonialItem,
} from "@/types/content";
import type { ThemeConfiguration } from "@/types/theme";
import { normalizeCardMotion, type CardMotionConfig } from "@/features/card-motion/config";
import { normalizeStoredThemeConfig } from "@/features/themes/presets";
import {
  DatabaseUnavailableError,
  isNextBuildPhase,
  isPlaceholderEnvValue,
  isProductionEnvironment,
  isServerlessRuntime,
  type DatabaseFailureCode,
} from "@/lib/env";
import {
  buildBootstrapSuperAdmin,
  createInitialSeedSnapshot,
} from "./seed-data";
import {
  normalizeLegacyHomePage,
  normalizeLegacySiteSettings,
  normalizePgIsoTimestamp,
  normalizePgNullableIsoTimestamp,
} from "./local-snapshot";
import {
  currentPgScope,
  hyperdriveConnectionString,
  isCloudflareWorkersRuntime,
} from "./request-scope";

export { normalizePgIsoTimestamp, normalizePgNullableIsoTimestamp };

export type DatabaseDriverMode =
  | "supabase_postgres"
  | "local_file_fallback"
  | "unconfigured_production";

export interface DatabaseErrorEvent {
  timestamp: string;
  code: DatabaseFailureCode;
  message: string;
}

export interface DatabaseHealthVerification {
  driver: DatabaseDriverMode;
  connected: boolean;
  schemaReady: boolean;
  appliedMigrations: string[];
  missingTables: string[];
  missingColumns: string[];
  missingMigrations?: string[];
  latencyMs: number;
  backupCount: number;
  lastBackupAt: string | null;
  recentErrorCount: number;
  errorCode?: DatabaseFailureCode;
  message: string;
}

export const REQUIRED_POSTGRES_TABLES = [
  "users",
  "audit_logs",
  "kv_configs",
  "pages",
  "services",
  "case_studies",
  "blog_posts",
  "faqs",
  "testimonials",
  "team_members",
  "media_assets",
  "leads",
  "lead_idempotency_keys",
  "redirects",
  "schema_migrations",
  "rate_limits",
  "admin_login_lockouts",
  "database_backups",
] as const;
export const REQUIRED_MIGRATIONS = [
  "0001_omniflow_schema", "0002_production_upgrade", "0003_crm_and_operations",
  "0004_security_and_performance", "0005_rate_limit_fixed_window",
  "0006_admin_login_lockouts",
  "0007_montolab_brand_migration",
] as const;
export const REQUIRED_RATE_LIMIT_COLUMNS = ["bucket_key", "count", "window_start", "expires_at"] as const;
export const REQUIRED_ADMIN_LOGIN_LOCKOUT_COLUMNS = [
  "device_key",
  "failed_attempts",
  "lockout_count",
  "locked_until",
  "updated_at",
] as const;

export const REQUIRED_USER_COLUMNS = [
  "must_change_password",
  "session_version",
  "password_changed_at",
  "recovery_token_hash",
  "recovery_expires_at",
] as const;


// The pooled client, its URL, concurrency slots and in-flight reads live in a
// PgScope: one shared scope on Node.js, one per request on Cloudflare Workers.
let lastClientUrl = "";
let postgresFallbackUntil = 0;
let loggedFallbackNoticeForUrl = "";
let postgresBootstrapChecked = false;
let postgresBaselineSeeded = false;
export const recentDbErrors: DatabaseErrorEvent[] = [];

export function isPostgresFallbackActive(): boolean {
  return Date.now() < postgresFallbackUntil;
}

export function recordSanitizedDbError(code: DatabaseFailureCode, message: string): void {
  recentDbErrors.unshift({
    timestamp: new Date().toISOString(),
    code,
    message,
  });
  if (recentDbErrors.length > 25) {
    recentDbErrors.length = 25;
  }
}

let lastRawDbLogAt = 0;

/**
 * Phase 30: the driver's own message (e.g. a TLS or socket error) for Workers Logs /
 * server logs, once a minute at most, with credentials removed. The classified
 * public message alone hides the real cause.
 */
function logRawDbFailure(code: DatabaseFailureCode, err: unknown): void {
  if (Boolean(process.env.VITEST) || process.env.NODE_ENV === "test") return;
  const now = Date.now();
  if (now - lastRawDbLogAt < 60_000) return;
  lastRawDbLogAt = now;
  const e = err as { code?: unknown; message?: unknown; cause?: { message?: unknown } };
  const detail = [e?.code ? String(e.code) : "", String(e?.message ?? err), e?.cause?.message ? `cause: ${String(e.cause.message)}` : ""]
    .filter(Boolean)
    .join(" | ")
    .replace(/postgres(ql)?:\/\/[^\s"']+/gi, "postgresql://***")
    .slice(0, 400);
  const via = hyperdriveConnectionString() ? "hyperdrive" : "DATABASE_URL";
  console.error(`[montolab:db] ${code} (via ${via}): ${detail}`);
}

export function dedupeInFlight<T>(key: string, factory: () => Promise<T>): Promise<T> {
  const inFlightReads = currentPgScope().inFlight;
  const existing = inFlightReads.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const pending = factory().finally(() => {
    inFlightReads.delete(key);
  });
  inFlightReads.set(key, pending);
  return pending;
}

export function isPlaceholderDatabaseUrl(url: string): boolean {
  return isPlaceholderEnvValue(url) || !/^postgres(ql)?:\/\//i.test(url.trim());
}

const ORM_PSEUDO_QUERY_PARAMS = [
  "pgbouncer",
  "connection_limit",
  "pool_timeout",
  "schema",
  "supa",
  "uselibpqcompat",
] as const;

function stripUnsupportedPostgresQueryParams(rawUrl: string): string {
  const qIndex = rawUrl.indexOf("?");
  if (qIndex === -1) return rawUrl;

  const base = rawUrl.slice(0, qIndex);
  const hashIndex = rawUrl.indexOf("#", qIndex);
  const rawQuery =
    hashIndex === -1
      ? rawUrl.slice(qIndex + 1)
      : rawUrl.slice(qIndex + 1, hashIndex);
  const hashSuffix = hashIndex === -1 ? "" : rawUrl.slice(hashIndex);

  const params = new URLSearchParams(rawQuery);
  let modified = false;
  for (const key of ORM_PSEUDO_QUERY_PARAMS) {
    if (params.has(key)) {
      params.delete(key);
      modified = true;
    }
  }
  if (!modified) return rawUrl;

  const nextQuery = params.toString();
  return nextQuery ? `${base}?${nextQuery}${hashSuffix}` : `${base}${hashSuffix}`;
}

/**
 * On Vercel Serverless, Supabase Session Pooler (:5432, ~15 client cap) saturates under concurrent
 * Lambda invocations (EMAXCONNSESSION). Upgrading to Transaction Pooler (:6543, 200+ clients)
 * works seamlessly with prepare: false. Also strips Prisma/ORM-only query flags (?pgbouncer=true)
 * which otherwise cause postgres.js to send unrecognized GUC startup parameters to PostgreSQL.
 */
export function normalizeDatabaseUrlForRuntime(
  rawUrl: string,
  options?: { serverless?: boolean }
): string {
  let cleaned = stripUnsupportedPostgresQueryParams(rawUrl.trim());
  const serverless = options?.serverless ?? isServerlessRuntime();
  if (
    serverless &&
    readMontolabEnv("FORCE_SESSION_POOLER") !== "true" &&
    /\.pooler\.supabase\.com(?::5432\b|(?=\/|$|\?))/i.test(cleaned)
  ) {
    cleaned = cleaned.replace(
      /(\.pooler\.supabase\.com)(?::5432\b|(?=\/|$|\?))/i,
      "$1:6543"
    );
  }
  return cleaned;
}

export interface CachedPostgresKvBundle {
  siteSettings?: SiteSettings;
  siteSettingsDraft?: SiteSettings;
  themeConfig?: ThemeConfiguration;
  themeConfigUpgraded?: boolean;
  cardMotion?: CardMotionConfig;
  cardMotionDraft?: CardMotionConfig;
  brandAssets?: BrandAssetConfig;
  brandAssetsDraft?: BrandAssetConfig;
  servicePillars?: ServiceCategoryPillar[];
  expiresAt: number;
}

export interface CachedPostgresPublicCatalog {
  services: ServiceItem[];
  caseStudies: CaseStudyItem[];
  blogPosts: BlogPost[];
  faqs: FaqItem[];
  testimonials: TestimonialItem[];
  teamMembers: TeamMember[];
  pages: PageDocument[];
  activeRedirects: RedirectRule[];
  expiresAt: number;
}

let cachedPgKvBundle: CachedPostgresKvBundle | null = null;
let cachedPgPublicCatalog: CachedPostgresPublicCatalog | null = null;

export function safeRevalidateNextCache(tags: string[], paths: string[]): void {
  if (Boolean(process.env.VITEST) || process.env.NODE_ENV === "test") {
    return;
  }
  for (const tag of tags) {
    try {
      revalidateTag(tag);
    } catch {
      // Safe outside Next.js request context
    }
  }
  for (const p of paths) {
    // Phase 35: literal + encoded path (opennextjs-netlify #3589).
    for (const variant of pathVariants(p)) {
      try {
        revalidatePath(variant);
      } catch {
        // Safe outside Next.js request context
      }
    }
  }
  scheduleCdnPurge();
}

/**
 * Phase 49 (speed): forget only this server instance's in-memory copies.
 * Used when nothing public changed — a new / recycled database connection
 * (every cold start), a first-run seed row, an automatic format upgrade or a
 * draft save. It never revalidates the public pages and never purges the CDN:
 * before Phase 49 every cold start emptied Netlify's whole cache, so visitors
 * kept landing on slow, freshly rendered pages.
 */
export function clearPgMemoryCaches(): void {
  cachedPgKvBundle = null;
  cachedPgPublicCatalog = null;
}

/** In-memory KV copy only (see clearPgMemoryCaches). */
export function forgetPgKvBundle(): void {
  cachedPgKvBundle = null;
}

export function invalidatePgKvBundle(): void {
  cachedPgKvBundle = null;
  safeRevalidateNextCache(
    ["settings", "theme", "brand", "services"],
    ["/", "/how-it-works", "/about", "/pricing", "/contact", "/faq", "/services"]
  );
}

export function invalidatePgPublicCatalog(): void {
  cachedPgPublicCatalog = null;
  safeRevalidateNextCache(
    [
      "pages",
      "services",
      "caseStudies",
      "blog",
      "faqs",
      "team",
      "testimonials",
      "media",
      "redirects",
    ],
    [
      "/",
      "/how-it-works",
      "/about",
      "/pricing",
      "/contact",
      "/services",
      "/case-studies",
      "/work",
      "/blog",
      "/faq",
      "/team",
      "/sitemap.xml",
      "/feed.xml",
      "/rss.xml",
    ]
  );
}

/**
 * Supabase Supavisor Transaction Pooler (:6543) deadlocks when postgres.js
 * pipelines multiple extended-protocol queries onto an already-busy socket
 * (`busy.shift()` in postgres.js triggers whenever concurrent queries > `max`).
 * Pairing `MAX_CONCURRENT_PG_OPS = 3` with `max >= 6` guarantees idle sockets
 * (`open.length + closed.length >= 3`) are always available so query pipelining
 * onto a busy Supavisor socket never occurs.
 */
const MAX_CONCURRENT_PG_OPS = 3;
const pgSlotStorage = new AsyncLocalStorage<boolean>();

export async function withPgConcurrencySlot<T>(
  fn: () => Promise<T>
): Promise<T> {
  if (pgSlotStorage.getStore()) {
    return fn();
  }

  const scope = currentPgScope();
  while (scope.activeOps >= MAX_CONCURRENT_PG_OPS) {
    await new Promise<void>((resolve) => {
      scope.waiters.push(resolve);
    });
  }

  scope.activeOps += 1;
  try {
    return await pgSlotStorage.run(true, fn);
  } finally {
    scope.activeOps = Math.max(0, scope.activeOps - 1);
    const next = scope.waiters.shift();
    if (next) next();
  }
}

export function resetCachedSqlClient(): void {
  // Phase 49: a new connection changes no content — memory only, no CDN purge.
  clearPgMemoryCaches();
  const scope = currentPgScope();
  if (scope.client) {
    const stale = scope.client;
    scope.client = null;
    stale.end({ timeout: 0 }).catch(() => undefined);
  }
}

export function getPostgresClient(): ReturnType<typeof postgres> | null {
  // Never open live external Postgres sockets during `next build` compilation
  if (isNextBuildPhase()) return null;

  const rawUrl = process.env.DATABASE_URL?.trim() || "";
  if (isPlaceholderDatabaseUrl(rawUrl)) return null;
  // Cloudflare Hyperdrive (optional) replaces the direct Supabase URL with a pooled local one.
  const url = hyperdriveConnectionString() ?? normalizeDatabaseUrlForRuntime(rawUrl);
  const scope = currentPgScope();

  // Only suppress retries in non-production dev mode; production always surfaces accurate status
  if (
    !isProductionEnvironment() &&
    Date.now() < postgresFallbackUntil &&
    scope.url === url
  ) {
    return null;
  }

  if (!scope.client || scope.url !== url) {
    resetCachedSqlClient();
    scope.url = url;
    if (lastClientUrl !== url) {
      // A different database: re-check schema/baseline (not on every per-request Workers client).
      lastClientUrl = url;
      postgresBootstrapChecked = false;
      postgresBaselineSeeded = false;
    }
    const isSupabaseHost =
      url.includes(".supabase.co") || url.includes(".supabase.com");
    const serverless = isServerlessRuntime() || isCloudflareWorkersRuntime();
    const strictProd = isProductionEnvironment();

    scope.client = postgres(url, {
      // 6 pooled sockets paired with MAX_CONCURRENT_PG_OPS = 3 ensures postgres.js
      // always picks an `open` or `closed` socket and NEVER pipelines onto `busy`.
      max: serverless ? 6 : 8,
      fetch_types: false, // Skip cold pg_catalog.pg_type OID query on serverless connect
      idle_timeout: serverless ? 10 : 15,
      max_lifetime: 60 * 5,
      connect_timeout: strictProd ? 12 : 5,
      prepare: false, // Required for Supabase PgBouncer/Supavisor Transaction Pooler (:6543)
      // Parse DATE (1082) and TIMESTAMP/TIMESTAMPTZ (1114, 1184) directly into ISO-8601 strings
      // instead of JS Date objects so all Admin & RSC string helpers (.replace/.slice/.startsWith) work seamlessly.
      types: {
        isoTimestamp: {
          to: 1184,
          from: [1114, 1184],
          serialize: (x: unknown) =>
            x instanceof Date ? x.toISOString() : String(x),
          parse: (x: string) => {
            const d = new Date(x);
            return Number.isNaN(d.getTime()) ? String(x) : d.toISOString();
          },
        },
        isoDate: {
          to: 1082,
          from: [1082],
          serialize: (x: unknown) =>
            x instanceof Date ? x.toISOString().slice(0, 10) : String(x),
          parse: (x: string) => String(x).slice(0, 10),
        },
      },
      ...(isSupabaseHost ? { ssl: "require" } : {}),
    });
  }
  return scope.client;
}

export function isDirectIpv6SupabaseHost(url: string): boolean {
  return /@db\.[a-z0-9-]+\.supabase\.co(?::\d+)?(?:\/|$)/i.test(url.trim());
}

export function classifyDatabaseError(err: unknown): DatabaseUnavailableError {
  if (err instanceof DatabaseUnavailableError) return err;

  const code =
    err && typeof err === "object" && "code" in err
      ? String((err as { code?: unknown }).code || "")
      : "";
  const message =
    err && typeof err === "object" && "message" in err
      ? String((err as { message?: unknown }).message || "")
      : "Database error";

  if (code === "28P01" || code === "28000" || /password authentication failed|Tenant or user not found/i.test(message)) {
    return new DatabaseUnavailableError(
      "DB_AUTH_FAILED",
      "Database authentication failed. Verify DATABASE_URL username (postgres.<project-ref> on Pooler) and URL-encoded password in Vercel."
    );
  }

  if (code === "42P01" || code === "42703" || code === "3D000") {
    return new DatabaseUnavailableError(
      "DB_SCHEMA_MISSING",
      "Database schema is missing required tables or columns. Run migrations 0001 through 0004 in Supabase SQL Editor."
    );
  }

  if (code === "EMAXCONNSESSION" || code === "53300" || /max clients reached|too many connections/i.test(message)) {
    return new DatabaseUnavailableError(
      "DB_POOL_SATURATED",
      "Database connection pool limit reached. Configure Supabase Transaction Pooler (:6543) for serverless traffic."
    );
  }

  if (
    code === "ENOTFOUND" ||
    code === "EAI_AGAIN" ||
    code === "ECONNREFUSED" ||
    code === "ECONNRESET" ||
    code === "ETIMEDOUT" ||
    code === "ENETUNREACH" ||
    code === "EHOSTUNREACH" ||
    code === "CONNECT_TIMEOUT" ||
    code === "CONNECTION_CLOSED" ||
    code === "CONNECTION_DESTROYED" ||
    code === "CONNECTION_ENDED" ||
    code === "42704" ||
    code.startsWith("08") ||
    /getaddrinfo|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|CONNECT_TIMEOUT|CONNECTION_ENDED|ENETUNREACH/i.test(message)
  ) {
    const activeUrl = currentPgScope().url || process.env.DATABASE_URL?.trim() || "";
    if (isServerlessRuntime() && isDirectIpv6SupabaseHost(activeUrl)) {
      return new DatabaseUnavailableError(
        "DB_CONNECTION_FAILED",
        "Supabase Direct Connection host (db.<project-ref>.supabase.co) is IPv6-only and unreachable from Vercel IPv4 Serverless. Switch DATABASE_URL in Vercel to Supabase Transaction Pooler (aws-0-<region>.pooler.supabase.com:6543)."
      );
    }

    return new DatabaseUnavailableError(
      "DB_CONNECTION_FAILED",
      "Database service is currently unreachable. Verify the Supabase project is active (not paused) and that DATABASE_URL (or the Cloudflare Hyperdrive binding) points at it."
    );
  }

  return new DatabaseUnavailableError(
    "DB_QUERY_FAILED",
    "A database operation failed unexpectedly."
  );
}

function isConnectivityOrSchemaError(err: unknown): boolean {
  const classified = classifyDatabaseError(err);
  return classified.code !== "DB_QUERY_FAILED";
}

function tripDevCircuitBreaker(err: unknown): void {
  const scope = currentPgScope();
  const url = scope.url || process.env.DATABASE_URL?.trim() || "";
  postgresFallbackUntil = Date.now() + 60_000;

  if (scope.client) {
    const staleClient = scope.client;
    scope.client = null;
    staleClient.end({ timeout: 0 }).catch(() => undefined);
  }

  if (loggedFallbackNoticeForUrl !== url) {
    loggedFallbackNoticeForUrl = url;
    const classified = classifyDatabaseError(err);
    console.warn(
      `[Montolab Dev DB] PostgreSQL unavailable (${classified.code}) — switched to local development JSON store (data/montolab-db.json).`
    );
  }
}

export function withHardDbTimeout<T>(promise: Promise<T>, timeoutMs = 6_000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const timeoutErr = Object.assign(
        new Error(`PostgreSQL connection timed out after ${timeoutMs}ms`),
        { code: "CONNECT_TIMEOUT" }
      );
      reject(timeoutErr);
    }, timeoutMs);
    if (typeof timer.unref === "function") {
      timer.unref();
    }

    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

/**
 * Seeds baseline CMS records into an empty PostgreSQL database once via an atomic transaction.
 * Deduplicated in-flight so concurrent SSR layout/metadata/page queries never race multiple seed
 * transactions simultaneously. Uses ON CONFLICT DO NOTHING so existing production content, users,
 * and leads are NEVER overwritten.
 */
export async function ensurePostgresBaselineSeed(
  sql: ReturnType<typeof postgres>
): Promise<void> {
  if (postgresBaselineSeeded) return;

  await dedupeInFlight("postgres_baseline_seed", async () => {
    if (postgresBaselineSeeded) return;

    const existingKv = await sql<{ cnt: number }[]>`
      SELECT count(*)::int AS cnt
      FROM kv_configs
      WHERE key IN ('site_settings', 'site_settings_draft', 'theme_config', 'card_motion', 'card_motion_draft', 'brand_assets', 'brand_assets_draft', 'service_pillars')
    `;
    if ((existingKv[0]?.cnt ?? 0) >= 8) {
      postgresBaselineSeeded = true;
      return;
    }

    const initial = createInitialSeedSnapshot();
    const themeSeed = initial.themeConfig;

    // Single-round-trip atomic CTE seed across all 7 baseline tables (~280ms cross-region
    // instead of 28 sequential INSERT round-trips that previously timed out at 6,000ms).
    await sql`
      WITH ins_kv AS (
        INSERT INTO kv_configs (key, payload, updated_at)
        VALUES
          ('site_settings', ${sql.json(initial.siteSettings as unknown as postgres.JSONValue)}, NOW()),
          ('site_settings_draft', ${sql.json(initial.siteSettingsDraft as unknown as postgres.JSONValue)}, NOW()),
          ('theme_config', ${sql.json(themeSeed as unknown as postgres.JSONValue)}, NOW()),
          ('card_motion', ${sql.json(initial.cardMotion as unknown as postgres.JSONValue)}, NOW()),
          ('card_motion_draft', ${sql.json(initial.cardMotionDraft as unknown as postgres.JSONValue)}, NOW()),
          ('brand_assets', ${sql.json(initial.brandAssets as unknown as postgres.JSONValue)}, NOW()),
          ('brand_assets_draft', ${sql.json(initial.brandAssetsDraft as unknown as postgres.JSONValue)}, NOW()),
          ('service_pillars', ${sql.json(initial.servicePillars as unknown as postgres.JSONValue)}, NOW())
        ON CONFLICT (key) DO NOTHING
      ),
      ins_pages AS (
        INSERT INTO pages (id, slug, title, status, payload, updated_at)
        SELECT
          elem->>'id',
          elem->>'slug',
          elem->>'title',
          elem->>'status',
          elem,
          COALESCE((elem->>'updatedAt')::timestamptz, NOW())
        FROM jsonb_array_elements(${sql.json(initial.pages as unknown as postgres.JSONValue)}) AS elem
        ON CONFLICT DO NOTHING
      ),
      ins_services AS (
        INSERT INTO services (id, slug, title, category_slug, is_flagship_priority, status, sort_order, payload, updated_at)
        SELECT
          elem->>'id',
          elem->>'slug',
          elem->>'title',
          elem->>'categorySlug',
          COALESCE((elem->>'isFlagshipPriority')::boolean, false),
          elem->>'status',
          COALESCE((elem->>'order')::int, 0),
          elem,
          COALESCE((elem->>'updatedAt')::timestamptz, NOW())
        FROM jsonb_array_elements(${sql.json(initial.services as unknown as postgres.JSONValue)}) AS elem
        ON CONFLICT DO NOTHING
      ),
      ins_cases AS (
        INSERT INTO case_studies (id, slug, title, work_type, status, payload, updated_at)
        SELECT
          elem->>'id',
          elem->>'slug',
          elem->>'title',
          elem->>'workType',
          elem->>'status',
          elem,
          COALESCE((elem->>'updatedAt')::timestamptz, NOW())
        FROM jsonb_array_elements(${sql.json(initial.caseStudies as unknown as postgres.JSONValue)}) AS elem
        ON CONFLICT DO NOTHING
      ),
      ins_posts AS (
        INSERT INTO blog_posts (id, slug, title, category, author_id, status, published_at, payload, updated_at)
        SELECT
          elem->>'id',
          elem->>'slug',
          elem->>'title',
          elem->>'category',
          elem->>'authorId',
          elem->>'status',
          NULLIF(elem->>'publishedAt', '')::timestamptz,
          elem,
          COALESCE((elem->>'updatedAt')::timestamptz, NOW())
        FROM jsonb_array_elements(${sql.json(initial.blogPosts as unknown as postgres.JSONValue)}) AS elem
        ON CONFLICT DO NOTHING
      ),
      ins_faqs AS (
        INSERT INTO faqs (id, category, sort_order, is_published, question, answer)
        SELECT
          elem->>'id',
          elem->>'category',
          COALESCE((elem->>'order')::int, 0),
          COALESCE((elem->>'isPublished')::boolean, true),
          elem->>'question',
          elem->>'answer'
        FROM jsonb_array_elements(${sql.json(initial.faqs as unknown as postgres.JSONValue)}) AS elem
        ON CONFLICT DO NOTHING
      ),
      ins_team AS (
        INSERT INTO team_members (id, is_founder, sort_order, is_published, payload)
        SELECT
          elem->>'id',
          COALESCE((elem->>'isFounder')::boolean, false),
          COALESCE((elem->>'order')::int, 0),
          COALESCE((elem->>'isPublished')::boolean, true),
          elem
        FROM jsonb_array_elements(${sql.json(initial.teamMembers as unknown as postgres.JSONValue)}) AS elem
        ON CONFLICT DO NOTHING
      )
      SELECT 1
    `;

    postgresBaselineSeeded = true;
  });
}

export async function runWithDbFallback<T>(
  pgOp: (sql: ReturnType<typeof postgres>) => Promise<T | undefined>,
  localOp: () => T | Promise<T>
): Promise<T> {
  const strictProd = isProductionEnvironment();
  const rawUrl = process.env.DATABASE_URL?.trim() || "";

  if (strictProd && isPlaceholderDatabaseUrl(rawUrl)) {
    const err = new DatabaseUnavailableError(
      "DB_MISSING_URL",
      "DATABASE_URL is missing or invalid. Production requires a configured PostgreSQL database."
    );
    recordSanitizedDbError(err.code, err.publicMessage);
    throw err;
  }

  const initialSql = getPostgresClient();
  if (initialSql) {
    try {
      const slotOutcome = await withPgConcurrencySlot(async () => {
        const activeSql = getPostgresClient();
        if (!activeSql) {
          return { skippedToLocal: true as const, value: undefined as T | undefined };
        }
        const value = await withHardDbTimeout(
          (async () => {
            await ensurePostgresBaselineSeed(activeSql);
            return pgOp(activeSql);
          })(),
          strictProd ? 12_000 : 6_000
        );
        return { skippedToLocal: false as const, value };
      });
      if (slotOutcome.skippedToLocal) {
        if (strictProd) {
          const err = new DatabaseUnavailableError(
            "DB_CONNECTION_FAILED",
            "PostgreSQL client could not be initialized in production."
          );
          recordSanitizedDbError(err.code, err.publicMessage);
          throw err;
        }
        return await localOp();
      }
      if (slotOutcome.value !== undefined) {
        return slotOutcome.value;
      }
      if (strictProd) {
        const emptyErr = new DatabaseUnavailableError(
          "DB_SCHEMA_MISSING",
          "Required configuration record was not found in PostgreSQL."
        );
        recordSanitizedDbError(emptyErr.code, emptyErr.publicMessage);
        throw emptyErr;
      }
    } catch (err) {
      const classified = classifyDatabaseError(err);
      recordSanitizedDbError(classified.code, classified.publicMessage);
      logRawDbFailure(classified.code, err);

      // Production NEVER silently falls back to local JSON or /tmp storage,
      // but recycles broken socket pools so warm Lambdas recover immediately.
      if (strictProd) {
        if (classified.code === "DB_CONNECTION_FAILED") {
          resetCachedSqlClient();
        }
        if (err instanceof DatabaseUnavailableError) throw err;
        if (isConnectivityOrSchemaError(err)) throw classified;
        throw err;
      }

      if (isConnectivityOrSchemaError(err)) {
        tripDevCircuitBreaker(err);
      } else {
        throw err;
      }
    }
  } else if (strictProd) {
    const err = new DatabaseUnavailableError(
      "DB_CONNECTION_FAILED",
      "PostgreSQL client could not be initialized in production."
    );
    recordSanitizedDbError(err.code, err.publicMessage);
    throw err;
  }

  return await localOp();
}

export async function ensurePostgresBootstrapAdmin(
  sql: ReturnType<typeof postgres>
): Promise<void> {
  if (postgresBootstrapChecked) return;
  const countRows = await sql<{ cnt: number }[]>`
    SELECT count(*)::int AS cnt FROM users
  `;
  if ((countRows[0]?.cnt ?? 0) === 0) {
    const seedAdmin = buildBootstrapSuperAdmin();
    if (seedAdmin) {
      await sql`
        INSERT INTO users (
          id, email, name, role, password_hash, is_active,
          must_change_password, session_version, password_changed_at,
          created_at, updated_at, last_login_at
        )
        VALUES (
          ${seedAdmin.id},
          ${seedAdmin.email},
          ${seedAdmin.name},
          ${seedAdmin.role},
          ${seedAdmin.passwordHash},
          ${seedAdmin.isActive},
          ${Boolean(seedAdmin.mustChangePassword)},
          ${seedAdmin.sessionVersion ?? 1},
          ${seedAdmin.passwordChangedAt ?? null},
          ${seedAdmin.createdAt},
          ${seedAdmin.updatedAt},
          ${seedAdmin.lastLoginAt ?? null}
        )
        ON CONFLICT (email) DO NOTHING
      `;
    }
  }
  postgresBootstrapChecked = true;
}

export function getActiveDatabaseMode(): DatabaseDriverMode {
  if (isNextBuildPhase()) return "local_file_fallback";
  const rawUrl = process.env.DATABASE_URL?.trim() || "";
  if (isPlaceholderDatabaseUrl(rawUrl)) {
    return isProductionEnvironment()
      ? "unconfigured_production"
      : "local_file_fallback";
  }
  const url = normalizeDatabaseUrlForRuntime(rawUrl);
  if (
    !isProductionEnvironment() &&
    Date.now() < postgresFallbackUntil &&
    currentPgScope().url === url
  ) {
    return "local_file_fallback";
  }
  return "supabase_postgres";
}


export async function loadPostgresKvBundle(
  sql: ReturnType<typeof postgres>
): Promise<CachedPostgresKvBundle> {
  if (cachedPgKvBundle && Date.now() < cachedPgKvBundle.expiresAt) {
    return cachedPgKvBundle;
  }
  return dedupeInFlight("pg_kv_bundle", async () => {
    if (cachedPgKvBundle && Date.now() < cachedPgKvBundle.expiresAt) {
      return cachedPgKvBundle;
    }
    const rows = await sql<{ key: string; payload: unknown }[]>`
      SELECT key, payload
      FROM kv_configs
      WHERE key IN ('site_settings', 'site_settings_draft', 'theme_config', 'card_motion', 'card_motion_draft', 'brand_assets', 'brand_assets_draft', 'service_pillars')
    `;
    const byKey = new Map(rows.map((r) => [r.key, r.payload]));
    const rawSettings = byKey.get("site_settings") as SiteSettings | undefined;
    const normalizedSettings = rawSettings
      ? normalizeLegacySiteSettings(rawSettings)
      : undefined;
    const rawSettingsDraft = byKey.get("site_settings_draft") as
      | SiteSettings
      | undefined;
    const normalizedSettingsDraft = rawSettingsDraft
      ? normalizeLegacySiteSettings(rawSettingsDraft)
      : normalizedSettings;
    const rawTheme = byKey.get("theme_config") as
      | ThemeConfiguration
      | undefined;
    const normalizedThemeResult = rawTheme
      ? normalizeStoredThemeConfig(rawTheme)
      : undefined;
    const bundle: CachedPostgresKvBundle = {
      siteSettings: normalizedSettings,
      siteSettingsDraft: normalizedSettingsDraft,
      themeConfig: normalizedThemeResult?.config,
      themeConfigUpgraded: normalizedThemeResult?.upgraded ?? false,
      cardMotion: byKey.has("card_motion")
        ? normalizeCardMotion(byKey.get("card_motion"))
        : undefined,
      cardMotionDraft: byKey.has("card_motion_draft")
        ? normalizeCardMotion(byKey.get("card_motion_draft"))
        : undefined,
      brandAssets: byKey.get("brand_assets") as BrandAssetConfig | undefined,
      brandAssetsDraft: byKey.get("brand_assets_draft") as
        | BrandAssetConfig
        | undefined,
      servicePillars: byKey.get("service_pillars") as
        | ServiceCategoryPillar[]
        | undefined,
      expiresAt: Date.now() + 4_000,
    };
    cachedPgKvBundle = bundle;
    return bundle;
  });
}

/**
 * Fetches all published public-website collections, pages, and active redirects in
 * ONE zero-parameter Simple Query (`simple: true`), eliminating multi-query RSC waterfalls
 * and Supavisor Transaction Pooler (:6543) extended-protocol pipelining deadlocks on
 * HomePage (/), ServiceDetailPage, CaseStudyDetailPage, and BlogPostDetailPage.
 * Cached for 3 seconds and invalidated immediately on any CMS/Page/Redirect mutation.
 */
export interface PostgresAdminContentBundle {
  services: ServiceItem[];
  caseStudies: CaseStudyItem[];
  blogPosts: BlogPost[];
  faqs: FaqItem[];
  testimonials: TestimonialItem[];
  teamMembers: TeamMember[];
}

/**
 * Phase 34: Admin screens (dashboard, theme editor, diagnostics) list every content type
 * at once — six separate queries, i.e. two or three sequential waves of network round
 * trips under the 3-slot concurrency limit. This loads all six (drafts included, same
 * ordering as the individual list queries) in ONE zero-parameter query. Never cached
 * across requests: Admin always sees fresh data; concurrent callers within one request
 * share a single in-flight load.
 */
export async function loadPostgresAdminContentBundle(
  sql: ReturnType<typeof postgres>
): Promise<PostgresAdminContentBundle> {
  return dedupeInFlight("pg_admin_content_bundle", async () => {
    const rows = await sql<
      {
        services: ServiceItem[] | null;
        case_studies: CaseStudyItem[] | null;
        blog_posts: BlogPost[] | null;
        faqs: FaqItem[] | null;
        testimonials: TestimonialItem[] | null;
        team_members: TeamMember[] | null;
      }[]
    >`
      SELECT
        (SELECT COALESCE(jsonb_agg(payload ORDER BY sort_order ASC), '[]'::jsonb) FROM services) AS services,
        (SELECT COALESCE(jsonb_agg(payload ORDER BY updated_at DESC), '[]'::jsonb) FROM case_studies) AS case_studies,
        (SELECT COALESCE(jsonb_agg(payload ORDER BY updated_at DESC), '[]'::jsonb) FROM blog_posts) AS blog_posts,
        (SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'category', category, 'order', sort_order, 'isPublished', is_published, 'question', question, 'answer', answer) ORDER BY sort_order ASC), '[]'::jsonb) FROM faqs) AS faqs,
        (SELECT COALESCE(jsonb_agg(payload ORDER BY created_at DESC), '[]'::jsonb) FROM testimonials) AS testimonials,
        (SELECT COALESCE(jsonb_agg(payload ORDER BY sort_order ASC), '[]'::jsonb) FROM team_members) AS team_members
    `;
    const r = rows[0];
    return {
      services: Array.isArray(r?.services) ? r.services : [],
      caseStudies: Array.isArray(r?.case_studies) ? r.case_studies : [],
      blogPosts: Array.isArray(r?.blog_posts) ? r.blog_posts : [],
      faqs: Array.isArray(r?.faqs) ? r.faqs : [],
      testimonials: Array.isArray(r?.testimonials) ? r.testimonials : [],
      teamMembers: Array.isArray(r?.team_members) ? r.team_members : [],
    };
  });
}

/**
 * Phase 34: with `prepare: false` (required by the Supabase transaction pooler) postgres.js
 * sends every query that has parameters as Describe → wait → Bind/Execute: TWO network
 * round trips. For a few hot lookups whose value is strictly validated (ids we generate
 * ourselves, read from a signed session) we inline the value as a quoted literal so the
 * query is a single round trip. Returns null when the value is not safe to inline — the
 * caller must then use the normal parameterised query.
 */
const INLINE_SAFE_ID_PATTERN = /^[A-Za-z0-9_-]{1,96}$/;
export function inlineSafeIdLiteral(value: unknown): string | null {
  return typeof value === "string" && INLINE_SAFE_ID_PATTERN.test(value) ? `'${value}'` : null;
}

export async function loadPostgresPublicCatalogBundle(
  sql: ReturnType<typeof postgres>
): Promise<CachedPostgresPublicCatalog> {
  if (cachedPgPublicCatalog && Date.now() < cachedPgPublicCatalog.expiresAt) {
    return cachedPgPublicCatalog;
  }
  return dedupeInFlight("pg_public_catalog", async () => {
    if (cachedPgPublicCatalog && Date.now() < cachedPgPublicCatalog.expiresAt) {
      return cachedPgPublicCatalog;
    }
    const rows = await sql<
      {
        services: ServiceItem[] | null;
        case_studies: CaseStudyItem[] | null;
        blog_posts: BlogPost[] | null;
        faqs: FaqItem[] | null;
        testimonials: TestimonialItem[] | null;
        team_members: TeamMember[] | null;
        pages: PageDocument[] | null;
        active_redirects: RedirectRule[] | null;
      }[]
    >`
      SELECT
        (SELECT COALESCE(jsonb_agg(payload ORDER BY sort_order ASC), '[]'::jsonb) FROM services WHERE status = 'published') AS services,
        (SELECT COALESCE(jsonb_agg(payload ORDER BY updated_at DESC), '[]'::jsonb) FROM case_studies WHERE status = 'published') AS case_studies,
        (SELECT COALESCE(jsonb_agg(payload ORDER BY published_at DESC NULLS LAST), '[]'::jsonb) FROM blog_posts WHERE status = 'published') AS blog_posts,
        (SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'category', category, 'order', sort_order, 'isPublished', is_published, 'question', question, 'answer', answer) ORDER BY sort_order ASC), '[]'::jsonb) FROM faqs WHERE is_published = TRUE) AS faqs,
        (SELECT COALESCE(jsonb_agg(payload ORDER BY created_at DESC), '[]'::jsonb) FROM testimonials WHERE is_published = TRUE AND is_authorized = TRUE AND is_verified = TRUE) AS testimonials,
        (SELECT COALESCE(jsonb_agg(payload ORDER BY sort_order ASC), '[]'::jsonb) FROM team_members WHERE is_published = TRUE) AS team_members,
        (SELECT COALESCE(jsonb_agg(payload ORDER BY slug ASC), '[]'::jsonb) FROM pages) AS pages,
        (SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'sourcePath', source_path, 'destinationPath', destination_path, 'permanent', permanent, 'isActive', is_active, 'createdAt', created_at) ORDER BY created_at DESC), '[]'::jsonb) FROM redirects WHERE is_active = TRUE) AS active_redirects
    `;
    const r = rows[0];
    const catalog: CachedPostgresPublicCatalog = {
      services: Array.isArray(r?.services) ? r.services : [],
      caseStudies: Array.isArray(r?.case_studies) ? r.case_studies : [],
      blogPosts: Array.isArray(r?.blog_posts) ? r.blog_posts : [],
      faqs: Array.isArray(r?.faqs) ? r.faqs : [],
      testimonials: Array.isArray(r?.testimonials) ? r.testimonials : [],
      teamMembers: Array.isArray(r?.team_members) ? r.team_members : [],
      pages: Array.isArray(r?.pages)
        ? r.pages.map(normalizeLegacyHomePage)
        : [],
      activeRedirects: Array.isArray(r?.active_redirects)
        ? r.active_redirects
        : [],
      expiresAt: Date.now() + 3_000,
    };
    cachedPgPublicCatalog = catalog;
    return catalog;
  });
}

