import { readMontolabEnv } from "@/lib/env-compat";
import { isIP } from "node:net";
import { db } from "@/lib/database";
import { isProductionEnvironment } from "@/lib/env";
import { trimMapToSize } from "@/lib/security/bounded-map";
import {
  ADMIN_LOGIN_FAILURE_WINDOW_MS,
  ADMIN_LOGIN_MAX_FAILURES,
  getAdminLoginLockoutDurationMs,
} from "@/lib/security/admin-login-lockout";

interface RateWindow {
  timestamps: number[];
}

interface AdminLoginLockout {
  failedAttempts: number;
  lockoutCount: number;
  lockedUntil: number | null;
  updatedAt: number;
}

const buckets = new Map<string, RateWindow>();

/**
 * Phase 46: hard cap for process-local rate-limit buckets (csp-report, telemetry and the
 * local-development fallback). Expired buckets are cleaned first; if a flood of unique
 * keys still exceeds the cap, the oldest buckets are dropped so memory stays bounded.
 */
export const MAX_IN_MEMORY_RATE_BUCKETS = 5000;
const localAdminLoginLockouts = new Map<string, AdminLoginLockout>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  unavailable?: boolean;
}

export interface AdminLoginLockoutResult {
  failedAttempts: number;
  lockoutCount: number;
  locked: boolean;
  retryAfterSeconds: number;
  unavailable?: boolean;
}

/** Delay before the single retry of a thrown distributed rate-limit storage error. */
export const RATE_LIMIT_RETRY_DELAY_MS = 150;

function isStrictProduction(): boolean {
  return isProductionEnvironment();
}

function localLoginLockoutStatus(
  state: AdminLoginLockout | undefined,
  nowMs = Date.now()
): AdminLoginLockoutResult {
  if (!state) {
    return { failedAttempts: 0, lockoutCount: 0, locked: false, retryAfterSeconds: 0 };
  }
  const locked = state.lockedUntil !== null && state.lockedUntil > nowMs;
  return {
    failedAttempts: state.failedAttempts,
    lockoutCount: state.lockoutCount,
    locked,
    retryAfterSeconds:
      state.lockedUntil !== null && state.lockedUntil > nowMs
        ? Math.max(1, Math.ceil((state.lockedUntil - nowMs) / 1000))
        : 0,
  };
}

export async function getAdminLoginLockout(
  deviceKey: string
): Promise<AdminLoginLockoutResult> {
  try {
    const distributed = await db.getAdminLoginLockoutState(deviceKey);
    if (distributed) return distributed;
  } catch {
    // Fall through to the same fail-closed behavior used for unavailable rate-limit storage.
  }

  if (isStrictProduction()) {
    return {
      failedAttempts: 0,
      lockoutCount: 0,
      locked: true,
      retryAfterSeconds: 60,
      unavailable: true,
    };
  }
  return localLoginLockoutStatus(localAdminLoginLockouts.get(deviceKey));
}

export async function recordAdminLoginFailure(
  deviceKey: string
): Promise<AdminLoginLockoutResult> {
  try {
    const distributed = await db.recordAdminLoginFailure(deviceKey);
    if (distributed) return distributed;
  } catch {
    // Fall through to the same fail-closed behavior used for unavailable rate-limit storage.
  }

  if (isStrictProduction()) {
    return {
      failedAttempts: 0,
      lockoutCount: 0,
      locked: true,
      retryAfterSeconds: 60,
      unavailable: true,
    };
  }

  const now = Date.now();
  const state = localAdminLoginLockouts.get(deviceKey) ?? {
    failedAttempts: 0,
    lockoutCount: 0,
    lockedUntil: null,
    updatedAt: now,
  };
  if (state.lockedUntil !== null && state.lockedUntil > now) {
    return localLoginLockoutStatus(state, now);
  }
  if (now - state.updatedAt >= ADMIN_LOGIN_FAILURE_WINDOW_MS) {
    state.failedAttempts = 0;
  }

  state.failedAttempts += 1;
  state.updatedAt = now;
  if (state.failedAttempts >= ADMIN_LOGIN_MAX_FAILURES) {
    state.failedAttempts = 0;
    state.lockoutCount += 1;
    state.lockedUntil = now + getAdminLoginLockoutDurationMs(state.lockoutCount - 1);
  } else {
    state.lockedUntil = null;
  }
  localAdminLoginLockouts.set(deviceKey, state);

  if (localAdminLoginLockouts.size > 5000) {
    for (const [key, value] of localAdminLoginLockouts) {
      if (
        now - value.updatedAt >= 90 * 24 * 60 * 60 * 1000 &&
        (value.lockedUntil === null || value.lockedUntil <= now)
      ) {
        localAdminLoginLockouts.delete(key);
      }
    }
  }

  return localLoginLockoutStatus(state, now);
}

