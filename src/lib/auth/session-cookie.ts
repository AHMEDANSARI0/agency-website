// Edge-compatible: do not import Node-only cryptography or database code here.
// Production uses the host-only Secure `__Host-` prefix unless local HTTP dev DB mode is explicitly enabled on a non-serverless machine.
const isLocalHttpDevOverride =
  process.env.OMNIFLOW_ALLOW_LOCAL_DEV_DB === "true" &&
  process.env.OMNIFLOW_STRICT_PRODUCTION !== "true" &&
  !process.env.VERCEL &&
  !process.env.AWS_LAMBDA_FUNCTION_NAME;

const secureSession =
  process.env.OMNIFLOW_STRICT_PRODUCTION === "true" ||
  (process.env.NODE_ENV === "production" && !isLocalHttpDevOverride);

export const SESSION_COOKIE_NAME = secureSession
  ? "__Host-omniflow_session"
  : "omniflow_session";

export function getSessionCookieOptions(maxAgeSeconds = 24 * 60 * 60) {
  return {
    httpOnly: true,
    secure: secureSession,
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}
