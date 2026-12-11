#!/usr/bin/env node
/**
 * Montolab — Cloudflare Worker runtime secrets check (Phase 31)
 *
 *   npx wrangler login                                  (once)
 *   node scripts/cloudflare-secrets-check.mjs           (Worker name from wrangler.jsonc)
 *   node scripts/cloudflare-secrets-check.mjs --name agency-website
 *
 * Lists the Worker's runtime secrets (names only — Cloudflare never returns values)
 * and reports which ones the Admin and public site need. Prints the exact
 * `npx wrangler secret put …` command for each missing one.
 *
 * Why secrets and not dashboard "Text" variables: `npx wrangler deploy` (the Workers
 * Builds deploy step) replaces plain variables with the ones in wrangler.jsonc, so a
 * Text variable added in the dashboard disappears on the next deploy. Secrets stay.
 *
 * Phase 31.1: non-secret settings may instead live in the "vars" block of wrangler.jsonc
 * (versioned, kept on every deploy). Those count as set. A name in both "vars" and the
 * secrets makes the deploy fail, and secret values must never be in wrangler.jsonc.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const RUNTIME_SECRETS = [
  { name: "DATABASE_URL", level: "required", why: "PostgreSQL (fallback when the Hyperdrive binding is absent; Storage URL)" },
  { name: "AUTH_SECRET", level: "required", why: "signs Admin sessions — sign-in throws without it in production", alt: ["SESSION_SECRET"] },
  { name: "MONTOLAB_ALLOWED_WRITE_HOSTS", level: "required", why: "every Admin save and the sign-in POST is rejected (403) without it, e.g. montolab.com" },
  { name: "MONTOLAB_STRICT_PRODUCTION", level: "recommended", why: "true = never accept development defaults" },
  { name: "MONTOLAB_TRUSTED_CLIENT_IP_HEADER", level: "recommended", why: "cf-connecting-ip — per-visitor rate limits / login lockout" },
  { name: "SUPABASE_SERVICE_ROLE_KEY", level: "recommended", why: "Admin → Media uploads (a Worker has no disk)" },
  { name: "TURNSTILE_SECRET_KEY", level: "recommended", why: "needed when NEXT_PUBLIC_TURNSTILE_SITE_KEY is set (contact / subscribe forms)" },
  { name: "RESEND_API_KEY", level: "optional", why: "lead notification e-mails" },
  { name: "NOTIFICATION_TO_EMAIL", level: "optional", why: "lead notification recipient" },
  { name: "NOTIFICATION_FROM_EMAIL", level: "optional", why: "lead notification sender" },
];

/** Names whose values are credentials: never in wrangler.jsonc "vars" (committed to git). */
export const SECRET_ONLY = ["DATABASE_URL", "AUTH_SECRET", "SESSION_SECRET", "SUPABASE_SERVICE_ROLE_KEY", "TURNSTILE_SECRET_KEY", "RESEND_API_KEY", "ADMIN_SETUP_TOKEN", "ADMIN_BOOTSTRAP_PASSWORD"];

/** Strips // and block comments outside strings, then trailing commas (JSONC -> JSON). */
export function parseJsonc(text) {
  let out = "";
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      out += c;
      if (c === "\\") { out += text[++i] ?? ""; continue; }
      if (c === '"') inString = false;
      continue;
    }
    if (c === '"') { inString = true; out += c; continue; }
    if (c === "/" && text[i + 1] === "/") { while (i < text.length && text[i] !== "\n") i++; out += "\n"; continue; }
    if (c === "/" && text[i + 1] === "*") { i += 2; while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++; i++; continue; }
    out += c;
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, "$1"));
}

/** Names in the "vars" block of wrangler.jsonc ([] when absent or unreadable). */
export function readWranglerVars(root = process.cwd()) {
  try {
    const config = parseJsonc(fs.readFileSync(path.join(root, "wrangler.jsonc"), "utf8"));
    return config && typeof config.vars === "object" && config.vars ? Object.keys(config.vars) : [];
  } catch {
    return [];
  }
}

/** Never runtime secrets: NEXT_PUBLIC_* are baked in at build time (build variables). */
export function misplacedPublicNames(names) {
  return names.filter((name) => name.startsWith("NEXT_PUBLIC_"));
}

