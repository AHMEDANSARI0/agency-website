/**
 * Edge-safe environment variable reader for Montolab.
 * Reads `MONTOLAB_<SUFFIX>` first and falls back to the deprecated legacy prefix
 * with a one-time deprecation warning so existing deployments/tests do not break.
 */

const warnedLegacyEnvKeys = new Set<string>();
const LEGACY_ENV_PREFIX = ["OMNI", "FLOW_"].join("");

export function readMontolabEnv(suffix: string): string | undefined {
  const primaryKey = `MONTOLAB_${suffix}`;
  const primaryVal = process.env[primaryKey];
  if (primaryVal !== undefined && primaryVal !== "") {
    return primaryVal;
  }

  const legacyKey = `${LEGACY_ENV_PREFIX}${suffix}`;
  const legacyVal = process.env[legacyKey];
  if (legacyVal !== undefined && legacyVal !== "") {
    if (!warnedLegacyEnvKeys.has(legacyKey)) {
      warnedLegacyEnvKeys.add(legacyKey);
      console.warn(
        `[Montolab] Deprecated env var "${legacyKey}" detected. Please migrate to "${primaryKey}".`
      );
    }
    return legacyVal;
  }

  return primaryVal ?? legacyVal;
}
