import type postgres from "postgres";
import { readMontolabEnv } from "@/lib/env-compat";
import type { SiteErrorIncident } from "../seed-data";
import {
  readLocalSnapshot,
  withAtomicKeyLock,
  writeLocalSnapshot,
} from "../local-snapshot";
import {
  getPostgresClient,
  isPostgresFallbackActive,
  runWithDbFallback,
} from "../runtime";

export const securityTelemetryRepository = {
  async checkDistributedRateLimitBucket(
    key: string,
    maxRequests: number,
    windowMs: number
  ): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number } | null> {
    if (
      !process.env.DATABASE_URL?.trim() ||
      Boolean(readMontolabEnv("LOCAL_DB_PATH")) ||
      isPostgresFallbackActive()
    ) {
      return null;
    }
    try {
      const sql = getPostgresClient();
      if (!sql) return null;
      const now = new Date();
      const expiresAt = new Date(now.getTime() + windowMs);

      const rows = await sql<
        Array<{ count: number; expires_at: Date | string }>
      >`
        INSERT INTO rate_limits (bucket_key, count, window_start, expires_at)
        VALUES (${key}, 1, ${now.toISOString()}, ${expiresAt.toISOString()})
        ON CONFLICT (bucket_key) DO UPDATE
        SET
          count = CASE
            WHEN rate_limits.expires_at <= ${now.toISOString()} THEN 1
            ELSE rate_limits.count + 1
          END,
          window_start = CASE
            WHEN rate_limits.expires_at <= ${now.toISOString()} THEN ${now.toISOString()}::timestamptz
            ELSE rate_limits.window_start
          END,
          expires_at = CASE
            WHEN rate_limits.expires_at <= ${now.toISOString()} THEN ${expiresAt.toISOString()}::timestamptz
            ELSE rate_limits.expires_at
          END
        RETURNING count, expires_at
      `;

      const row = rows[0];
      if (!row) return null;
      const count = Number(row.count || 1);
      const expMs = new Date(row.expires_at).getTime();
      const retryAfterSeconds = Math.max(1, Math.ceil((expMs - now.getTime()) / 1000));

      // Opportunistic expired bucket cleanup (~2% of calls)
      if (Math.random() < 0.02) {
        sql`DELETE FROM rate_limits WHERE expires_at < NOW()`.catch(() => undefined);
      }

      if (count > maxRequests) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds,
        };
      }

      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - count),
        retryAfterSeconds: 0,
      };
    } catch {
      return null;
    }
  },

  async getAdminLoginLockoutState(
    deviceKey: string
  ): Promise<{
    failedAttempts: number;
    lockoutCount: number;
    locked: boolean;
    retryAfterSeconds: number;
  } | null> {
    if (
      !process.env.DATABASE_URL?.trim() ||
      Boolean(readMontolabEnv("LOCAL_DB_PATH")) ||
      isPostgresFallbackActive()
    ) {
      return null;
    }

    try {
      const sql = getPostgresClient();
      if (!sql) return null;
      const now = new Date();
      const rows = await sql<
        Array<{
          failed_attempts: number;
          lockout_count: number;
          locked_until: Date | string | null;
        }>
      >`
        SELECT failed_attempts, lockout_count, locked_until
        FROM public.admin_login_lockouts
        WHERE device_key = ${deviceKey}
      `;
      const row = rows[0];
      if (!row) {
        return { failedAttempts: 0, lockoutCount: 0, locked: false, retryAfterSeconds: 0 };
      }

      const lockedUntilMs = row.locked_until
        ? new Date(row.locked_until).getTime()
        : 0;
      const locked = lockedUntilMs > now.getTime();
      return {
        failedAttempts: Number(row.failed_attempts),
        lockoutCount: Number(row.lockout_count),
        locked,
        retryAfterSeconds: locked
          ? Math.max(1, Math.ceil((lockedUntilMs - now.getTime()) / 1000))
          : 0,
      };
    } catch {
      return null;
    }
  },

  async recordAdminLoginFailure(
    deviceKey: string
  ): Promise<{
    failedAttempts: number;
    lockoutCount: number;
    locked: boolean;
    retryAfterSeconds: number;
  } | null> {
    if (
      !process.env.DATABASE_URL?.trim() ||
      Boolean(readMontolabEnv("LOCAL_DB_PATH")) ||
      isPostgresFallbackActive()
    ) {
      return null;
    }

    try {
      const sql = getPostgresClient();
      if (!sql) return null;
      const now = new Date();
      const failureWindowStart = new Date(now.getTime() - 15 * 60 * 1000);
      const rows = await sql<
        Array<{
          failed_attempts: number;
          lockout_count: number;
          locked_until: Date | string | null;
        }>
      >`
        INSERT INTO public.admin_login_lockouts
          (device_key, failed_attempts, lockout_count, locked_until, updated_at)
        VALUES (${deviceKey}, 1, 0, NULL, ${now.toISOString()})
        ON CONFLICT (device_key) DO UPDATE
        SET
          failed_attempts = CASE
            WHEN admin_login_lockouts.locked_until > ${now.toISOString()}
              THEN admin_login_lockouts.failed_attempts
            WHEN admin_login_lockouts.updated_at <= ${failureWindowStart.toISOString()}
              THEN 1
            WHEN admin_login_lockouts.failed_attempts >= 4
              THEN 0
            ELSE admin_login_lockouts.failed_attempts + 1
          END,
          lockout_count = CASE
            WHEN admin_login_lockouts.locked_until > ${now.toISOString()}
              OR admin_login_lockouts.updated_at <= ${failureWindowStart.toISOString()}
              THEN admin_login_lockouts.lockout_count
            WHEN admin_login_lockouts.failed_attempts >= 4
              THEN admin_login_lockouts.lockout_count + 1
            ELSE admin_login_lockouts.lockout_count
          END,
          locked_until = CASE
            WHEN admin_login_lockouts.locked_until > ${now.toISOString()}
              THEN admin_login_lockouts.locked_until
            WHEN admin_login_lockouts.updated_at > ${failureWindowStart.toISOString()}
              AND admin_login_lockouts.failed_attempts >= 4
              THEN ${now.toISOString()}::timestamptz +
                make_interval(mins => LEAST(
                  15::double precision * power(
                    2::double precision,
                    admin_login_lockouts.lockout_count
                  ),
                  131400000000::double precision
                ))
            ELSE NULL
          END,
          updated_at = CASE
            WHEN admin_login_lockouts.locked_until > ${now.toISOString()}
              THEN admin_login_lockouts.updated_at
            ELSE ${now.toISOString()}
          END
        RETURNING failed_attempts, lockout_count, locked_until
      `;
      const row = rows[0];
      if (!row) return null;

      const lockedUntilMs = row.locked_until
        ? new Date(row.locked_until).getTime()
        : 0;
      const locked = lockedUntilMs > now.getTime();

      if (Math.random() < 0.02) {
        sql`
          DELETE FROM public.admin_login_lockouts
          WHERE updated_at < NOW() - INTERVAL '90 days'
            AND (locked_until IS NULL OR locked_until <= NOW())
        `.catch(() => undefined);
      }

      return {
        failedAttempts: Number(row.failed_attempts),
        lockoutCount: Number(row.lockout_count),
        locked,
        retryAfterSeconds: locked
          ? Math.max(1, Math.ceil((lockedUntilMs - now.getTime()) / 1000))
          : 0,
      };
    } catch {
      return null;
    }
  },

  async clearAdminLoginFailures(deviceKey: string): Promise<boolean | null> {
    if (
      !process.env.DATABASE_URL?.trim() ||
      Boolean(readMontolabEnv("LOCAL_DB_PATH")) ||
      isPostgresFallbackActive()
    ) {
      return null;
    }

    try {
      const sql = getPostgresClient();
      if (!sql) return null;
      await sql`
        UPDATE public.admin_login_lockouts
        SET failed_attempts = 0, locked_until = NULL, updated_at = NOW()
        WHERE device_key = ${deviceKey}
      `;
      return true;
    } catch {
      return null;
    }
  },

  async listSiteErrorIncidents(): Promise<SiteErrorIncident[]> {
    return runWithDbFallback(
      async (sql) => {
        const rows = await sql<{ payload: unknown }[]>`
          SELECT payload FROM kv_configs WHERE key = 'site_diagnostics_log' LIMIT 1
        `;
        const list = rows[0]?.payload;
        return Array.isArray(list) ? (list as SiteErrorIncident[]) : [];
      },
      () => readLocalSnapshot().siteErrorIncidents ?? []
    );
  },

  async recordSiteErrorIncident(input: {
    severity?: "critical" | "warning";
    source: SiteErrorIncident["source"];
    route: string;
    message: string;
    digest?: string;
  }): Promise<SiteErrorIncident> {
    const cleanRoute = (input.route || "/").trim().slice(0, 180) || "/";
    const cleanMsg =
      (input.message || "Unexpected runtime error")
        .replace(/[\r\n\t]+/g, " ")
        .trim()
        .slice(0, 320) || "Unexpected runtime error";
    const nowIso = new Date().toISOString();

    return withAtomicKeyLock("site_diagnostics_log", () =>
      runWithDbFallback(
        async (sql) => {
          const rows = await sql<{ payload: unknown }[]>`
            SELECT payload FROM kv_configs WHERE key = 'site_diagnostics_log' LIMIT 1
          `;
          const existing: SiteErrorIncident[] = Array.isArray(rows[0]?.payload)
            ? [...(rows[0].payload as SiteErrorIncident[])]
            : [];
          const matchIdx = existing.findIndex(
            (e) =>
              !e.resolved &&
              e.route === cleanRoute &&
              e.message === cleanMsg &&
              e.source === input.source
          );
          let recorded: SiteErrorIncident;
          if (matchIdx >= 0) {
            recorded = {
              ...existing[matchIdx],
              occurrences: (existing[matchIdx].occurrences || 1) + 1,
              lastSeenAt: nowIso,
            };
            existing.splice(matchIdx, 1);
            existing.unshift(recorded);
          } else {
            recorded = {
              id: `inc_${crypto.randomUUID().slice(0, 10)}`,
              severity: input.severity ?? "critical",
              source: input.source,
              route: cleanRoute,
              message: cleanMsg,
              digest: input.digest?.slice(0, 64),
              occurrences: 1,
              firstSeenAt: nowIso,
              lastSeenAt: nowIso,
              resolved: false,
            };
            existing.unshift(recorded);
          }
          const trimmed = existing.slice(0, 50);
          await sql`
            INSERT INTO kv_configs (key, payload, updated_at)
            VALUES ('site_diagnostics_log', ${sql.json(trimmed as unknown as postgres.JSONValue)}, NOW())
            ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
          `;
          return recorded;
        },
        () => {
          const snap = readLocalSnapshot();
          const existing = [...(snap.siteErrorIncidents ?? [])];
          const matchIdx = existing.findIndex(
            (e) =>
              !e.resolved &&
              e.route === cleanRoute &&
              e.message === cleanMsg &&
              e.source === input.source
          );
          let recorded: SiteErrorIncident;
          if (matchIdx >= 0) {
            recorded = {
              ...existing[matchIdx],
              occurrences: (existing[matchIdx].occurrences || 1) + 1,
              lastSeenAt: nowIso,
            };
            existing.splice(matchIdx, 1);
            existing.unshift(recorded);
          } else {
            recorded = {
              id: `inc_${crypto.randomUUID().slice(0, 10)}`,
              severity: input.severity ?? "critical",
              source: input.source,
              route: cleanRoute,
              message: cleanMsg,
              digest: input.digest?.slice(0, 64),
              occurrences: 1,
              firstSeenAt: nowIso,
              lastSeenAt: nowIso,
              resolved: false,
            };
            existing.unshift(recorded);
          }
          snap.siteErrorIncidents = existing.slice(0, 50);
          writeLocalSnapshot(snap);
          return recorded;
        }
      )
    );
  },

  async resolveSiteErrorIncidents(options?: {
    incidentId?: string;
    clearAll?: boolean;
  }): Promise<SiteErrorIncident[]> {
    return withAtomicKeyLock("site_diagnostics_log", () =>
      runWithDbFallback(
        async (sql) => {
          if (options?.clearAll) {
            await sql`
              INSERT INTO kv_configs (key, payload, updated_at)
              VALUES ('site_diagnostics_log', ${sql.json([] as unknown as postgres.JSONValue)}, NOW())
              ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
            `;
            return [];
          }
          const rows = await sql<{ payload: unknown }[]>`
            SELECT payload FROM kv_configs WHERE key = 'site_diagnostics_log' LIMIT 1
          `;
          const existing: SiteErrorIncident[] = Array.isArray(rows[0]?.payload)
            ? (rows[0].payload as SiteErrorIncident[])
            : [];
          const next = existing.map((item) =>
            !options?.incidentId || item.id === options.incidentId
              ? { ...item, resolved: true }
              : item
          );
          await sql`
            INSERT INTO kv_configs (key, payload, updated_at)
            VALUES ('site_diagnostics_log', ${sql.json(next as unknown as postgres.JSONValue)}, NOW())
            ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
          `;
          return next;
        },
        () => {
          const snap = readLocalSnapshot();
          const existing = snap.siteErrorIncidents ?? [];
          const next = options?.clearAll
            ? []
            : existing.map((item) =>
                !options?.incidentId || item.id === options.incidentId
                  ? { ...item, resolved: true }
                  : item
              );
          snap.siteErrorIncidents = next;
          writeLocalSnapshot(snap);
          return next;
        }
      )
    );
  },
};
