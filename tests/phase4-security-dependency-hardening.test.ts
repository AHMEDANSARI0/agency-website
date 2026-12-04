/**
 * Phase 4 — Security & Dependency Hardening guard.
 *
 * Locks in the npm-audit remediation (zod, postcss incl. Next's nested copy,
 * vitest/@vitest/mocker/tinypool, cross-spawn), the Zod 4 migration with
 * Zod 3–compatible user-facing messages, and the offline preflight floor check.
 */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { z } from "@/lib/validation/zod";
import { leadSubmissionSchema } from "@/features/leads/schema";
import { putThemeSchema } from "@/features/themes/admin-theme-schemas";

const root = process.cwd();
const readJson = (rel: string) => JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));

function compareSemver(a: string, b: string): number {
  const pa = a.split("-")[0].split(".").map(Number);
  const pb = b.split("-")[0].split(".").map(Number);
  for (let i = 0; i < 3; i += 1) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  return 0;
}

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe("Phase 4 — security & dependency hardening", () => {
  it("1. pins patched versions and leaves no vulnerable copy anywhere in package-lock.json", () => {
    const pkg = readJson("package.json");
    expect(pkg.dependencies.zod).toBe("4.6.7");
    expect(pkg.devDependencies.vitest).toBe("4.1.12");
    expect(pkg.devDependencies.postcss).toBe("8.5.34");
    // Next's bundled postcss (8.4.31) is forced onto the patched line without a Next major upgrade.
    expect(pkg.overrides?.postcss).toBe("8.5.34");
    expect(pkg.dependencies.next).toBe("15.5.29");
    expect(pkg.engines.node).toBe("^20.19.0 || >=22.12.0");

    const floors: Record<string, string> = {
      zod: "4.6.6",
      postcss: "8.5.23",
      vitest: "4.1.11",
      "@vitest/mocker": "4.1.12",
      tinypool: "2.1.2",
      "cross-spawn": "7.0.7",
    };
    const lock = readJson("package-lock.json");
    const offenders: string[] = [];
    let postcssCopies = 0;
    for (const [entryPath, meta] of Object.entries<{ version?: string }>(lock.packages)) {
      if (!entryPath) continue;
      const name = entryPath.slice(entryPath.lastIndexOf("node_modules/") + "node_modules/".length);
      const floor = floors[name];
      if (!floor || !meta.version) continue;
      if (name === "cross-spawn" && !meta.version.startsWith("7.")) continue;
      if (name === "postcss") postcssCopies += 1;
      if (compareSemver(meta.version, floor) < 0) offenders.push(`${entryPath}@${meta.version}`);
    }
    expect(offenders).toEqual([]);
    expect(postcssCopies).toBeGreaterThanOrEqual(1);
    expect(lock.packages["node_modules/next/node_modules/postcss"]).toBeUndefined();
  });

  it("2. routes every application Zod import through the compat entry point", () => {
    const compatPath = path.join(root, "src/lib/validation/zod.ts");
    const compat = fs.readFileSync(compatPath, "utf8");
    expect(compat).toContain("z.config({ customError:");
    const directImports = walk(path.join(root, "src"))
      .filter((file) => file !== compatPath)
      .filter((file) => /from\s+["']zod(?:\/[^"']*)?["']/.test(fs.readFileSync(file, "utf8")))
      .map((file) => path.relative(root, file));
    expect(directImports).toEqual([]);
  });

  it("3. keeps Zod 3 default issue wording that API routes surface to users", () => {
    const first = (schema: z.ZodType, input: unknown) =>
      schema.safeParse(input).error?.issues.map((issue) => issue.message).join(" ; ");
    const matrix: Array<[z.ZodType, unknown, string]> = [
      [z.object({ a: z.string() }), {}, "Required"],
      [z.object({ a: z.string() }), { a: 5 }, "Expected string, received number"],
      [z.number(), null, "Expected number, received null"],
      [z.string(), [1], "Expected string, received array"],
      [z.number().int(), 1.5, "Expected integer, received float"],
      [z.string().min(3), "a", "String must contain at least 3 character(s)"],
      [z.string().max(2), "abc", "String must contain at most 2 character(s)"],
      [z.string().length(2), "abc", "String must contain exactly 2 character(s)"],
      [z.number().min(5), 1, "Number must be greater than or equal to 5"],
      [z.number().gt(5), 5, "Number must be greater than 5"],
      [z.number().max(5), 9, "Number must be less than or equal to 5"],
      [z.array(z.string()).min(1), [], "Array must contain at least 1 element(s)"],
      [z.string().email(), "nope", "Invalid email"],
      [z.string().url(), "nope", "Invalid url"],
      [z.string().regex(/^a$/), "b", "Invalid"],
      [z.enum(["light", "dark"]), "blue", "Invalid enum value. Expected 'light' | 'dark', received 'blue'"],
      [z.literal(true), false, "Invalid literal value, expected true"],
      [z.object({ a: z.string() }).strict(), { a: "x", b: 1 }, "Unrecognized key(s) in object: 'b'"],
      [z.union([z.string(), z.number()]), true, "Invalid input"],
      [z.string().refine((v) => v === "x"), "y", "Invalid input"],
      [z.number().multipleOf(5), 7, "Number must be a multiple of 5"],
      [z.string().min(3, "Custom wins"), "a", "Custom wins"],
    ];
    for (const [schema, input, expected] of matrix) expect(first(schema, input)).toBe(expected);

    const missing = leadSubmissionSchema.safeParse({});
    expect(missing.success).toBe(false);
    expect(missing.error?.issues.map((i) => `${i.path.join(".")}: ${i.message}`)).toEqual([
      "name: Required",
      "email: Required",
      "businessProblem: Required",
      "privacyConsent: Please confirm privacy consent so we can process and respond to your enquiry.",
    ]);
    const ok = leadSubmissionSchema.safeParse({
      name: "Ahmed",
      email: "  Ahmed@MontoLab.XYZ ",
      businessProblem: "Automate inbound lead routing for our team",
      privacyConsent: true,
    });
    expect(ok.success).toBe(true);
    expect(ok.data?.email).toBe("ahmed@montolab.xyz");
    expect(ok.data?.company).toBe("Independent / Not Specified");
    expect(ok.data?.source).toBe("website_contact");
  });

  it("4. rejects oversized constrained collections fast (GHSA-mrhx-c7xc-m3w5) and accepts two-arg records", () => {
    const huge = Array.from({ length: 200_000 }, () => "x");
    const started = performance.now();
    const result = z.array(z.string().min(3)).max(5).safeParse(huge);
    expect(result.success).toBe(false);
    expect(result.error?.issues).toHaveLength(1);
    expect(result.error?.issues[0]?.code).toBe("too_big");
    expect(performance.now() - started).toBeLessThan(1500);

    const theme = putThemeSchema.safeParse({
      defaultMode: "dark",
      activePresetId: "montolab-default",
      light: { background: "#ffffff" },
      dark: { background: "#000000" },
      overrides: { light: { accent: "#ff5500" } },
    });
    expect(theme.success).toBe(true);
    expect(putThemeSchema.safeParse({ defaultMode: "dark", activePresetId: "x", light: {}, dark: {}, overrides: { light: { a: 1 } } }).success).toBe(false);
  });

  it("5. preflight fails offline when a vulnerable nested dependency is locked", () => {
    const script = path.join(root, "scripts/preflight-check.mjs");
    const source = fs.readFileSync(script, "utf8");
    expect(source).toContain("Dependency Security Floors");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "montolab-phase4-preflight-"));
    try {
      fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "probe", dependencies: { next: "15.5.29" } }));
      fs.writeFileSync(
        path.join(dir, "package-lock.json"),
        JSON.stringify({
          lockfileVersion: 3,
          packages: {
            "": { dependencies: { next: "15.5.29" } },
            "node_modules/next": { version: "15.5.29" },
            "node_modules/next/node_modules/postcss": { version: "8.4.31" },
            "node_modules/zod": { version: "3.24.4" },
            "node_modules/cross-spawn": { version: "7.0.3" },
          },
        }),
      );
      const run = spawnSync(process.execPath, [script], { cwd: dir, encoding: "utf8", env: { ...process.env, NODE_ENV: "test" } });
      const output = `${run.stdout}\n${run.stderr}`;
      expect(run.status).toBe(1);
      expect(output).toContain("Vulnerable dependency versions locked");
      expect(output).toContain("node_modules/next/node_modules/postcss@8.4.31 (< 8.5.23)");
      expect(output).toContain("node_modules/zod@3.24.4 (< 4.6.6)");
      expect(output).toContain("node_modules/cross-spawn@7.0.3 (< 7.0.7)");
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }

    const real = spawnSync(process.execPath, [script], { cwd: root, encoding: "utf8", env: { ...process.env, NODE_ENV: "test" } });
    expect(real.stdout).toContain("[PASS] Dependency security floors satisfied");
  });

  it("6. keeps the Vitest 4 / Vite 8 JSX transform explicit for Next's preserve-mode tsconfig", () => {
    const config = fs.readFileSync(path.join(root, "vitest.config.ts"), "utf8");
    expect(config).toMatch(/oxc:\s*\{\s*jsx:\s*\{\s*runtime:\s*"automatic"/);
    expect(readJson("tsconfig.json").compilerOptions.jsx).toBe("preserve");
  });
});
