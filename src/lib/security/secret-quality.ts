/**
 * Phase 27: one shared definition of "unusable signing secret".
 *
 * Edge-safe (no Node imports) so the Node session code (`src/lib/auth/session.ts`),
 * the environment report (`src/lib/env.ts`) and the Edge middleware all agree.
 * Before Phase 27 the middleware rejected "changeme"/"example" secrets while the
 * server accepted them, which produced a confusing "login works but /admin bounces" state.
 *
 * `scripts/preflight-check.mjs` mirrors these rules (it cannot import TypeScript).
 */

export const MIN_SIGNING_SECRET_LENGTH = 32;

/** Development-only signing key. Never used when NODE_ENV=production at runtime. */
export const DEV_ONLY_SIGNING_SECRET =
  "dev-only-montolab-ephemeral-secret-key-do-not-use-in-prod-2026";

const PLACEHOLDER_SUBSTRINGS = [
  "[ref]",
  "[project-ref]",
  "[password]",
  "your_password",
  "<password>",
  "changeme",
  "change-me",
  "change_me",
  "example",
  "placeholder",
  "your-secret",
  "your_secret",
  "do-not-use-in-prod",
];

const PLACEHOLDER_PREFIXES = ["replace-with-", "replace_with_", "replace_", "replace-me"];

/** True when the value is empty or an obvious template/placeholder value. */
export function isPlaceholderSigningSecret(value: string | null | undefined): boolean {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  if (PLACEHOLDER_PREFIXES.some((prefix) => lower.startsWith(prefix))) return true;
  return PLACEHOLDER_SUBSTRINGS.some((needle) => lower.includes(needle));
}

/**
 * Low-variety secrets such as "aaaa…" or "abababab…" pass a length check but are
 * guessable. A random 32+ char secret practically always has 12+ distinct characters.
 * Used for warnings (preflight / health), not to lock admins out at runtime.
 */
export function isLowVarietySecret(value: string | null | undefined): boolean {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return true;
  return new Set(trimmed).size < 12;
}

/** Usable at runtime: long enough and not a placeholder. */
export function isUsableSigningSecret(value: string | null | undefined): boolean {
  const trimmed = (value ?? "").trim();
  return trimmed.length >= MIN_SIGNING_SECRET_LENGTH && !isPlaceholderSigningSecret(trimmed);
}
