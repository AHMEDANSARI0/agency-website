/**
 * Cloudflare Turnstile bot check for the public forms (/api/leads, /api/subscribe).
 *
 * Env-gated: only active when BOTH `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and
 * `TURNSTILE_SECRET_KEY` are set. Without them the forms keep working with the
 * honeypot + rate limit exactly as before. When active, it fails closed:
 * a missing/invalid token or an unreachable siteverify endpoint rejects the request.
 */
export const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
export const TURNSTILE_TIMEOUT_MS = 5000;
const MAX_TOKEN_LENGTH = 2048;

type EnvLike = Record<string, string | undefined>;

export function isTurnstileEnabled(env: EnvLike = process.env): boolean {
  return Boolean(env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() && env.TURNSTILE_SECRET_KEY?.trim());
}

/** Reads the token from `turnstileToken` (our forms) or Cloudflare's default field name. */
export function readTurnstileToken(body: unknown): string {
  if (!body || typeof body !== "object") return "";
  const record = body as Record<string, unknown>;
  const raw = record.turnstileToken ?? record["cf-turnstile-response"];
  return typeof raw === "string" ? raw.trim().slice(0, MAX_TOKEN_LENGTH + 1) : "";
}

/** Removes the token fields so strict body schemas never see them. */
export function stripTurnstileFields<T>(body: T): T {
  if (!body || typeof body !== "object" || Array.isArray(body)) return body;
  const copy = { ...(body as Record<string, unknown>) };
  delete copy.turnstileToken;
  delete copy["cf-turnstile-response"];
  return copy as T;
}

export type TurnstileResult =
  | { ok: true; skipped: boolean }
  | { ok: false; status: 400 | 503; code: "TURNSTILE_MISSING" | "TURNSTILE_INVALID" | "TURNSTILE_UNAVAILABLE"; error: string };

interface VerifyOptions {
  remoteIp?: string;
  env?: EnvLike;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export async function verifyTurnstileToken(token: string, options: VerifyOptions = {}): Promise<TurnstileResult> {
  const env = options.env ?? process.env;
  if (!isTurnstileEnabled(env)) return { ok: true, skipped: true };

  if (!token || token.length > MAX_TOKEN_LENGTH) {
    return {
      ok: false,
      status: 400,
      code: "TURNSTILE_MISSING",
      error: "Please complete the security check and try again.",
    };
  }

  const form = new URLSearchParams();
  form.set("secret", (env.TURNSTILE_SECRET_KEY || "").trim());
  form.set("response", token);
  if (options.remoteIp && options.remoteIp !== "unknown") form.set("remoteip", options.remoteIp);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? TURNSTILE_TIMEOUT_MS);
  try {
    const res = await (options.fetchImpl ?? fetch)(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`siteverify HTTP ${res.status}`);
    const data = (await res.json()) as { success?: unknown };
    if (data && data.success === true) return { ok: true, skipped: false };
    return {
      ok: false,
      status: 400,
      code: "TURNSTILE_INVALID",
      error: "The security check failed or expired. Please try again.",
    };
  } catch {
    return {
      ok: false,
      status: 503,
      code: "TURNSTILE_UNAVAILABLE",
      error: "We could not verify the security check right now. Please try again in a moment.",
    };
  } finally {
    clearTimeout(timer);
  }
}
