#!/usr/bin/env node
/**
 * Montolab — Cloudflare Workers Builds pre-build checks (Phase 30)
 *
 * Runs from scripts/build-snapshot.mjs, which every Cloudflare build command
 * reaches (`npm run build`, `npx opennextjs-cloudflare build`, or a custom
 * `node scripts/build-snapshot.mjs && …`). Only active on Workers Builds
 * (WORKERS_CI=1); Vercel and local builds are untouched.
 *
 * 1. NEXT_PUBLIC_SITE_URL must be a real public URL. It is baked into the bundle
 *    at build time; without it every canonical tag, the sitemap, robots.txt,
 *    RSS and Open Graph URLs pointed at http://localhost:3000.
 *
 * 2. Optional Hyperdrive: when the build variable MONTOLAB_HYPERDRIVE_ID holds a
 *    Hyperdrive config id, the `HYPERDRIVE` binding is added to wrangler.jsonc in
 *    the build checkout (nothing is committed). The app then connects to
 *    Supabase through Hyperdrive (src/lib/database/request-scope.ts).
 *
 * 3. Phase 31: a hyperdrive block committed in wrangler.jsonc also works. Wrangler's
 *    local proxy (used by `opennextjs-cloudflare build`) aborts when a hyperdrive
 *    binding has no localConnectionString, so the inert local placeholder is added in
 *    the build checkout; a placeholder id (REPLACE_WITH_…) stops the build with a hint.
 */
import fs from "node:fs";
import path from "node:path";

/** Inert value for wrangler's local proxy only; never used by the deployed Worker. */
export const HYPERDRIVE_LOCAL_PLACEHOLDER = "postgres://montolab:montolab@127.0.0.1:5432/montolab";

export function isWorkersBuild(env = process.env) {
  return String(env.WORKERS_CI ?? "").trim() === "1";
}

/** Returns a problem description, or null when NEXT_PUBLIC_SITE_URL is usable. */
export function siteUrlProblem(env = process.env) {
  const raw = String(env.NEXT_PUBLIC_SITE_URL ?? "").trim();
  if (!raw) return "NEXT_PUBLIC_SITE_URL is empty";
  let parsed;
  try {
    parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return `NEXT_PUBLIC_SITE_URL is not a valid URL (${raw})`;
  }
  const host = parsed.hostname.toLowerCase();
  if (host === "localhost" || host === "0.0.0.0" || host.startsWith("127.") || host === "[::1]" || !host.includes(".")) {
    return `NEXT_PUBLIC_SITE_URL points at a local address (${raw})`;
  }
  // Phase 31.1: canonical tags and the sitemap need the bare HTTPS origin.
  if (parsed.protocol !== "https:" || (parsed.pathname && parsed.pathname !== "/") || parsed.search || parsed.hash || parsed.username || parsed.port) {
    return `NEXT_PUBLIC_SITE_URL must be a clean HTTPS origin such as https://montolab.com, without a path (got ${raw})`;
  }
  return null;
}

export function isValidHyperdriveId(id) {
  return /^[0-9a-f]{32}$/i.test(String(id ?? "").trim());
}

/** Lines that are not comments and define a hyperdrive binding. */
function activeHyperdriveLines(text) {
  return text.split("\n").filter((line) => !line.trim().startsWith("//") && /"hyperdrive"\s*:/.test(line));
}

/**
 * Adds the HYPERDRIVE binding to wrangler.jsonc text (idempotent).
 * Returns { text, changed, reason }.
 */
export function addHyperdriveBinding(text, id) {
  const cleanId = String(id).trim().toLowerCase();
  const active = activeHyperdriveLines(text);
  if (active.length) {
    const sameId = active.some((line) => line.toLowerCase().includes(cleanId));
    return { text, changed: false, reason: sameId ? "already-present" : "other-binding-present" };
  }
  const end = text.lastIndexOf("}");
  if (end === -1) return { text, changed: false, reason: "invalid-config" };
  const binding =
    `  ,"hyperdrive": [{ "binding": "HYPERDRIVE", "id": "${cleanId}", ` +
    `"localConnectionString": "${HYPERDRIVE_LOCAL_PLACEHOLDER}" }]\n`;
  const before = text.slice(0, end).replace(/\s*$/, "\n");
  return { text: `${before}${binding}${text.slice(end)}`, changed: true, reason: "added" };
}

/**
 * Phase 31: for an active hyperdrive block committed in wrangler.jsonc, adds the inert
 * localConnectionString that wrangler's local proxy requires (build checkout only).
 * Returns { text, changed, ids }.
 */
