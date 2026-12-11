import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");
const loadCfg = () => import(path.join(root, "scripts/cloudflare-build-config.mjs"));

/** Minimal JSONC -> JSON (line comments only, as used in wrangler.jsonc). */
function parseJsonc(text: string) {
  const noComments = text
    .split("\n")
    .map((line) => (line.trim().startsWith("//") ? "" : line))
    .join("\n");
  return JSON.parse(noComments);
}

const HD_ID = "0123456789abcdef0123456789abcdef";

describe("Phase 30 — Cloudflare runtime: site URL, postgres workerd build, Hyperdrive, no template fallback", () => {
  const savedStrict = process.env.MONTOLAB_STRICT_PRODUCTION;
  afterEach(() => {
    if (savedStrict === undefined) delete process.env.MONTOLAB_STRICT_PRODUCTION;
    else process.env.MONTOLAB_STRICT_PRODUCTION = savedStrict;
  });

  it("NEXT_PUBLIC_SITE_URL must be a real public URL on Workers Builds", async () => {
    const { siteUrlProblem } = await loadCfg();
    expect(siteUrlProblem({})).toMatch(/empty/);
    expect(siteUrlProblem({ NEXT_PUBLIC_SITE_URL: "http://localhost:3000" })).toMatch(/local address/);
    expect(siteUrlProblem({ NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3000" })).toMatch(/local address/);
    expect(siteUrlProblem({ NEXT_PUBLIC_SITE_URL: "https://montolab.com" })).toBeNull();
    expect(siteUrlProblem({ NEXT_PUBLIC_SITE_URL: "montolab.com" })).toBeNull();
    expect(siteUrlProblem({ NEXT_PUBLIC_SITE_URL: "https://montolab.com/" })).toBeNull();
    expect(siteUrlProblem({ NEXT_PUBLIC_SITE_URL: "http://montolab.com" })).toMatch(/clean HTTPS origin/);
    expect(siteUrlProblem({ NEXT_PUBLIC_SITE_URL: "https://montolab.com/path" })).toMatch(/clean HTTPS origin/);
  });

  it("pre-build is skipped off Cloudflare and stops a Cloudflare build without a site URL", async () => {
    const { runCloudflarePrebuild } = await loadCfg();
    const logs: string[] = [];
    const log = (m: string) => logs.push(m);
    expect(runCloudflarePrebuild({ root, env: {}, log }).status).toBe("skipped");
    expect(runCloudflarePrebuild({ root, env: { VERCEL: "1" }, log }).status).toBe("skipped");
    const res = runCloudflarePrebuild({ root, env: { WORKERS_CI: "1" }, log });
    expect(res).toEqual({ status: "error", reason: "site-url" });
    expect(logs.join("\n")).toContain("NEXT_PUBLIC_SITE_URL = https://montolab.com");
    const ok = runCloudflarePrebuild({ root, env: { WORKERS_CI: "1", NEXT_PUBLIC_SITE_URL: "https://montolab.com" }, log });
    expect(ok).toEqual({ status: "ok", hyperdrive: "none" });
  });

  it("MONTOLAB_HYPERDRIVE_ID adds a valid, idempotent HYPERDRIVE binding to wrangler.jsonc", async () => {
    const { addHyperdriveBinding, runCloudflarePrebuild, HYPERDRIVE_LOCAL_PLACEHOLDER } = await loadCfg();
    const original = read("wrangler.jsonc");
    // The committed config has no active binding (only the documented comment).
    expect(parseJsonc(original).hyperdrive).toBeUndefined();

    const first = addHyperdriveBinding(original, HD_ID.toUpperCase());
    expect(first.changed).toBe(true);
    const cfg = parseJsonc(first.text);
    expect(cfg.hyperdrive).toEqual([{ binding: "HYPERDRIVE", id: HD_ID, localConnectionString: HYPERDRIVE_LOCAL_PLACEHOLDER }]);
    expect(cfg.durable_objects.bindings).toHaveLength(2);
    expect(cfg.name).toBe(parseJsonc(original).name);

    const second = addHyperdriveBinding(first.text, HD_ID);
    expect(second).toMatchObject({ changed: false, reason: "already-present" });

    // End to end on a temp copy (runs twice like a custom build command would).
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "p30-"));
    try {
      fs.writeFileSync(path.join(dir, "wrangler.jsonc"), original);
      const env = { WORKERS_CI: "1", NEXT_PUBLIC_SITE_URL: "https://montolab.com", MONTOLAB_HYPERDRIVE_ID: HD_ID };
      expect(runCloudflarePrebuild({ root: dir, env, log: () => {} })).toEqual({ status: "ok", hyperdrive: "added" });
      expect(runCloudflarePrebuild({ root: dir, env, log: () => {} })).toEqual({ status: "ok", hyperdrive: "added" });
      const written = fs.readFileSync(path.join(dir, "wrangler.jsonc"), "utf8");
      expect(written.match(/"hyperdrive"\s*:/g)?.filter(Boolean).length).toBe(2); // comment + one active binding
      expect(parseJsonc(written).hyperdrive[0].id).toBe(HD_ID);
      const bad = runCloudflarePrebuild({ root: dir, env: { ...env, MONTOLAB_HYPERDRIVE_ID: "not-an-id" }, log: () => {} });
      expect(bad).toEqual({ status: "error", reason: "hyperdrive-id" });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("every Cloudflare build path runs the pre-build (build-snapshot.mjs calls it first)", () => {
    const src = read("scripts/build-snapshot.mjs");
    const pre = src.indexOf("runCloudflarePrebuild({ root })");
    const snap = src.indexOf("await runBuildSnapshot({ root })");
    expect(pre).toBeGreaterThan(0);
    expect(snap).toBeGreaterThan(pre);
  });

  it("postgres.js stays external so the Worker uses its workerd (cloudflare:sockets) build", () => {
    expect(read("next.config.ts")).toContain('serverExternalPackages: ["postgres"]');
    const pkg = JSON.parse(read("node_modules/postgres/package.json"));
    expect(pkg.exports.workerd).toBe("./cf/src/index.js");
  });

  it("production never falls back to template content for public pages; design defaults still may", async () => {
    const { fallbackAfterPublicReadFailure, PublicReadError, describePublicReadError } = await import("@/lib/cache/public-cache");
    const seed = () => ["template-service"];
    process.env.MONTOLAB_STRICT_PRODUCTION = "true";
    expect(() => fallbackAfterPublicReadFailure("p30-services", new Error("timeout"), seed)).toThrow(PublicReadError);
    expect(fallbackAfterPublicReadFailure("p30-theme", new Error("timeout"), seed, "always")).toEqual(["template-service"]);
    delete process.env.MONTOLAB_STRICT_PRODUCTION;
    const prevNodeEnv = process.env.NODE_ENV;
    // Outside production (local dev) the seed keeps the site usable offline.
    (process.env as Record<string, string>).NODE_ENV = "development";
    try {
      expect(fallbackAfterPublicReadFailure("p30-services-dev", new Error("timeout"), seed)).toEqual(["template-service"]);
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
    }
    const msg = describePublicReadError(
      Object.assign(new Error("connect failed postgresql://postgres.abc:SuperSecret@aws-0.pooler.supabase.com:6543/postgres"), {
        code: "DB_CONNECTION_FAILED",
        cause: new Error("TLS handshake failed"),
      })
    );
    expect(msg).toContain("DB_CONNECTION_FAILED");
    expect(msg).toContain("TLS handshake failed");
    expect(msg).not.toContain("SuperSecret");
  });

  it("content readers use the strict policy; only theme/brand/card-motion/redirects keep a seed in production", () => {
    const src = read("src/lib/cache/public-cache.ts");
    const always = [...src.matchAll(/createTaggedCachedReader<[^>]*>\(\s*"([a-z-]+)"[\s\S]*?\n\);/g)]
      .filter((m) => m[0].includes('"always"'))
      .map((m) => m[1])
      .sort();
    expect(always).toEqual(["active-redirects", "brand-assets", "card-motion", "theme-config"]);
    expect(src).toContain("if (err instanceof PublicReadError) throw err;");
  });
});
