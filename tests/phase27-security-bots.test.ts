import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { NextRequest } from "next/server";
import robots from "@/app/robots";
import { middleware } from "@/middleware";
import { getSigningSecret } from "@/lib/auth/session";
import { isAllowedProductionWriteHost, normalizeConfiguredWriteHost } from "@/lib/security/write-host";
import { isLowVarietySecret, isPlaceholderSigningSecret, isUsableSigningSecret } from "@/lib/security/secret-quality";
import { classifyBotRequest, isLegacyScriptPath, isProbePath, isWelcomeBot } from "@/lib/security/bot-policy";
import { checkDistributedRateLimit } from "@/lib/security/rate-limit";
import { db } from "@/lib/database";
import { evaluateRobotsTxt, robotsBlocksSearchEngines } from "../scripts/quality/seo-rules.mjs";

const root = process.cwd();
const read = (p: string) => fs.readFileSync(path.join(root, p), "utf8");
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const req = (pathname: string, ua = "Mozilla/5.0 (Windows NT 10.0) Chrome/130") =>
  new NextRequest(`https://agency.invalid${pathname}`, { headers: { "user-agent": ua, host: "agency.invalid" } });

describe("Phase 27: write-host allowlist accepts the documented origin form", () => {
  it("strips only an http(s) scheme and one trailing slash", () => {
    expect(normalizeConfiguredWriteHost("https://Montolab.com/")).toBe("montolab.com");
    expect(normalizeConfiguredWriteHost("http://www.montolab.com")).toBe("www.montolab.com");
    expect(normalizeConfiguredWriteHost("montolab.com")).toBe("montolab.com");
    for (const bad of ["https://montolab.com/admin", "ftp://montolab.com", "https://*.montolab.com", "https://user@montolab.com", "https://montolab.com//"]) {
      expect(normalizeConfiguredWriteHost(bad), bad).toBeNull();
    }
    expect(isAllowedProductionWriteHost("www.montolab.com", "https://montolab.com,https://www.montolab.com")).toBe(true);
    expect(isAllowedProductionWriteHost("evil.test", "https://montolab.com")).toBe(false);
    // The request Host itself must still be a bare authority.
    expect(isAllowedProductionWriteHost("https://montolab.com", "montolab.com")).toBe(false);
  });
  it("docs and preflight no longer recommend a format the parser used to reject", () => {
    expect(read(".env.example")).toContain('MONTOLAB_ALLOWED_WRITE_HOSTS="montolab.com,www.montolab.com"');
    expect(read(".env.example")).toContain('# MONTOLAB_STRICT_PRODUCTION="true"');
    expect(read("DEPLOYMENT_AND_HANDOVER.md")).toContain("`montolab.com,www.montolab.com`");
    expect(read("scripts/preflight-check.mjs")).toContain("function normalizeConfiguredWriteHost");
  });
});

describe("Phase 27: signing secrets", () => {
  it("shares one placeholder definition (server, env report, middleware)", () => {
    for (const bad of ["", "replace-with-a-long-random-secret-at-least-32-chars", "changeme-changeme-changeme-changeme-12", "my-example-secret-value-that-is-long-enough", "dev-only-montolab-ephemeral-secret-key-do-not-use-in-prod-2026"]) {
      expect(isUsableSigningSecret(bad), bad).toBe(false);
    }
    expect(isPlaceholderSigningSecret("CANARYauthSECRET7f3a9c1e5b2d4f6a8c0e1b3d5f7a9c1eX")).toBe(false);
    expect(isUsableSigningSecret("test-auth-secret-that-is-long-enough-123456")).toBe(true);
    expect(isLowVarietySecret("a".repeat(64))).toBe(true);
    expect(isLowVarietySecret("Vq3n8ZpL2xR7tY0wK5mB9cH4jD6fG1sA")).toBe(false);
    expect(read("src/middleware.ts")).not.toContain("function isPlaceholderSecret");
    expect(read("src/middleware.ts")).toContain("isUsableSigningSecret(envSecret)");
    expect(read("src/lib/env.ts")).toContain("isUsableSigningSecret(authSecret)");
  });
  it("never falls back to the public dev key in a production runtime, even with ALLOW_LOCAL_DEV_DB", () => {
    vi.stubEnv("AUTH_SECRET", ""); vi.stubEnv("SESSION_SECRET", "");
    vi.stubEnv("NODE_ENV", "production"); vi.stubEnv("MONTOLAB_ALLOW_LOCAL_DEV_DB", "true");
    expect(() => getSigningSecret()).toThrow(/mandatory in production/);
    vi.stubEnv("NODE_ENV", "test"); vi.stubEnv("MONTOLAB_ALLOW_LOCAL_DEV_DB", "");
    expect(getSigningSecret()).toContain("dev-only");
    vi.stubEnv("AUTH_SECRET", "synthetic-strong-random-signing-key-value-123456789");
    vi.stubEnv("NODE_ENV", "production");
    expect(getSigningSecret()).toBe("synthetic-strong-random-signing-key-value-123456789");
  });
  it("edge middleware rejects admin sessions instead of trusting the dev key in production", async () => {
    vi.stubEnv("AUTH_SECRET", ""); vi.stubEnv("SESSION_SECRET", "");
    vi.stubEnv("NODE_ENV", "production"); vi.stubEnv("MONTOLAB_ALLOW_LOCAL_DEV_DB", "true");
    const payload = Buffer.from(JSON.stringify({ userId: "u1", role: "SUPER_ADMIN", expiresAt: Date.now() + 60_000 })).toString("base64url");
    const { createHmac } = await import("node:crypto");
    const sig = createHmac("sha256", "dev-only-montolab-ephemeral-secret-key-do-not-use-in-prod-2026").update(payload).digest("base64url");
    const r = new NextRequest("https://agency.invalid/admin", { headers: { cookie: `__Host-montolab_session=${payload}.${sig}; montolab_session=${payload}.${sig}` } });
    const res = await middleware(r);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/admin/login");
    // Control: the very same token is accepted in development, so the 307 above is the Phase 27 guard.
    vi.stubEnv("NODE_ENV", "test"); vi.stubEnv("MONTOLAB_ALLOW_LOCAL_DEV_DB", "");
    expect((await middleware(r)).status).toBe(200);
  });
});