export function ensureHyperdriveLocalPlaceholder(text) {
  // Offset of the first non-comment line that opens the hyperdrive array.
  let offset = 0;
  let blockStart = -1;
  for (const line of text.split("\n")) {
    if (!line.trim().startsWith("//") && /"hyperdrive"\s*:/.test(line)) {
      blockStart = offset + line.search(/"hyperdrive"\s*:/);
      break;
    }
    offset += line.length + 1;
  }
  if (blockStart === -1) return { text, changed: false, ids: [] };
  const open = text.indexOf("[", blockStart);
  const close = open === -1 ? -1 : text.indexOf("]", open);
  if (open === -1 || close === -1) return { text, changed: false, ids: [] };
  const ids = [];
  let changed = false;
  const block = text.slice(open, close + 1).replace(/\{[^{}]*\}/g, (binding) => {
    const id = binding.match(/"id"\s*:\s*"([^"]*)"/);
    if (id) ids.push(id[1]);
    if (!id || /"localConnectionString"\s*:/.test(binding)) return binding;
    changed = true;
    return binding.replace(id[0], `${id[0]}, "localConnectionString": "${HYPERDRIVE_LOCAL_PLACEHOLDER}"`);
  });
  return { text: text.slice(0, open) + block + text.slice(close + 1), changed, ids };
}

export function runCloudflarePrebuild({ root = process.cwd(), env = process.env, log = console.log } = {}) {
  if (!isWorkersBuild(env)) return { status: "skipped" };

  const problem = siteUrlProblem(env);
  if (problem) {
    log(`[cloudflare-build] ERROR: ${problem}.`);
    log("  This value is baked into the site at build time: canonical tags, sitemap.xml,");
    log("  robots.txt, RSS and Open Graph would all point at http://localhost:3000.");
    log("  Fix: Worker -> Settings -> Build -> Variables and secrets -> add");
    log("       NEXT_PUBLIC_SITE_URL = https://montolab.com   (your live domain), then retry.");
    return { status: "error", reason: "site-url" };
  }

  const hyperdriveId = String(env.MONTOLAB_HYPERDRIVE_ID ?? "").trim();
  if (!hyperdriveId) {
    // Phase 31: a hyperdrive block committed in wrangler.jsonc (build variable not set).
    const configFile = path.join(root, "wrangler.jsonc");
    if (fs.existsSync(configFile) && activeHyperdriveLines(fs.readFileSync(configFile, "utf8")).length) {
      const committed = ensureHyperdriveLocalPlaceholder(fs.readFileSync(configFile, "utf8"));
      const bad = committed.ids.find((id) => !isValidHyperdriveId(id));
      if (bad !== undefined || committed.ids.length === 0) {
        log("[cloudflare-build] ERROR: the hyperdrive block in wrangler.jsonc has no valid id" + (bad ? ` ("${bad.slice(0, 40)}")` : "") + ".");
        log("  Paste the 32-character ID from Cloudflare -> Storage & databases -> Hyperdrive,");
        log("  or comment the block out again and use the build variable MONTOLAB_HYPERDRIVE_ID.");
        return { status: "error", reason: "hyperdrive-id" };
      }
      if (committed.changed) fs.writeFileSync(configFile, committed.text, "utf8");
      log(`[cloudflare-build] Hyperdrive binding from wrangler.jsonc active (id ${committed.ids[0].slice(0, 6)}…) — database traffic goes through Hyperdrive.`);
      return { status: "ok", hyperdrive: "existing" };
    }
    log("[cloudflare-build] Hyperdrive not configured (MONTOLAB_HYPERDRIVE_ID empty) — the Worker connects to DATABASE_URL directly.");
    return { status: "ok", hyperdrive: "none" };
  }
  if (!isValidHyperdriveId(hyperdriveId)) {
    log("[cloudflare-build] ERROR: MONTOLAB_HYPERDRIVE_ID must be the 32-character Hyperdrive config ID");
    log("  (Cloudflare -> Storage & databases -> Hyperdrive -> your config -> ID).");
    return { status: "error", reason: "hyperdrive-id" };
  }
  const file = path.join(root, "wrangler.jsonc");
  if (!fs.existsSync(file)) {
    log("[cloudflare-build] ERROR: wrangler.jsonc not found; cannot add the Hyperdrive binding.");
    return { status: "error", reason: "no-wrangler-config" };
  }
  const result = addHyperdriveBinding(fs.readFileSync(file, "utf8"), hyperdriveId);
  if (result.reason === "other-binding-present") {
    const committed = ensureHyperdriveLocalPlaceholder(fs.readFileSync(file, "utf8"));
    if (committed.changed) fs.writeFileSync(file, committed.text, "utf8");
    log("[cloudflare-build] wrangler.jsonc already has a different Hyperdrive binding — leaving it unchanged.");
    return { status: "ok", hyperdrive: "existing" };
  }
  if (result.reason === "invalid-config") {
    log("[cloudflare-build] ERROR: wrangler.jsonc could not be read as a config object.");
    return { status: "error", reason: "invalid-config" };
  }
  if (result.changed) fs.writeFileSync(file, result.text, "utf8");
  log(`[cloudflare-build] Hyperdrive binding HYPERDRIVE active (id ${hyperdriveId.slice(0, 6)}…) — database traffic goes through Hyperdrive.`);
  return { status: "ok", hyperdrive: "added" };
}