export async function clearAdminLoginFailures(
  deviceKey: string
): Promise<{ ok: boolean; unavailable?: boolean }> {
  try {
    const cleared = await db.clearAdminLoginFailures(deviceKey);
    if (cleared !== null) return { ok: true };
  } catch {
    // Fall through to the same fail-closed behavior used for unavailable rate-limit storage.
  }

  if (isStrictProduction()) return { ok: false, unavailable: true };
  const state = localAdminLoginLockouts.get(deviceKey);
  if (state) {
    state.failedAttempts = 0;
    state.lockedUntil = null;
    state.updatedAt = Date.now();
  }
  return { ok: true };
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  nowMs = Date.now()
): RateLimitResult {
  const cutoff = nowMs - windowMs;
  const current = buckets.get(key) ?? { timestamps: [] };
  current.timestamps = current.timestamps.filter((ts) => ts > cutoff);

  if (current.timestamps.length >= maxRequests) {
    const oldest = current.timestamps[0] ?? nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - nowMs) / 1000)
    );
    buckets.set(key, current);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  current.timestamps.push(nowMs);
  buckets.set(key, current);

  // Periodic cleanup to prevent unbounded memory growth
  if (buckets.size > MAX_IN_MEMORY_RATE_BUCKETS) {
    for (const [k, v] of buckets.entries()) {
      if (v.timestamps.every((ts) => ts <= cutoff)) {
        buckets.delete(k);
      }
    }
    // Phase 46: still above the cap -> drop the oldest buckets (never the current one).
    if (buckets.size > MAX_IN_MEMORY_RATE_BUCKETS) {
      buckets.delete(key);
      trimMapToSize(buckets, MAX_IN_MEMORY_RATE_BUCKETS - 1);
      buckets.set(key, current);
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - current.timestamps.length),
    retryAfterSeconds: 0,
  };
}

/**
 * Distributed Free-Tier rate limiter:
 * - Uses Supabase PostgreSQL `rate_limits` table atomically across Vercel Serverless cold starts when available.
 * - Falls back to in-memory sliding windows only in local development and tests; fails closed in production.
 */
/** Test/diagnostic helper: current number of process-local rate-limit buckets. */
export function inMemoryRateBucketCount(): number {
  return buckets.size;
}

export async function checkDistributedRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<RateLimitResult> {
  const safeKey = key.slice(0, 180);
  // Phase 27: one short retry for a *thrown* storage error (network blip, pool hiccup)
  // so a single transient failure does not block a real visitor for 60 seconds.
  // A `null` result means "no distributed storage configured" and is not retried.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const distributed = await db.checkDistributedRateLimitBucket(
        safeKey,
        maxRequests,
        windowMs
      );
      if (distributed) return distributed;
      break;
    } catch {
      // Treat unexpected storage errors exactly like an unavailable bucket after the retry.
      if (attempt === 0 && isStrictProduction()) {
        await new Promise((resolve) => setTimeout(resolve, RATE_LIMIT_RETRY_DELAY_MS));
        continue;
      }
      break;
    }
  }
  // Fail closed in strict production. Local dev override (`MONTOLAB_ALLOW_LOCAL_DEV_DB=true`)
  // falls back to in-memory sliding windows on non-serverless developer machines.
  if (isStrictProduction()) {
    return { allowed: false, remaining: 0, retryAfterSeconds: 60, unavailable: true };
  }
  return checkRateLimit(safeKey, maxRequests, windowMs);
}

export function sanitizeIpCandidate(raw: string | null | undefined): string {
  if (!raw || raw.length > 64) return "unknown";
  const cleaned = raw.trim();
  const version = isIP(cleaned);
  if (version === 4) return cleaned;
  if (version !== 6) return "unknown";
  try {
    // Canonicalize IPv6 so alternate spellings do not get different buckets.
    const normalized = new URL(`http://[${cleaned}]/`).hostname.slice(1, -1).toLowerCase();
    const mapped = /^::ffff:([a-f0-9]{1,4}):([a-f0-9]{1,4})$/.exec(normalized);
    if (mapped) {
      const hi = parseInt(mapped[1]!, 16), lo = parseInt(mapped[2]!, 16);
      return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
    }
    return normalized;
  } catch {
    return "unknown";
  }
}

/**
 * Request.headers does not expose a verified socket peer. Trust a single header
 * ONLY after an operator has secured the entire proxy chain and origin access.
 * No automatic Vercel/Cloudflare detection, and never parse an XFF list here.
 */
export function extractClientIp(headers: Headers): string {
  const configured = readMontolabEnv("TRUSTED_CLIENT_IP_HEADER")?.trim().toLowerCase();
  // x-nf-client-connection-ip: set by the Netlify CDN from the TCP connection (not client-controllable).
  if (configured !== "x-real-ip" && configured !== "cf-connecting-ip" && configured !== "x-nf-client-connection-ip") return "unknown";
  return sanitizeIpCandidate(headers.get(configured));
}
