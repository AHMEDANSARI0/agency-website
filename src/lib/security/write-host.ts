/** Exact authority matching for production browser writes; never trusts X-Forwarded-Host. */
function normalizeAuthority(input: string): string | null {
  const value = input.trim().toLowerCase();
  if (!value || value.length > 253 || !/^(?:\[[a-f0-9:.]+\]|[a-z0-9.-]+)(?::[0-9]{1,5})?$/.test(value)) return null;
  try {
    const parsed = new URL(`https://${value}`);
    if (parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash) return null;
    const hostname = parsed.hostname;
    if (!hostname.startsWith("[")) {
      const labels = hostname.split(".");
      if (labels.some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return null;
    }
    return parsed.host;
  } catch {
    return null;
  }
}

/**
 * Configured entries may be written as bare hosts ("montolab.com") or, as many
 * hosting guides suggest, as origins ("https://montolab.com" / "https://montolab.com/").
 * Only an http(s) scheme and one trailing slash are stripped; paths, wildcards,
 * credentials, queries and other schemes still make the whole list invalid.
 */
export function normalizeConfiguredWriteHost(input: string): string | null {
  const stripped = input.trim().replace(/^https?:\/\//i, "").replace(/\/$/, "");
  return normalizeAuthority(stripped);
}

/**
 * Hosts the hosting platform itself guarantees belong to this deployment. Netlify
 * sets URL (primary address: custom domain or <site>.netlify.app) and SITE_NAME for
 * every function at runtime; they are read-only and cannot be set by a visitor.
 * Netlify only routes a request to this site when its Host is one of the site's
 * domains, so trusting these adds nothing an attacker controls.
 */
export function platformWriteHosts(env: Record<string, string | undefined> = process.env): string[] {
  const hosts: string[] = [];
  const onNetlify = Boolean(env.SITE_ID && env.SITE_NAME) || env.NETLIFY === "true";
  if (!onNetlify) return hosts;
  const primary = env.URL?.trim();
  if (primary && /^https:\/\//i.test(primary)) {
    const host = normalizeConfiguredWriteHost(primary);
    if (host) hosts.push(host);
  }
  const siteName = env.SITE_NAME?.trim().toLowerCase();
  if (siteName && /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(siteName)) hosts.push(`${siteName}.netlify.app`);
  return hosts;
}

export function isAllowedProductionWriteHost(
  rawHost: string | null,
  configuredHosts: string | undefined,
  platformHosts: readonly string[] = []
): boolean {
  if (!rawHost) return false;
  const host = normalizeAuthority(rawHost);
  if (!host) return false;
  if (configuredHosts && configuredHosts.trim()) {
    if (configuredHosts.length > 4096) return false;
    const entries = configuredHosts.split(",");
    if (entries.length === 0 || entries.length > 32) return false;
    const normalized = entries.map(normalizeConfiguredWriteHost);
    // A malformed entry is a configuration error: do not partially accept the list.
    if (normalized.some(value => !value)) return false;
    if (normalized.includes(host)) return true;
  }
  return platformHosts.includes(host);
}
