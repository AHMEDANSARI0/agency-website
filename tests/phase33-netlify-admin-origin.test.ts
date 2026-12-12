import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  adminOriginRejectedResponse,
  checkAdminWriteOrigin,
  verifyAdminWriteOrigin,
} from "@/lib/security/admin-origin";
import { isAllowedProductionWriteHost, platformWriteHosts } from "@/lib/security/write-host";
import { extractClientIp } from "@/lib/security/rate-limit";
import { POST as login } from "@/app/api/admin/auth/login/route";

/** A browser POST to the admin login on `host` (Origin = same host, like a real same-site fetch). */
function post(host: string, extra: Record<string, string> = {}) {
  return new Request(`https://${host}/api/admin/auth/login`, {
    method: "POST",
    headers: { host, origin: `https://${host}`, "sec-fetch-site": "same-origin", "content-type": "application/json", ...extra },
    body: JSON.stringify({ email: "a@b.co", password: "x" }),
  });
}

function onNetlify(url = "https://montolab.com", siteName = "montolab-site") {
  vi.stubEnv("SITE_ID", "1d01c0c0-4554-4747-93b8-34ce3448ab95");
  vi.stubEnv("SITE_NAME", siteName);
  vi.stubEnv("URL", url);
}

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("MONTOLAB_ALLOWED_WRITE_HOSTS", "");
  vi.stubEnv("MONTOLAB_ALLOW_LOCAL_DEV_DB", "");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Phase 33 — Netlify: the site's own domains are trusted automatically", () => {
  it("platformWriteHosts reads Netlify's read-only URL + SITE_NAME, and nothing elsewhere", () => {
    expect(platformWriteHosts({})).toEqual([]);
    expect(platformWriteHosts({ URL: "https://montolab.com" })).toEqual([]); // URL alone is not Netlify
    expect(
      platformWriteHosts({ SITE_ID: "x", SITE_NAME: "montolab-site", URL: "https://montolab.com" })
    ).toEqual(["montolab.com", "montolab-site.netlify.app"]);
    // http or junk URL is ignored, a bad site name is ignored
    expect(platformWriteHosts({ SITE_ID: "x", SITE_NAME: "bad name", URL: "http://montolab.com" })).toEqual([]);
  });

  it("admin login works on the custom domain and on <site>.netlify.app without MONTOLAB_ALLOWED_WRITE_HOSTS", () => {
    onNetlify();
    expect(verifyAdminWriteOrigin(post("montolab.com"))).toBe(true);
    expect(verifyAdminWriteOrigin(post("montolab-site.netlify.app"))).toBe(true);
    expect(checkAdminWriteOrigin(post("other.example"))).toEqual({ ok: false, reason: "host_not_allowed", host: "other.example" });
  });

  it("an explicit MONTOLAB_ALLOWED_WRITE_HOSTS adds to the Netlify hosts (www alias etc.)", () => {
    onNetlify();
    vi.stubEnv("MONTOLAB_ALLOWED_WRITE_HOSTS", "www.montolab.com");
    expect(verifyAdminWriteOrigin(post("www.montolab.com"))).toBe(true);
    expect(verifyAdminWriteOrigin(post("montolab.com"))).toBe(true);
  });

  it("a malformed MONTOLAB_ALLOWED_WRITE_HOSTS fails closed completely (config error is never half-accepted)", () => {
    expect(isAllowedProductionWriteHost("montolab.com", "montolab.com,*.evil")).toBe(false);
    expect(isAllowedProductionWriteHost("montolab.com", "montolab.com,*.evil", ["montolab.com"])).toBe(false);
    expect(isAllowedProductionWriteHost("montolab.com", "https://montolab.com/", ["x.netlify.app"])).toBe(true);
  });

  it("security is unchanged: cross-site, Origin≠Host and http are still rejected on Netlify", () => {
    onNetlify();
    expect(checkAdminWriteOrigin(post("montolab.com", { "sec-fetch-site": "cross-site" }))).toMatchObject({ reason: "cross_site" });
    expect(checkAdminWriteOrigin(post("montolab.com", { origin: "https://evil.example" }))).toMatchObject({ reason: "origin_host_mismatch" });
    expect(checkAdminWriteOrigin(post("montolab.com", { origin: "http://montolab.com" }))).toMatchObject({ reason: "insecure_origin" });
    // forged X-Forwarded-Host is never used
    expect(checkAdminWriteOrigin(post("evil.example", { "x-forwarded-host": "montolab.com" }))).toMatchObject({ reason: "host_not_allowed" });
  });

  it("loopback dev mode is off on Netlify even without MONTOLAB_ALLOWED_WRITE_HOSTS", () => {
    onNetlify();
    const local = new Request("http://localhost:3000/api/admin/auth/login", {
      method: "POST",
      headers: { host: "localhost:3000", origin: "http://localhost:3000" },
    });
    expect(verifyAdminWriteOrigin(local)).toBe(false);
  });
});