describe("Phase 27: preflight warnings", () => {
  const run = (env: Record<string, string>) => {
    const p = spawnSync(process.execPath, [path.join(root, "scripts/preflight-check.mjs"), "--mode=production"], { cwd: root, encoding: "utf8", env: { ...process.env, NODE_ENV: "test", NEXT_PUBLIC_TURNSTILE_SITE_KEY: "", TURNSTILE_SECRET_KEY: "", MONTOLAB_STRICT_PRODUCTION: "", ...env } });
    return p.stdout + p.stderr;
  };
  it("flags placeholder/low-variety secrets, half-configured Turnstile and an unpinned strict mode", () => {
    expect(run({ AUTH_SECRET: "changeme-changeme-changeme-changeme-12" })).toContain("placeholder/template values are rejected");
    expect(run({ AUTH_SECRET: "a".repeat(64) })).toContain("AUTH_SECRET looks low-variety");
    expect(run({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: "0x4AAAAAAA" })).toContain("Only one Turnstile key is set");
    expect(run({})).toContain("Turnstile keys not set");
    const ok = run({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: "0x4AAAAAAA", TURNSTILE_SECRET_KEY: "0x4BBBBBBB", MONTOLAB_STRICT_PRODUCTION: "true" });
    expect(ok).toContain("Turnstile site + secret keys both set");
    expect(ok).not.toContain("MONTOLAB_STRICT_PRODUCTION is not");
    expect(ok).not.toContain("0x4BBBBBBB");
  });
});

