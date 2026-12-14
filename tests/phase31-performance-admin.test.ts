import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const CF_CONTEXT = Symbol.for("__cloudflare-context__");
const root = path.resolve(__dirname, "..");
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

type Store = Record<string, unknown> | undefined;

function installCloudflare(cacheEntries = new Map<string, Response>()) {
  let store: Store;
  Object.defineProperty(globalThis, CF_CONTEXT, { configurable: true, get: () => store });
  vi.stubGlobal("navigator", { userAgent: "Cloudflare-Workers" });
  const cache = {
    match: vi.fn(async (key: string) => cacheEntries.get(key)?.clone()),
    put: vi.fn(async (key: string, res: Response) => { cacheEntries.set(key, res); }),
    delete: vi.fn(async (key: string) => cacheEntries.delete(key)),
  };
  vi.stubGlobal("caches", { default: cache });
  const background: Promise<unknown>[] = [];
  const enter = (env: Record<string, unknown>) => {
    store = { env, ctx: { waitUntil: (p: Promise<unknown>) => { background.push(p); } } };
  };
  const settle = async () => { while (background.length) await background.shift(); };
  return { enter, cache, cacheEntries, settle };
}

const rulesResponse = (rules: unknown[]) => new Response(JSON.stringify({ rules }));

beforeEach(() => { vi.resetModules(); });
afterEach(() => {
  delete (globalThis as Record<symbol, unknown>)[CF_CONTEXT];
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("Phase 31 — middleware redirects without a per-request database call", () => {
  it("answers from the build snapshot immediately and refreshes in the background", async () => {
    vi.stubEnv("MONTOLAB_EDGE_REDIRECTS", JSON.stringify([{ sourcePath: "/old", destinationPath: "/new", permanent: true }]));
    const cf = installCloudflare();
    let release: (r: Response) => void = () => {};
    const selfFetch = vi.fn(() => new Promise<Response>((resolve) => { release = resolve; }));
    cf.enter({ WORKER_SELF_REFERENCE: { fetch: selfFetch } });
    const { lookupEdgeRedirect, SHARED_TTL_SECONDS } = await import("@/lib/security/edge-redirect-cache");

    // Resolves although /api/redirects has not answered yet (no request-path wait).
    expect(await lookupEdgeRedirect("https://montolab.com", "/OLD/")).toEqual({ destinationPath: "/new", permanent: true });
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
    expect(selfFetch).toHaveBeenCalledTimes(1);

    release(rulesResponse([{ sourcePath: "/old", destinationPath: "/newer", permanent: false }]));
    await cf.settle();
    expect(await lookupEdgeRedirect("https://montolab.com", "/old")).toEqual({ destinationPath: "/newer", permanent: false });
    // Shared per data centre with a 5-minute TTL.
    expect(cf.cache.put).toHaveBeenCalledTimes(1);
    const [key, stored] = cf.cache.put.mock.calls[0] as [string, Response];
    expect(key).toBe("https://montolab.com/__montolab/edge-redirects-v1");
    expect(stored.headers.get("Cache-Control")).toBe(`public, max-age=${SHARED_TTL_SECONDS}`);
    expect(SHARED_TTL_SECONDS).toBeGreaterThanOrEqual(300);
    expect(SHARED_TTL_SECONDS).toBeLessThanOrEqual(600);

    // Fresh: further lookups do not fetch again.
    await lookupEdgeRedirect("https://montolab.com", "/other");
    await cf.settle();
    expect(selfFetch).toHaveBeenCalledTimes(1);
  });

  it("a cold isolate uses the shared Cache API copy and never touches /api/redirects", async () => {
    const entries = new Map<string, Response>([
      ["https://montolab.com/__montolab/edge-redirects-v1", rulesResponse([{ sourcePath: "/a", destinationPath: "/b", permanent: true }])],
    ]);
    const cf = installCloudflare(entries);
    const selfFetch = vi.fn();
    cf.enter({ WORKER_SELF_REFERENCE: { fetch: selfFetch } });
    const { lookupEdgeRedirect } = await import("@/lib/security/edge-redirect-cache");
    expect(await lookupEdgeRedirect("https://montolab.com", "/a")).toEqual({ destinationPath: "/b", permanent: true });
    await cf.settle();
    expect(selfFetch).not.toHaveBeenCalled();
  });

  it("keeps the last good rules when the database is down", async () => {
    vi.stubEnv("MONTOLAB_EDGE_REDIRECTS", JSON.stringify([{ sourcePath: "/old", destinationPath: "/new", permanent: true }]));
    const cf = installCloudflare();
    const selfFetch = vi.fn(async () => new Response("{}", { status: 503 }));
    cf.enter({ WORKER_SELF_REFERENCE: { fetch: selfFetch } });
    const { lookupEdgeRedirect } = await import("@/lib/security/edge-redirect-cache");
    await lookupEdgeRedirect("https://montolab.com", "/old");
    await cf.settle();
    expect(selfFetch).toHaveBeenCalledTimes(1);
    expect(await lookupEdgeRedirect("https://montolab.com", "/old")).toEqual({ destinationPath: "/new", permanent: true });
    await cf.settle();
    // Failure back-off: no retry storm on every request.
    expect(selfFetch).toHaveBeenCalledTimes(1);
  });

  it("Admin redirect changes clear memory and this data centre's shared copy", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://montolab.com");
    const entries = new Map<string, Response>([
      ["https://montolab.com/__montolab/edge-redirects-v1", rulesResponse([{ sourcePath: "/a", destinationPath: "/b", permanent: true }])],
    ]);
    const cf = installCloudflare(entries);
    cf.enter({ WORKER_SELF_REFERENCE: { fetch: vi.fn(async () => rulesResponse([])) } });
    const { lookupEdgeRedirect, invalidateEdgeRedirectCache } = await import("@/lib/security/edge-redirect-cache");
    expect(await lookupEdgeRedirect("https://montolab.com", "/a")).not.toBeNull();
    invalidateEdgeRedirectCache();
    await cf.settle();
    expect(cf.cache.delete).toHaveBeenCalledWith("https://montolab.com/__montolab/edge-redirects-v1");
    expect(await lookupEdgeRedirect("https://montolab.com", "/a")).toBeNull();
  });

  it("applies the same filtering as /api/redirects (inactive and unsafe rules dropped)", async () => {
    const { buildRedirectMap, buildSnapshotRedirects } = await import("@/lib/security/edge-redirect-cache");
    const map = buildRedirectMap([
      { sourcePath: "/ok", destinationPath: "/target", permanent: true },
      { sourcePath: "/off", destinationPath: "/target", permanent: true, isActive: false },
      { sourcePath: "/evil", destinationPath: "https://evil.example/x", permanent: false },
      { sourcePath: "/admin", destinationPath: "/x", permanent: false },
    ]);
    expect([...map.keys()]).toEqual(["/ok"]);
    expect(buildSnapshotRedirects("")).toBeNull();
    expect(buildSnapshotRedirects("not json")).toBeNull();
    expect(buildSnapshotRedirects("[]")?.size).toBe(0);
  });

  it("next.config bakes the snapshot rules only for the same database", async () => {
    const { readEdgeRedirectSnapshot, BUILD_SNAPSHOT_REL } = await import("@/lib/security/edge-redirect-snapshot");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "p31-"));
    const url = "postgresql://u:p@db.example.supabase.co:5432/postgres";
    const file = path.join(dir, BUILD_SNAPSHOT_REL);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({
      urlHash: crypto.createHash("sha256").update(url).digest("hex"),
      catalog: { activeRedirects: [
        { id: "1", sourcePath: "/x", destinationPath: "/y", permanent: true, isActive: true, createdAt: "2026-01-01" },
        { id: "2", sourcePath: "/z", destinationPath: "/y", permanent: false, isActive: false },
      ] },
    }));
    expect(JSON.parse(readEdgeRedirectSnapshot(dir, url))).toEqual([{ sourcePath: "/x", destinationPath: "/y", permanent: true }]);
    expect(readEdgeRedirectSnapshot(dir, "postgresql://other")).toBe("");
    expect(readEdgeRedirectSnapshot(dir, "")).toBe("");
    expect(readEdgeRedirectSnapshot(path.join(dir, "missing"), url)).toBe("");
    const config = read("next.config.ts");
    expect(config).toContain("MONTOLAB_EDGE_REDIRECTS: readEdgeRedirectSnapshot()");
    // Build-time helper must never be pulled into the middleware / app bundle.
    expect(read("src/middleware.ts")).not.toContain("edge-redirect-snapshot");
    expect(read("src/lib/security/edge-redirect-cache.ts")).not.toContain("edge-redirect-snapshot");
  });
});

