import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const CF_CONTEXT = Symbol.for("__cloudflare-context__");
const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");

/** Simulates the OpenNext adapter: a per-request store behind a global getter. */
function installCloudflareContext() {
  let store: Record<string, unknown> | undefined;
  Object.defineProperty(globalThis, CF_CONTEXT, { configurable: true, get: () => store });
  vi.stubGlobal("navigator", { userAgent: "Cloudflare-Workers" });
  return { enter: (next: Record<string, unknown> | undefined) => { store = next; } };
}

beforeEach(() => { vi.resetModules(); });
afterEach(() => {
  delete (globalThis as Record<symbol, unknown>)[CF_CONTEXT];
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("Phase 17 — Cloudflare Workers compatibility", () => {
  it("shares one Postgres scope on Node.js", async () => {
    const { currentPgScope, isCloudflareWorkersRuntime, hyperdriveConnectionString } = await import(
      "@/lib/database/request-scope"
    );
    expect(isCloudflareWorkersRuntime()).toBe(false);
    expect(currentPgScope()).toBe(currentPgScope());
    expect(hyperdriveConnectionString()).toBeNull();
  });

  it("gives every Workers request its own Postgres client scope and reads Hyperdrive", async () => {
    const cf = installCloudflareContext();
    const { currentPgScope, hyperdriveConnectionString } = await import("@/lib/database/request-scope");
    const { isServerlessRuntime } = await import("@/lib/env");
    expect(isServerlessRuntime()).toBe(true);

    const requestA = { env: { HYPERDRIVE: { connectionString: " postgres://hd.local:5432/db " } }, ctx: {} };
    const requestB = { env: {}, ctx: {} };
    cf.enter(requestA);
    const scopeA = currentPgScope();
    expect(currentPgScope()).toBe(scopeA);
    expect(hyperdriveConnectionString()).toBe("postgres://hd.local:5432/db");
    cf.enter(requestB);
    expect(currentPgScope()).not.toBe(scopeA);
    expect(hyperdriveConnectionString()).toBeNull();
    cf.enter(requestA);
    expect(currentPgScope()).toBe(scopeA);
  });

  it("keeps the DB runtime free of a module-global client and scopes slots/in-flight reads", () => {
    const runtime = read("src/lib/database/runtime.ts");
    expect(runtime).not.toMatch(/let cachedSqlClient/);
    expect(runtime).toContain("hyperdriveConnectionString() ?? normalizeDatabaseUrlForRuntime(rawUrl)");
    expect(runtime).toContain("currentPgScope().inFlight");
    expect(runtime).toContain("scope.activeOps");
  });

  it("middleware redirects use the Worker self service binding instead of fetching its own hostname", async () => {
    const cf = installCloudflareContext();
    const globalFetch = vi.fn();
    vi.stubGlobal("fetch", globalFetch);
    const selfFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ rules: [{ sourcePath: "/old", destinationPath: "/new", permanent: true }] }))
    );
    cf.enter({ env: { WORKER_SELF_REFERENCE: { fetch: selfFetch } }, ctx: {} });
    const { lookupEdgeRedirect } = await import("@/lib/security/edge-redirect-cache");
    expect(await lookupEdgeRedirect("https://montolab.com", "/old")).toEqual({ destinationPath: "/new", permanent: true });
    expect(selfFetch).toHaveBeenCalledWith("https://montolab.com/api/redirects", expect.any(Object));
    expect(globalFetch).not.toHaveBeenCalled();
  });

  it("ships a complete OpenNext + Wrangler setup without leaking secrets", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.devDependencies["@opennextjs/cloudflare"]).toMatch(/^\d+\.\d+\.\d+$/);
    expect(pkg.devDependencies.wrangler).toMatch(/^\d+\.\d+\.\d+$/);
    expect(pkg.scripts["cf:build"]).toBe("opennextjs-cloudflare build");
    expect(pkg.scripts["cf:deploy"]).toContain("opennextjs-cloudflare deploy");
    expect(pkg.scripts.build).toBe("node scripts/build.mjs"); // Phase 29
    expect(pkg.scripts["build:next"]).toBe("node scripts/build-snapshot.mjs && next build");

    const config = read("open-next.config.ts");
    expect(config).toContain("r2IncrementalCache");
    expect(config).toContain("doShardedTagCache"); // Phase 29: Durable Object tags replace D1
    expect(config).toContain("doQueue");

    const wrangler = read("wrangler.jsonc");
    for (const binding of ["WORKER_SELF_REFERENCE", "NEXT_INC_CACHE_R2_BUCKET", "NEXT_TAG_CACHE_DO_SHARDED", "NEXT_CACHE_DO_QUEUE", "nodejs_compat"]) {
      expect(wrangler).toContain(binding);
    }
    // No real connection string. Only wrangler's inert local placeholder for Hyperdrive
    // (localConnectionString on 127.0.0.1 / localhost) may appear.
    for (const url of wrangler.match(/postgres(?:ql)?:\/\/[^\s"<]+/g) ?? []) {
      const host = url.match(/@([^:/?#]+)/)?.[1] ?? "";
      expect(["127.0.0.1", "localhost", "[::1]"], `wrangler.jsonc must not hold ${url.replace(/:[^:@/]*@/, ":***@")}`).toContain(host);
    }
    expect(wrangler).not.toMatch(/postgres(?:ql)?:\/\/[^\s"<]*@(?!127\.0\.0\.1|localhost|\[::1\])/);

    const gitignore = read(".gitignore");
    expect(gitignore).toContain(".open-next");
    expect(gitignore).toContain(".dev.vars*");
    expect(read("docs/CLOUDFLARE_DEPLOYMENT.md")).toContain("cf-connecting-ip");
  });
});
