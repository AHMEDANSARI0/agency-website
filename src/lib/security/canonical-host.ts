/**
 * Resolve only the exact www counterpart of an explicitly configured HTTPS
 * origin. TLS enforcement and static/API paths remain hosting responsibilities.
 */
export function canonicalHostDestination(
  requestUrl: URL,
  configuredSiteUrl: string | undefined,
  enabled: boolean,
  deploymentEnvironment: string | undefined,
  requestHost?: string | null
): URL | null {
  if (!enabled || (deploymentEnvironment && deploymentEnvironment !== "production")) return null;
  const raw = configuredSiteUrl?.trim();
  if (!raw) return null;
  try {
    const canonical = new URL(raw);
    if (
      canonical.protocol !== "https:" || canonical.username || canonical.password ||
      canonical.port || canonical.pathname !== "/" || canonical.search || canonical.hash
    ) return null;
    const host = canonical.hostname.toLowerCase();
    const labels = host.split(".");
    if (
      labels.length < 2 || host.length > 253 ||
      labels.some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) ||
      /^\d+(?:\.\d+){3}$/.test(host) || host.endsWith(".localhost") ||
      host === "vercel.app" || host.endsWith(".vercel.app")
    ) return null;
    const alternate = host.startsWith("www.") ? host.slice(4) : `www.${host}`;
    const actualHost = (requestHost ?? requestUrl.host).trim().toLowerCase();
    if (alternate === host || ![alternate, `${alternate}:80`, `${alternate}:443`].includes(actualHost)) return null;
    const destination = new URL(canonical.origin);
    destination.pathname = requestUrl.pathname;
    destination.search = requestUrl.search;
    return destination;
  } catch {
    return null;
  }
}

/** Hosting platforms whose default hostnames duplicate the site. */
const PLATFORM_HOST_SUFFIXES = [".netlify.app", ".vercel.app", ".pages.dev", ".workers.dev"];

function isPlatformHost(host: string): boolean {
  return PLATFORM_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix) && host.length > suffix.length);
}

export type PlatformHostAction =
  | { kind: "redirect"; destination: URL }
  | { kind: "noindex" }
  | null;

/**
 * Phase 40 (A10) — hosting-platform hostnames such as `montolab.netlify.app`
 * serve a full duplicate of the site. With a custom canonical origin:
 * - the site's own primary Netlify subdomain (`<site>.netlify.app`, no `--`)
 *   gets ONE 301 to the canonical URL (path + query kept), unless
 *   `redirectEnabled` is false;
 * - every other platform host (deploy previews / branch deploys contain `--`,
 *   vercel.app, pages.dev, workers.dev) stays reachable for testing but is
 *   marked `X-Robots-Tag: noindex` so it never competes in search.
 * Custom domains are never touched here (the www/apex twin is handled by
 * `canonicalHostDestination`), localhost / IPs are ignored, and nothing
 * happens when the canonical origin itself is a platform host.
 */
export function platformHostAction(
  requestUrl: URL,
  canonicalSiteUrl: string | undefined,
  requestHost: string | null | undefined,
  redirectEnabled = true
): PlatformHostAction {
  const raw = canonicalSiteUrl?.trim();
  if (!raw) return null;
  let canonical: URL;
  try {
    canonical = new URL(raw);
  } catch {
    return null;
  }
  if (canonical.protocol !== "https:" || canonical.port || canonical.username || canonical.password) return null;
  const canonicalHost = canonical.hostname.toLowerCase();
  if (isPlatformHost(canonicalHost)) return null;
  const host = (requestHost ?? requestUrl.host).trim().toLowerCase().replace(/:(80|443)$/, "");
  if (!host || host === canonicalHost || host.includes(":") || !isPlatformHost(host)) return null;
  const label = host.split(".")[0] ?? "";
  if (redirectEnabled && host.endsWith(".netlify.app") && host.split(".").length === 3 && !label.includes("--")) {
    const destination = new URL(canonical.origin);
    destination.pathname = requestUrl.pathname;
    destination.search = requestUrl.search;
    return { kind: "redirect", destination };
  }
  return { kind: "noindex" };
}

/**
 * The canonical origin as the edge sees it: NEXT_PUBLIC_SITE_URL, but when
 * Netlify's `URL` (primary domain) is its exact www/apex twin, Netlify's
 * primary wins — so the edge can never redirect against Netlify's own
 * domain redirect (no loop).
 */
export function edgeCanonicalSiteUrl(configured: string | undefined, netlifyPrimaryUrl: string | undefined): string | undefined {
  const raw = configured?.trim();
  if (!raw) return undefined;
  try {
    const site = new URL(raw);
    const primary = netlifyPrimaryUrl?.trim() ? new URL(netlifyPrimaryUrl.trim()) : null;
    if (primary && primary.protocol === "https:" && !primary.port) {
      const a = site.hostname.toLowerCase().replace(/^www\./, "");
      const b = primary.hostname.toLowerCase().replace(/^www\./, "");
      if (a === b && site.hostname.toLowerCase() !== primary.hostname.toLowerCase()) return primary.origin;
    }
    return site.origin;
  } catch {
    return undefined;
  }
}