export function evaluateSecrets(names, vars = []) {
  const present = new Set([...names, ...vars]);
  const has = (entry) => present.has(entry.name) || (entry.alt ?? []).some((alt) => present.has(alt));
  return {
    missingRequired: RUNTIME_SECRETS.filter((e) => e.level === "required" && !has(e)),
    missingRecommended: RUNTIME_SECRETS.filter((e) => e.level === "recommended" && !has(e)),
    missingOptional: RUNTIME_SECRETS.filter((e) => e.level === "optional" && !has(e)),
    misplacedPublic: misplacedPublicNames([...names, ...vars]),
    conflicts: vars.filter((name) => names.includes(name)),
    secretsInVars: vars.filter((name) => SECRET_ONLY.includes(name) || /(SECRET|PASSWORD|_KEY|_TOKEN)$/.test(name)),
  };
}

export function parseSecretList(output) {
  const start = output.indexOf("[");
  const end = output.lastIndexOf("]");
  if (start === -1 || end === -1) throw new Error("wrangler did not return a JSON secret list");
  const list = JSON.parse(output.slice(start, end + 1));
  if (!Array.isArray(list)) throw new Error("wrangler did not return a JSON secret list");
  return list.map((item) => String(item?.name ?? "")).filter(Boolean);
}

function defaultRunner(args) {
  return execFileSync(process.platform === "win32" ? "npx.cmd" : "npx", ["wrangler", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32",
  });
}

export function runSecretsCheck({ argv = process.argv.slice(2), run = defaultRunner, log = console.log, root = process.cwd() } = {}) {
  const nameIndex = argv.indexOf("--name");
  const workerName = nameIndex !== -1 ? argv[nameIndex + 1] : undefined;
  const args = ["secret", "list", "--format", "json", ...(workerName ? ["--name", workerName] : [])];
  let names;
  try {
    names = parseSecretList(run(args));
  } catch (err) {
    const msg = String(err?.stderr || err?.message || err).split("\n").filter(Boolean).slice(-3).join(" ");
    log(`[secrets-check] ERROR: could not list the Worker secrets (${msg.slice(0, 300)}).`);
    log("  Run `npx wrangler login` first, and pass --name agency-website if wrangler.jsonc has another name.");
    return { status: "error", missingRequired: [], missingRecommended: [], missingOptional: [], misplacedPublic: [], conflicts: [], secretsInVars: [] };
  }
  const vars = readWranglerVars(root);
  const result = evaluateSecrets(names, vars);
  const target = workerName ? ` --name ${workerName}` : "";
  log(`[secrets-check] Worker secrets found: ${names.length ? names.join(", ") : "(none)"}`);
  if (vars.length) log(`[secrets-check] wrangler.jsonc "vars": ${vars.join(", ")}`);
  const print = (title, entries) => {
    if (!entries.length) return;
    log(`\n${title}`);
    for (const e of entries) {
      log(`  - ${e.name}: ${e.why}`);
      log(`      npx wrangler secret put ${e.name}${target}`);
    }
  };
  print("MISSING — required (Admin will not work):", result.missingRequired);
  print("MISSING — recommended:", result.missingRecommended);
  print("Not set — optional:", result.missingOptional);
  if (result.misplacedPublic.length) {
    log(`\nNOTE: ${result.misplacedPublic.join(", ")} are runtime secrets, but NEXT_PUBLIC_* values are baked in at build time.`);
    log("  Add them as BUILD variables (Settings -> Build -> Variables and secrets); the runtime copies do nothing.");
  }
  if (result.conflicts.length) {
    log(`\nCONFLICT: ${result.conflicts.join(", ")} exist both as a secret and in wrangler.jsonc "vars" — Cloudflare rejects that ("binding name already in use").`);
    for (const name of result.conflicts) log(`  Keep the wrangler.jsonc value and remove the secret:  npx wrangler secret delete ${name}${target}`);
  }
  if (result.secretsInVars.length) {
    log(`\nDANGER: ${result.secretsInVars.join(", ")} are in wrangler.jsonc "vars" (committed to git). Move them to secrets:`);
    for (const name of result.secretsInVars) log(`  remove it from "vars", then: npx wrangler secret put ${name}${target}`);
  }
  const ok = !result.missingRequired.length && !result.conflicts.length && !result.secretsInVars.length;
  if (ok) log("\n[secrets-check] OK — all required runtime settings are set.");
  log("Tip: AUTH_SECRET value: node -e \"console.log(require('crypto').randomBytes(48).toString('base64url'))\"");
  return { status: ok ? "ok" : result.missingRequired.length ? "missing" : "conflict", ...result };
}

const isMain = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const { status } = runSecretsCheck();
  process.exit(status === "ok" ? 0 : 1);
}
