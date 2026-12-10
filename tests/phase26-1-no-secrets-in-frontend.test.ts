import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildBootstrapSuperAdmin } from "@/lib/database/seed-data";
import { verifyPassword } from "@/lib/security/password";

const env = process.env as Record<string, string | undefined>;
const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");
const KEYS = ["NODE_ENV", "MONTOLAB_ALLOW_LOCAL_DEV_DB", "ADMIN_BOOTSTRAP_EMAIL", "ADMIN_BOOTSTRAP_PASSWORD", "MONTOLAB_STRICT_PRODUCTION"] as const;
const saved = Object.fromEntries(KEYS.map((k) => [k, env[k]]));

afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete env[k];
    else env[k] = saved[k];
  }
});

describe("Phase 26.1 — no secrets / default credentials reach the browser", () => {
  it("a production build never bootstraps the well-known dev admin password (even with the local JSON DB allowed)", () => {
    env.NODE_ENV = "production";
    env.MONTOLAB_ALLOW_LOCAL_DEV_DB = "true";
    delete env.MONTOLAB_STRICT_PRODUCTION;
    delete env.ADMIN_BOOTSTRAP_EMAIL;
    delete env.ADMIN_BOOTSTRAP_PASSWORD;
    expect(buildBootstrapSuperAdmin()).toBeNull();

    env.ADMIN_BOOTSTRAP_EMAIL = "owner@example.com";
    env.ADMIN_BOOTSTRAP_PASSWORD = "ChangeMe_StrongPass_2026!";
    expect(buildBootstrapSuperAdmin()).toBeNull();

    env.ADMIN_BOOTSTRAP_PASSWORD = "Xq7!vR2#pLm9$wK4zT";
    const user = buildBootstrapSuperAdmin();
    expect(user?.email).toBe("owner@example.com");
    expect(user && verifyPassword("Xq7!vR2#pLm9$wK4zT", user.passwordHash)).toBe(true);
    expect(user?.passwordHash.startsWith("scrypt$")).toBe(true);
  });

  it("local development (next dev / tests) still gets the convenient dev admin", () => {
    env.NODE_ENV = "test";
    delete env.ADMIN_BOOTSTRAP_EMAIL;
    delete env.ADMIN_BOOTSTRAP_PASSWORD;
    expect(buildBootstrapSuperAdmin()?.email).toBe("admin@montolab.local");
  });

  it("the login page only sends a sign-in hint outside a production build", () => {
    const src = read("src/app/admin/login/page.tsx");
    expect(src).toContain('const devHintAllowed = !isProductionEnvironment() && process.env.NODE_ENV !== "production";');
    expect(src).toContain("const localDevAdmin = devHintAllowed");
  });

  it("only the four public-by-design env vars are exposed to client code", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(e.name)) files.push(p);
      }
    };
    walk(path.join(process.cwd(), "src"));
    const publicVars = new Set<string>();
    for (const f of files) for (const m of fs.readFileSync(f, "utf8").matchAll(/NEXT_PUBLIC_[A-Z0-9_]+/g)) publicVars.add(m[0]);
    expect([...publicVars].sort()).toEqual([
      "NEXT_PUBLIC_GA4_MEASUREMENT_ID",
      "NEXT_PUBLIC_SITE_URL",
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
    ]);
  });

  it("client components never read server secrets", () => {
    const secretNames = /process\.env\.(AUTH_SECRET|SESSION_SECRET|DATABASE_URL|DIRECT_URL|SUPABASE_SERVICE_ROLE_KEY|TURNSTILE_SECRET_KEY|RESEND_API_KEY|ADMIN_SETUP_TOKEN|ADMIN_BOOTSTRAP_PASSWORD)/;
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(e.name)) {
          const s = fs.readFileSync(p, "utf8");
          if (/^\s*["']use client["']/.test(s) && secretNames.test(s)) offenders.push(p);
        }
      }
    };
    walk(path.join(process.cwd(), "src"));
    expect(offenders).toEqual([]);
  });

  it("env files with real values are never committed", () => {
    const gi = read(".gitignore");
    expect(gi).toContain(".env");
    expect(gi).toContain("!.env.example");
  });
});