describe("Phase 31 — Hyperdrive block committed in wrangler.jsonc", () => {
  const ID = "0123456789abcdef0123456789abcdef";
  const config = (block: string) => `{\n  "name": "agency-website",\n  // ,"hyperdrive": [{ "binding": "HYPERDRIVE", "id": "REPLACE_WITH_HYPERDRIVE_ID" }]\n${block}}\n`;

  function workersBuild(text: string) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "p31-wr-"));
    fs.writeFileSync(path.join(dir, "wrangler.jsonc"), text);
    return dir;
  }

  it("adds the inert localConnectionString that wrangler's local proxy requires", async () => {
    const { runCloudflarePrebuild, HYPERDRIVE_LOCAL_PLACEHOLDER } = await import("../scripts/cloudflare-build-config.mjs");
    const dir = workersBuild(config(`  ,"hyperdrive": [{ "binding": "HYPERDRIVE", "id": "${ID}" }]\n`));
    const env = { WORKERS_CI: "1", NEXT_PUBLIC_SITE_URL: "https://montolab.com" } as unknown as NodeJS.ProcessEnv;
    expect(runCloudflarePrebuild({ root: dir, env, log: () => {} })).toEqual({ status: "ok", hyperdrive: "existing" });
    const text = fs.readFileSync(path.join(dir, "wrangler.jsonc"), "utf8");
    expect(text).toContain(`"id": "${ID}", "localConnectionString": "${HYPERDRIVE_LOCAL_PLACEHOLDER}"`);
    expect(text).toContain(`"name": "agency-website"`);
    // Idempotent.
    runCloudflarePrebuild({ root: dir, env, log: () => {} });
    expect(fs.readFileSync(path.join(dir, "wrangler.jsonc"), "utf8")).toBe(text);
  });

  it("stops the build on a placeholder id, and leaves the commented example alone", async () => {
    const { runCloudflarePrebuild } = await import("../scripts/cloudflare-build-config.mjs");
    const env = { WORKERS_CI: "1", NEXT_PUBLIC_SITE_URL: "https://montolab.com" } as unknown as NodeJS.ProcessEnv;
    const bad = workersBuild(config(`  ,"hyperdrive": [{ "binding": "HYPERDRIVE", "id": "REPLACE_WITH_HYPERDRIVE_ID" }]\n`));
    expect(runCloudflarePrebuild({ root: bad, env, log: () => {} })).toEqual({ status: "error", reason: "hyperdrive-id" });
    const commented = workersBuild(config(""));
    expect(runCloudflarePrebuild({ root: commented, env, log: () => {} })).toEqual({ status: "ok", hyperdrive: "none" });
    expect(fs.readFileSync(path.join(commented, "wrangler.jsonc"), "utf8")).toBe(config(""));
  });

  it("multi-line hyperdrive blocks are handled too", async () => {
    const { ensureHyperdriveLocalPlaceholder } = await import("../scripts/cloudflare-build-config.mjs");
    const text = `{\n  "hyperdrive": [\n    {\n      "binding": "HYPERDRIVE",\n      "id": "${ID}"\n    }\n  ]\n}\n`;
    const out = ensureHyperdriveLocalPlaceholder(text);
    expect(out.changed).toBe(true);
    expect(out.ids).toEqual([ID]);
    expect(JSON.parse(out.text).hyperdrive[0].localConnectionString).toMatch(/^postgres:\/\/montolab:montolab@127\.0\.0\.1/);
  });
});

