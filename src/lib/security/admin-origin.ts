import { readMontolabEnv } from "@/lib/env-compat";
import { isAllowedProductionWriteHost } from "@/lib/security/write-host";

function isLoopbackHost(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase();
  return (
    clean === "localhost" ||
    clean === "127.0.0.1" ||
    clean === "[::1]" ||
    clean === "::1"
  );
}

function isLocalLoopbackModeAllowed(): boolean {
  if (readMontolabEnv("STRICT_PRODUCTION") === "true") return false;
  if (process.env.NODE_ENV !== "production") return true;
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) return false;
  if (readMontolabEnv("ALLOW_LOCAL_DEV_DB") === "false") return false;
  if (readMontolabEnv("ALLOW_LOCAL_DEV_DB") === "true") return true;
  return !readMontolabEnv("ALLOWED_WRITE_HOSTS")?.trim();
}

/** Strict Origin gate for browser-facing admin writes. Never trusts X-Forwarded-Host. */
export function verifyAdminWriteOrigin(request: Request): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;

  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site") return false;

  const requestUrl = new URL(request.url);
  const rawHost = request.headers.get("host")?.trim() || requestUrl.host;
  if (!rawHost || /[\s,\\/@?#]/.test(rawHost)) return false;

  const originHeader = request.headers.get("origin")?.trim();
  if (!originHeader || originHeader.toLowerCase() === "null") {
    // Allow same-origin local loopback writes when privacy shields/Firefox/proxies omit Origin
    if (secFetchSite === "same-origin" && isLocalLoopbackModeAllowed()) {
      try {
        const parsedHost = new URL(`http://${rawHost}`);
        if (isLoopbackHost(parsedHost.hostname)) return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  try {
    const origin = new URL(originHeader);
    if (
      (origin.protocol !== "https:" && origin.protocol !== "http:") ||
      origin.username ||
      origin.password ||
      origin.pathname !== "/" ||
      origin.search ||
      origin.hash
    ) {
      return false;
    }

    const hostUrl = new URL(`${origin.protocol}//${rawHost}`);
    if (
      hostUrl.username ||
      hostUrl.password ||
      hostUrl.pathname !== "/" ||
      hostUrl.search ||
      hostUrl.hash
    ) {
      return false;
    }

    const bothLoopbackSamePort =
      isLocalLoopbackModeAllowed() &&
      origin.protocol === "http:" &&
      isLoopbackHost(origin.hostname) &&
      isLoopbackHost(hostUrl.hostname) &&
      (origin.port || "80") === (hostUrl.port || "80");

    if (origin.host !== hostUrl.host && !bothLoopbackSamePort) {
      return false;
    }

    if (process.env.NODE_ENV === "production") {
      const localDev =
        isLocalLoopbackModeAllowed() && isLoopbackHost(origin.hostname);
      if (origin.protocol !== "https:" && !localDev) return false;
      // Local HTTP override is for isolated development only, never a public deployment.
      if (
        !localDev &&
        !isAllowedProductionWriteHost(
          request.headers.get("host"),
          readMontolabEnv("ALLOWED_WRITE_HOSTS")
        )
      ) {
        return false;
      }
    } else if (
      !bothLoopbackSamePort &&
      requestUrl.host === hostUrl.host &&
      requestUrl.protocol !== origin.protocol
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
