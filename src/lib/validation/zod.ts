/**
 * Montolab Zod entry point (Phase 4 — Zod 4 security upgrade).
 *
 * Zod < 4.6.6 is affected by GHSA-mrhx-c7xc-m3w5 (memory exhaustion while
 * validating oversized constrained collections), so the platform runs on
 * Zod 4. Zod 4 rewrote its *default* issue messages ("Required" became
 * "Invalid input: expected string, received undefined", etc.). Many API
 * routes return `parsed.error.issues[0]?.message` directly to visitors and
 * admins, so silently changing that copy would be a user-facing behaviour
 * change.
 *
 * This module installs a global error map that reproduces the Zod 3 default
 * wording. Precedence in Zod 4 is: schema-level message → per-parse map →
 * this global map → locale default, so every explicit message written in a
 * schema still wins. Application code must import `z` from here (enforced by
 * tests/phase4-security-dependency-hardening.test.ts) so the map is always
 * registered before any schema parses.
 */
import { z } from "zod";

type ZodConfig = NonNullable<Parameters<typeof z.config>[0]>;
type Issue = Parameters<NonNullable<ZodConfig["customError"]>>[0];

function describeReceived(input: unknown): string {
  if (input === undefined) return "undefined";
  if (input === null) return "null";
  if (Array.isArray(input)) return "array";
  if (typeof input === "number") return Number.isNaN(input) ? "nan" : "number";
  if (input instanceof Date) return "date";
  if (input instanceof Map) return "map";
  if (input instanceof Set) return "set";
  if (typeof input === "object" && typeof (input as { then?: unknown }).then === "function") {
    return "promise";
  }
  return typeof input;
}

function quoteValue(value: unknown): string {
  return typeof value === "string" ? `'${value}'` : String(value);
}

function sizeBound(
  kind: "min" | "max",
  origin: string,
  bound: number | bigint | Date,
  inclusive: boolean,
  exact: boolean,
): string | undefined {
  const value = bound instanceof Date ? bound.toISOString() : String(bound);
  if (origin === "string") {
    const verb = exact ? "exactly" : kind === "min" ? (inclusive ? "at least" : "over") : inclusive ? "at most" : "under";
    return `String must contain ${verb} ${value} character(s)`;
  }
  if (origin === "array" || origin === "set") {
    const label = origin === "array" ? "Array" : "Set";
    const verb = exact
      ? "exactly"
      : kind === "min"
        ? inclusive
          ? "at least"
          : "more than"
        : inclusive
          ? "at most"
          : "less than";
    return `${label} must contain ${verb} ${value} element(s)`;
  }
  if (origin === "number" || origin === "bigint") {
    const label = origin === "number" ? "Number" : "BigInt";
    const verb = exact
      ? "exactly equal to"
      : kind === "min"
        ? inclusive
          ? "greater than or equal to"
          : "greater than"
        : inclusive
          ? "less than or equal to"
          : "less than";
    return `${label} must be ${verb} ${value}`;
  }
  if (origin === "date") {
    const verb = kind === "min" ? (inclusive ? "greater than or equal to" : "greater than") : inclusive ? "smaller than or equal to" : "smaller than";
    return `Date must be ${verb} ${value}`;
  }
  return undefined;
}

/** Reproduces Zod 3 default issue wording; returns undefined to fall back to Zod 4 defaults. */
export function zod3CompatibleMessage(issue: Issue): string | undefined {
  const iss = issue as Issue & Record<string, unknown>;
  switch (iss.code) {
    case "invalid_type": {
      const expected = String(iss.expected);
      if (iss.input === undefined) return "Required";
      if (expected === "int") return "Expected integer, received float";
      return `Expected ${expected}, received ${describeReceived(iss.input)}`;
    }
    case "too_small":
      return sizeBound(
        "min",
        String(iss.origin),
        iss.minimum as number | bigint | Date,
        iss.inclusive !== false,
        iss.exact === true,
      );
    case "too_big":
      return sizeBound(
        "max",
        String(iss.origin),
        iss.maximum as number | bigint | Date,
        iss.inclusive !== false,
        iss.exact === true,
      );
    case "invalid_format": {
      const format = String(iss.format);
      if (format === "email") return "Invalid email";
      if (format === "url") return "Invalid url";
      if (format === "regex") return "Invalid";
      if (format === "starts_with") return `Invalid input: must start with "${String(iss.prefix)}"`;
      if (format === "ends_with") return `Invalid input: must end with "${String(iss.suffix)}"`;
      if (format === "includes") return `Invalid input: must include "${String(iss.includes)}"`;
      return `Invalid ${format}`;
    }
    case "invalid_value": {
      const values = Array.isArray(iss.values) ? (iss.values as unknown[]) : [];
      if (values.length === 1) return `Invalid literal value, expected ${JSON.stringify(values[0])}`;
      return `Invalid enum value. Expected ${values.map(quoteValue).join(" | ")}, received ${quoteValue(iss.input)}`;
    }
    case "unrecognized_keys": {
      const keys = Array.isArray(iss.keys) ? (iss.keys as string[]) : [];
      return `Unrecognized key(s) in object: ${keys.map((key) => `'${key}'`).join(", ")}`;
    }
    case "not_multiple_of":
      return `Number must be a multiple of ${String(iss.divisor)}`;
    case "invalid_union":
    case "custom":
      return "Invalid input";
    default:
      return undefined;
  }
}

z.config({ customError: (issue) => zod3CompatibleMessage(issue) });

export { z };