describe("Phase 27: rate limiter retries one transient storage error", () => {
  it("retries once in strict production, then fails closed; null storage is not retried", async () => {
    vi.stubEnv("MONTOLAB_STRICT_PRODUCTION", "true");
    const ok = { allowed: true, remaining: 4, retryAfterSeconds: 0 };
    const spy = vi.spyOn(db, "checkDistributedRateLimitBucket").mockRejectedValueOnce(new Error("blip")).mockResolvedValueOnce(ok);
    expect(await checkDistributedRateLimit("p27-a", 5, 1000)).toEqual(ok);
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockReset(); spy.mockRejectedValue(new Error("down"));
    expect(await checkDistributedRateLimit("p27-b", 5, 1000)).toMatchObject({ allowed: false, unavailable: true });
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockReset(); spy.mockResolvedValue(null);
    expect(await checkDistributedRateLimit("p27-c", 5, 1000)).toMatchObject({ allowed: false, unavailable: true });
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe("Phase 27: bot policy", () => {
  it("classifies good bots, scanners, scrapers and probe paths", () => {
    for (const ua of [GOOGLEBOT, "Mozilla/5.0 (compatible; bingbot/2.0)", "facebookexternalhit/1.1", "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; OAI-SearchBot/1.0)", "Mozilla/5.0 (compatible; PerplexityBot/1.0)", "Claude-SearchBot/1.0", "LinkedInBot/1.0", "WhatsApp/2.23"]) {
      expect(isWelcomeBot(ua), ua).toBe(true);
      expect(classifyBotRequest(ua, "/").action, ua).toBe("allow");
    }
    expect(classifyBotRequest("sqlmap/1.8#stable (https://sqlmap.org)", "/contact")).toEqual({ action: "block", reason: "scanner" });
    expect(classifyBotRequest("Mozilla/5.0 Nuclei - Open-source project (github.com/projectdiscovery/nuclei)", "/")).toEqual({ action: "block", reason: "scanner" });
    expect(classifyBotRequest("Mozilla/5.0 (compatible; Bytespider; spider-feedback@bytedance.com)", "/blog")).toEqual({ action: "block", reason: "blocked-crawler" });
    expect(classifyBotRequest("Mozilla/5.0 (compatible; MJ12bot/v1.4.8)", "/")).toEqual({ action: "block", reason: "blocked-crawler" });
    // Normal browsers, empty UA, SEO-metric crawlers and uptime tools are never blocked by UA.
    for (const ua of ["Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604.1", "", "Mozilla/5.0 (compatible; AhrefsBot/7.0)", "Mozilla/5.0 (compatible; SemrushBot/7)", "curl/8.5.0", "UptimeRobot/2.0"]) {
      expect(classifyBotRequest(ua, "/").action, ua).toBe("allow");
    }
    for (const p of ["/.env", "/.env.production", "/app/.env", "/.git/config", "/wp-login.php", "/wp-admin/", "/blog/xmlrpc.php", "/phpmyadmin/index.php", "/%2Eenv", "/.aws/credentials", "/vendor/phpunit/src/Util/PHP/eval-stdin.php"]) {
      expect(isProbePath(p), p).toBe(true);
      expect(classifyBotRequest(GOOGLEBOT, p).action, p).toBe("not-found");
    }
    for (const p of ["/", "/blog", "/.well-known/security.txt", "/environment-design", "/services/wordpress-migration", "/github", "/case-studies/envoy"]) {
      expect(isProbePath(p), p).toBe(false);
    }
    expect(isLegacyScriptPath("/about.php")).toBe(true);
    expect(isLegacyScriptPath("/about")).toBe(false);
  });
  it("middleware returns cheap 403/404 for bad bots and probes but serves good bots", async () => {
    const scanner = await middleware(req("/contact", "sqlmap/1.8"));
    expect(scanner.status).toBe(403);
    expect(scanner.headers.get("cache-control")).toContain("no-store");
    expect((await middleware(req("/", "Mozilla/5.0 (compatible; Bytespider)"))).status).toBe(403);
    expect((await middleware(req("/.env"))).status).toBe(404);
    expect((await middleware(req("/wp-login.php", GOOGLEBOT))).status).toBe(404);
    expect((await middleware(req("/old-page.php"))).status).toBe(404);
    const good = await middleware(req("/services", GOOGLEBOT));
    expect(good.status).toBe(200);
    expect(good.headers.get("x-middleware-next")).toBe("1");
    expect((await middleware(req("/about", "Mozilla/5.0 (compatible; AhrefsBot/7.0)"))).status).toBe(200);
  });
  it("robots.txt welcomes good bots, keeps private paths hidden and disallows scrapers", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://agency.invalid");
    const cfg = robots();
    const rules = Array.isArray(cfg.rules) ? cfg.rules : [cfg.rules];
    expect(rules[0]).toMatchObject({ userAgent: "*", allow: "/" });
    const welcome = rules[1]!;
    const welcomeAgents = welcome.userAgent as string[];
    for (const bot of ["Googlebot", "Bingbot", "OAI-SearchBot", "PerplexityBot", "Claude-SearchBot", "facebookexternalhit"]) expect(welcomeAgents).toContain(bot);
    expect(welcome.disallow).toContain("/admin");
    expect(welcome.disallow).toContain("/api/");
    const blocked = rules[2]!;
    expect(blocked.disallow).toBe("/");
    expect(blocked.userAgent as string[]).toContain("Bytespider");
    expect(blocked.userAgent as string[]).not.toContain("AhrefsBot");
    for (const good of welcomeAgents) expect(blocked.userAgent as string[]).not.toContain(good);
    expect(cfg.sitemap).toBe("https://agency.invalid/sitemap.xml");
  });
  it("SEO gates only fail when search engines (not named scrapers) are blocked", () => {
    const txt = "User-Agent: *\nAllow: /\nDisallow: /admin\n\nUser-Agent: Bytespider\nUser-Agent: MJ12bot\nDisallow: /\n\nSitemap: https://agency.invalid/sitemap.xml\n";
    expect(evaluateRobotsTxt(200, txt)).toEqual([]);
    expect(robotsBlocksSearchEngines("User-agent: *\nDisallow: /\n")).toBe(true);
    expect(robotsBlocksSearchEngines("User-agent: Googlebot\nDisallow: /\n")).toBe(true);
    expect(read("scripts/launch-check.mjs")).toContain("robotsBlocksSearchEngines(robots)");
  });
});

describe("Phase 27: repository security hygiene", () => {
  it("ships Dependabot, a full-history gitleaks CI job and a threat model", () => {
    const dependabot = read(".github/dependabot.yml");
    expect(dependabot).toContain("package-ecosystem: npm");
    expect(dependabot).toContain("package-ecosystem: github-actions");
    const ci = read(".github/workflows/ci.yml");
    expect(ci).toContain("fetch-depth: 0");
    expect(ci).toContain("sha256sum -c -");
    expect(ci).toContain("gitleaks git --no-banner --redact --config .gitleaks.toml --exit-code 1");
    expect(ci).toContain("npm audit --audit-level=moderate");
    expect(read(".gitleaks.toml")).toContain("useDefault = true");
    const threat = read("THREAT-MODEL.md");
    for (const s of ["## Known non-issues", "SameSite=Lax", "ci-only-not-a-secret", "NEXT_PUBLIC_TURNSTILE_SITE_KEY"]) expect(threat).toContain(s);
    expect(read("docs/BOTS_AND_CRAWLERS.md")).toContain("not cf.client.bot");
  });
});
