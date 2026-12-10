#!/usr/bin/env node
/**
 * Montolab — `npm run build` (Phase 29)
 *
 * One build command for every host:
 *
 *   Vercel / local / CI      -> `npm run build:next`
 *                               (build snapshot + `next build`, exactly as before)
 *   Cloudflare Workers Builds -> `opennextjs-cloudflare build`
 *     (WORKERS_CI=1)            OpenNext runs `npm run build:next` itself (open-next.config.ts
 *                               `buildCommand`) in standalone mode and then writes
 *                               `.open-next/worker.js`, which `npx wrangler deploy` needs.
 *
 * Why: Cloudflare's default build command is `npm run build`. Plain `next build`
 * produces no `.open-next/worker.js`, so the deploy step failed with
 * "The entry-point file at .open-next/worker.js was not found".
 *
 * Escape hatches: MONTOLAB_CF_BUILD=1 forces the Cloudflare path (e.g. a local test),
 * MONTOLAB_CF_BUILD=0 forces the plain Next.js build even on Workers Builds.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function wantsCloudflareBuild(env = process.env) {
  const forced = String(env.MONTOLAB_CF_BUILD ?? "").trim();
  if (forced === "1" || forced === "true") return true;
  if (forced === "0" || forced === "false") return false;
  return String(env.WORKERS_CI ?? "").trim() === "1";
}

/** Build-time values Cloudflare must have in "Build variables" (not only runtime). */
export function missingCloudflareBuildVars(env = process.env) {
  const warnings = [];
  if (!String(env.NEXT_PUBLIC_SITE_URL ?? "").trim()) warnings.push("NEXT_PUBLIC_SITE_URL (canonical URLs, sitemap, Open Graph)");
  if (!String(env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim()) warnings.push("NEXT_PUBLIC_SUPABASE_URL (media/image URLs)");
  if (!String(env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "").trim()) warnings.push("NEXT_PUBLIC_TURNSTILE_SITE_KEY (only if you use Turnstile on forms)");
  return warnings;
}

/** Placeholder ids left in wrangler.jsonc make the deploy fail later with an unclear error. */
export function wranglerPlaceholders(root = process.cwd()) {
  const file = path.join(root, "wrangler.jsonc");
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => !line.trim().startsWith("//") && /REPLACE_WITH_[A-Z0-9_]+/.test(line))
    .map((line) => line.trim());
}

function run(cmd, args) {
  const res = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32", env: process.env });
  return res.status ?? 1;
}

function main() {
  const root = process.cwd();
  if (!wantsCloudflareBuild()) {
    process.exit(run("npm", ["run", "build:next"]));
  }

  console.log("[build] Cloudflare Workers build detected -> opennextjs-cloudflare build");
  const placeholders = wranglerPlaceholders(root);
  if (placeholders.length) {
    console.error("[build] ERROR: wrangler.jsonc still contains placeholder ids:");
    for (const line of placeholders) console.error(`  ${line}`);
    console.error("  Replace them with real ids or remove that binding, then push again.");
    process.exit(1);
  }
  const missing = missingCloudflareBuildVars();
  if (missing.length) {
    console.warn("[build] WARNING: these build variables are empty. NEXT_PUBLIC_* values are baked in at build time,");
    console.warn("  so add them under Worker -> Settings -> Build -> Variables and secrets (runtime variables are not visible here):");
    for (const m of missing) console.warn(`  - ${m}`);
  }

  const bin = path.join(root, "node_modules", ".bin", process.platform === "win32" ? "opennextjs-cloudflare.cmd" : "opennextjs-cloudflare");
  const status = fs.existsSync(bin) ? run(bin, ["build"]) : run("npx", ["opennextjs-cloudflare", "build"]);
  if (status !== 0) process.exit(status);

  const worker = path.join(root, ".open-next", "worker.js");
  if (!fs.existsSync(worker)) {
    console.error("[build] ERROR: OpenNext finished but .open-next/worker.js is missing.");
    process.exit(1);
  }
  console.log("[build] OK: .open-next/worker.js is ready for `npx wrangler deploy`.");
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) main();