describe("Phase 33 — the 403 explains a missing domain (and only that)", () => {
  it("names the address and the env var when the domain is not allowed", async () => {
    vi.stubEnv("MONTOLAB_ALLOWED_WRITE_HOSTS", "montolab.com");
    const res = await login(post("montolab-site.netlify.app"));
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error: string; code: string };
    expect(body.code).toBe("ORIGIN_HOST_NOT_ALLOWED");
    expect(body.error).toContain("montolab-site.netlify.app");
    expect(body.error).toContain("MONTOLAB_ALLOWED_WRITE_HOSTS");
    expect(body.error).not.toContain("montolab.com,"); // configured list is never echoed
    expect(body.error).not.toMatch(/\bmontolab\.com\b(?!.*netlify)/);
  });

  it("a real cross-site request gets only the generic text", async () => {
    const res = adminOriginRejectedResponse(post("montolab.com", { origin: "https://evil.example" }));
    const body = (await res.json()) as { error: string; code: string };
    expect(body).toEqual({ error: "Cross-origin request rejected (ORIGIN_ORIGIN_HOST_MISMATCH).", code: "ORIGIN_ORIGIN_HOST_MISMATCH" });
  });

  it("logs the reason server-side for the hosting logs", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    adminOriginRejectedResponse(post("montolab-site.netlify.app"));
    expect(String(warn.mock.calls.at(-1)?.[0])).toMatch(/\[admin-origin\] write rejected: reason=host_not_allowed host=montolab-site\.netlify\.app/);
  });
});

describe("Phase 33 — Netlify client IP for rate limits", () => {
  it("accepts x-nf-client-connection-ip (set by Netlify's CDN)", () => {
    vi.stubEnv("MONTOLAB_TRUSTED_CLIENT_IP_HEADER", "x-nf-client-connection-ip");
    expect(extractClientIp(new Headers({ "x-nf-client-connection-ip": "203.0.113.7", "cf-connecting-ip": "1.1.1.1" }))).toBe("203.0.113.7");
  });
  it("cf-connecting-ip is only used when configured", () => {
    vi.stubEnv("MONTOLAB_TRUSTED_CLIENT_IP_HEADER", "x-nf-client-connection-ip");
    expect(extractClientIp(new Headers({ "cf-connecting-ip": "1.1.1.1" }))).toBe("unknown");
  });
});

describe("Phase 33.1 — Netlify adapter without a Host header", () => {
  /** What reaches the route on Netlify: no Host header; request.url = the address the adapter used. */
  function noHost(urlHost: string, originHost: string, fetchSite = "same-origin") {
    return new Request(`https://${urlHost}/api/admin/auth/login`, {
      method: "POST",
      headers: { origin: `https://${originHost}`, "sec-fetch-site": fetchSite, "content-type": "application/json" },
      body: "{}",
    });
  }

  it("same-origin browser login on a trusted address works even when Host is missing", () => {
    onNetlify();
    expect(noHost("montolab.com", "montolab.com").headers.get("host")).toBeNull();
    expect(verifyAdminWriteOrigin(noHost("montolab.com", "montolab.com"))).toBe(true);
    // adapter's URL still has the first request's hostname (older adapter) → still fine
    expect(verifyAdminWriteOrigin(noHost("montolab-site.netlify.app", "montolab.com"))).toBe(true);
    vi.unstubAllEnvs();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("MONTOLAB_ALLOWED_WRITE_HOSTS", "montolab.com");
    expect(verifyAdminWriteOrigin(noHost("montolab.com", "montolab.com"))).toBe(true);
  });

  it("still rejects untrusted origins, cross-site and missing Sec-Fetch-Site when Host is missing", () => {
    onNetlify();
    expect(checkAdminWriteOrigin(noHost("montolab.com", "evil.example"))).toMatchObject({ ok: false, reason: "origin_host_mismatch" });
    expect(checkAdminWriteOrigin(noHost("montolab.com", "montolab.com", "cross-site"))).toMatchObject({ ok: false, reason: "cross_site" });
    expect(checkAdminWriteOrigin(noHost("evil.example", "evil.example"))).toMatchObject({ ok: false, reason: "host_not_allowed", host: "evil.example" });
    const noFetchSite = new Request("https://montolab-site.netlify.app/api/admin/auth/login", {
      method: "POST",
      headers: { origin: "https://montolab.com" },
    });
    expect(checkAdminWriteOrigin(noFetchSite)).toMatchObject({ ok: false, reason: "origin_host_mismatch" });
  });

  it("a present Host header is never overridden by Origin", () => {
    onNetlify();
    expect(checkAdminWriteOrigin(post("montolab-site.netlify.app", { origin: "https://montolab.com" }))).toMatchObject({
      ok: false,
      reason: "origin_host_mismatch",
    });
  });

  it("rejections without a Host header still name the address in the message", async () => {
    vi.stubEnv("MONTOLAB_ALLOWED_WRITE_HOSTS", "montolab.com");
    const res = adminOriginRejectedResponse(noHost("other-site.netlify.app", "other-site.netlify.app"));
    const body = (await res.json()) as { error: string; code: string };
    expect(body.code).toBe("ORIGIN_HOST_NOT_ALLOWED");
    expect(body.error).toContain("other-site.netlify.app");
  });
});