describe("Phase 31 — OpenNext cache-hit path", () => {
  it("serves cached pages from the regional cache without bypassing the tag cache", () => {
    const cfg = read("open-next.config.ts");
    expect(cfg).toMatch(/withRegionalCache\(r2IncrementalCache, \{ mode: "long-lived", bypassTagCacheOnCacheHit: false \}\)/);
    expect(cfg).toContain("enableCacheInterception: true");
    expect(cfg).toContain("doShardedTagCache(");
    expect(cfg).toContain("queue: doQueue");
    expect(cfg).toContain('buildCommand: "npm run build:next"');
  });

  it("public pages stay ISR and admin/API stay dynamic", () => {
    expect(read("src/app/api/redirects/route.ts")).toContain('export const dynamic = "force-dynamic"');
    expect(read("src/app/(website)/[pageSlug]/page.tsx")).toContain("export const revalidate = 86400");
  });
});

describe("Phase 31 — runtime secrets check", () => {
  it("reports the secrets the Admin needs and NEXT_PUBLIC_* placed at runtime", async () => {
    const { evaluateSecrets, parseSecretList, runSecretsCheck } = await import("../scripts/cloudflare-secrets-check.mjs");
    const names = parseSecretList('⛅️ wrangler\n[{"name":"DATABASE_URL","type":"secret_text"},{"name":"NEXT_PUBLIC_SITE_URL","type":"secret_text"}]');
    expect(names).toEqual(["DATABASE_URL", "NEXT_PUBLIC_SITE_URL"]);
    const result = evaluateSecrets(names);
    expect(result.missingRequired.map((e: { name: string }) => e.name)).toEqual(["AUTH_SECRET", "MONTOLAB_ALLOWED_WRITE_HOSTS"]);
    expect(result.misplacedPublic).toEqual(["NEXT_PUBLIC_SITE_URL"]);
    expect(evaluateSecrets(["DATABASE_URL", "SESSION_SECRET", "MONTOLAB_ALLOWED_WRITE_HOSTS"]).missingRequired).toEqual([]);

    const calls: string[][] = [];
    const lines: string[] = [];
    const out = runSecretsCheck({
      argv: ["--name", "agency-website"],
      run: (args: string[]) => { calls.push(args); return '[{"name":"DATABASE_URL"}]'; },
      log: (line: string) => lines.push(line),
    });
    expect(calls[0]).toEqual(["secret", "list", "--format", "json", "--name", "agency-website"]);
    expect(out.status).toBe("missing");
    expect(lines.join("\n")).toContain("npx wrangler secret put AUTH_SECRET --name agency-website");
    expect(lines.join("\n")).not.toMatch(/postgres(ql)?:\/\//);
  });
});

describe("Phase 31.1 — owner-managed wrangler.jsonc", () => {
  it("counts wrangler.jsonc vars as set, flags secret/var conflicts and secrets in vars", async () => {
    const { runSecretsCheck, readWranglerVars, parseJsonc } = await import("../scripts/cloudflare-secrets-check.mjs");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "p311-"));
    fs.writeFileSync(path.join(dir, "wrangler.jsonc"), [
      "// comment with a URL https://example.com",
      "{",
      '  "$schema": "node_modules/wrangler/config-schema.json",',
      '  "name": "agency-website",',
      '  "vars": {',
      '    "MONTOLAB_ALLOWED_WRITE_HOSTS": "montolab.com,www.montolab.com",',
      '    "MONTOLAB_STRICT_PRODUCTION": "true",',
      "  }",
      '  // "hyperdrive": [{ "binding": "HYPERDRIVE", "id": "REPLACE_WITH_HYPERDRIVE_ID" }]',
      "}",
    ].join("\n"));
    expect(readWranglerVars(dir)).toEqual(["MONTOLAB_ALLOWED_WRITE_HOSTS", "MONTOLAB_STRICT_PRODUCTION"]);
    expect(parseJsonc('{ "a": "x // not a comment", /* c */ "b": [1,], }')).toEqual({ a: "x // not a comment", b: [1] });

    const lines: string[] = [];
    const ok = runSecretsCheck({ root: dir, argv: [], run: () => '[{"name":"DATABASE_URL"},{"name":"AUTH_SECRET"}]', log: (l: string) => lines.push(l) });
    expect(ok.status).toBe("ok");
    expect(ok.missingRequired).toEqual([]);

    const clash = runSecretsCheck({ root: dir, argv: [], run: () => '[{"name":"DATABASE_URL"},{"name":"AUTH_SECRET"},{"name":"MONTOLAB_STRICT_PRODUCTION"}]', log: (l: string) => lines.push(l) });
    expect(clash.status).toBe("conflict");
    expect(clash.conflicts).toEqual(["MONTOLAB_STRICT_PRODUCTION"]);
    expect(lines.join("\n")).toContain("npx wrangler secret delete MONTOLAB_STRICT_PRODUCTION");

    fs.writeFileSync(path.join(dir, "wrangler.jsonc"), '{ "name": "x", "vars": { "AUTH_SECRET": "oops", "MONTOLAB_STRICT_PRODUCTION": "true" } }');
    const leak = runSecretsCheck({ root: dir, argv: [], run: () => '[{"name":"DATABASE_URL"},{"name":"MONTOLAB_ALLOWED_WRITE_HOSTS"}]', log: () => {} });
    expect(leak.secretsInVars).toEqual(["AUTH_SECRET"]);
    expect(leak.status).toBe("conflict");
  });

  it("the Admin session cookie is SameSite=Strict", async () => {
    vi.stubEnv("MONTOLAB_STRICT_PRODUCTION", "true");
    const cfg = await import("@/lib/auth/session-cookie");
    expect(cfg.getSessionCookieOptions()).toMatchObject({ sameSite: "strict", secure: true, httpOnly: true, path: "/" });
  });
});
