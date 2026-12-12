import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");
const loadBuild = () => import(path.join(root, "scripts/build.mjs"));
const loadSnapshot = () => import(path.join(root, "scripts/build-snapshot.mjs"));

describe("Phase 29 — Cloudflare Workers Builds produce .open-next/worker.js", () => {
  it("npm run build dispatches: Workers Builds -> OpenNext, everywhere else -> plain Next build", async () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts.build).toBe("node scripts/build.mjs");
    expect(pkg.scripts["build:next"]).toBe("node scripts/build-snapshot.mjs && next build");
    const { wantsCloudflareBuild } = await loadBuild();
    expect(wantsCloudflareBuild({ WORKERS_CI: "1" })).toBe(true);
    expect(wantsCloudflareBuild({})).toBe(false);
    expect(wantsCloudflareBuild({ VERCEL: "1", CI: "true" })).toBe(false);
    expect(wantsCloudflareBuild({ WORKERS_CI: "1", MONTOLAB_CF_BUILD: "0" })).toBe(false);
    expect(wantsCloudflareBuild({ MONTOLAB_CF_BUILD: "1" })).toBe(true);
    const src = read("scripts/build.mjs");
    expect(src).toContain('run(bin, ["build"])');
    expect(src).toContain('".open-next", "worker.js"');
  });

  it("OpenNext never calls `npm run build` back (no recursion) and uses Durable Object tags", () => {
    const cfg = read("open-next.config.ts");
    expect(cfg).toContain('buildCommand: "npm run build:next"');
    expect(cfg).toContain("doShardedTagCache(");
    expect(cfg).toContain("r2IncrementalCache");
    expect(cfg).toContain("doQueue");
    expect(cfg).not.toMatch(/^import .*d1-next-tag-cache/m);
  });

  it("wrangler.jsonc has no placeholder ids, no D1, and a migration for the new Durable Object", async () => {
    const w = read("wrangler.jsonc");
    // Phase 31.1 / 33.2: wrangler.jsonc is the owner's file (Worker name, vars, hyperdrive,
    // any formatting). Check its meaning, not its layout.
    const cfg = JSON.parse(
      w.split("\n").map((line) => (line.trim().startsWith("//") ? "" : line)).join("\n")
    ) as {
      name: string;
      main: string;
      services?: Array<{ binding: string; service: string }>;
      durable_objects?: { bindings: Array<{ name: string; class_name: string }> };
      migrations?: Array<{ tag: string; new_sqlite_classes?: string[] }>;
    };
    expect(cfg.name).toMatch(/^[a-z0-9][a-z0-9-]*$/);
    // the self reference must point at that same Worker
    expect(cfg.services).toContainEqual({ binding: "WORKER_SELF_REFERENCE", service: cfg.name });
    expect(cfg.main).toBe(".open-next/worker.js");
    expect(w).not.toContain("d1_databases");
    expect(w).not.toContain("REPLACE_WITH_D1_DATABASE_ID");
    expect(cfg.durable_objects?.bindings).toContainEqual({ name: "NEXT_TAG_CACHE_DO_SHARDED", class_name: "DOShardedTagCache" });
    expect(cfg.migrations).toContainEqual({ tag: "v1", new_sqlite_classes: ["DOQueueHandler"] });
    expect(cfg.migrations).toContainEqual({ tag: "v2", new_sqlite_classes: ["DOShardedTagCache"] });
    const { wranglerPlaceholders } = await loadBuild();
    expect(wranglerPlaceholders(root)).toEqual([]); // the commented Hyperdrive hint is ignored
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mt-wr-"));
    fs.writeFileSync(path.join(dir, "wrangler.jsonc"), '{\n  "d1": [{ "database_id": "REPLACE_WITH_D1_DATABASE_ID" }]\n  // "id": "REPLACE_WITH_HYPERDRIVE_ID"\n}\n');
    expect(wranglerPlaceholders(dir)).toEqual(['"d1": [{ "database_id": "REPLACE_WITH_D1_DATABASE_ID" }]']);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("warns about missing NEXT_PUBLIC_* build variables", async () => {
    const { missingCloudflareBuildVars } = await loadBuild();
    expect(missingCloudflareBuildVars({})).toHaveLength(3);
    expect(
      missingCloudflareBuildVars({
        NEXT_PUBLIC_SITE_URL: "https://montolab.com",
        NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co",
        NEXT_PUBLIC_TURNSTILE_SITE_KEY: "0x4AAA",
      })
    ).toEqual([]);
  });

  it("on Workers Builds a missing DATABASE_URL stops the build instead of publishing template content", async () => {
    const { runBuildSnapshot } = await loadSnapshot();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mt-snap29-"));
    const connect = vi.fn();
    const logs: string[] = [];
    const res = await runBuildSnapshot({ root: dir, env: { WORKERS_CI: "1" }, connect, log: (m: string) => logs.push(m) });
    expect(res.status).toBe("error");
    expect(logs.join("\n")).toContain("Build -> Variables and secrets -> add DATABASE_URL");
    const escape = await runBuildSnapshot({ root: dir, env: { WORKERS_CI: "1", MONTOLAB_BUILD_WITHOUT_DB: "true" }, connect, log: () => {} });
    expect(escape.status).toBe("local");
    const local = await runBuildSnapshot({ root: dir, env: {}, connect, log: () => {} });
    expect(local.status).toBe("local");
    expect(connect).not.toHaveBeenCalled();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("docs explain the Workers Builds settings", () => {
    const doc = read("docs/CLOUDFLARE_DEPLOYMENT.md");
    expect(doc).toContain("Build command: `npm run build` (default)");
    expect(doc).toContain("**Build variables and secrets**");
    expect(doc).not.toContain("npx wrangler d1 create");
  });
});
