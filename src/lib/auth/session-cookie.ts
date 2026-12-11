// Edge-compatible: do not import Node-only cryptography or database code here.
import { readMontolabEnv } from "@/lib/env-compat";

const isLocalHttpDevOverride =
  readMontolabEnv("ALLOW_LOCAL_DEV_DB") === "true" &&
  readMontolabEnv("STRICT_PRODUCTION") !== "true" &&
  !process.env.VERCEL &&
  !process.env.AWS_LAMBDA_FUNCTION_NAME;

const secureSession =
  readMontolabEnv("STRICT_PRODUCTION") === "true" ||
  (process.env.NODE_ENV === "production" && !isLocalHttpDevOverride);

export const PROD_SESSION_COOKIE_NAME = "__Host-montolab_session";
export const DEV_SESSION_COOKIE_NAME = "montolab_session";

export const SESSION_COOKIE_NAME = secureSession
  ? PROD_SESSION_COOKIE_NAME
  : DEV_SESSION_COOKIE_NAME;

export function getSessionCookieOptions(maxAgeSeconds = 24 * 60 * 60) {
  return {
    httpOnly: true,
    secure: secureSession,
    // Phase 31.1: Strict — the Admin session cookie is never sent on cross-site requests or
    // links (CSRF hardening). All Admin flows (login, setup, logout, password) are same-site.
    sameSite: "strict" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}
