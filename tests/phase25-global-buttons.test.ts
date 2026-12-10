import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PUT as putThemeHandler } from "@/app/api/admin/theme/route";
import { buildThemeCssVariables } from "@/features/themes/color-utils";
import {
  BUILT_IN_THEME_PRESETS,
  createDefaultThemeConfiguration,
  normalizeStoredThemeConfig,
} from "@/features/themes/presets";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { db } from "@/lib/database";
import { hashPassword } from "@/lib/security/password";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "montolab-phase25-"));
const dbFilePath = path.join(tempDir, "phase25-db.json");
const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");

beforeAll(() => {
  delete process.env.DATABASE_URL;
  process.env.MONTOLAB_LOCAL_DB_PATH = dbFilePath;
});

afterAll(() => {
  delete process.env.MONTOLAB_LOCAL_DB_PATH;
  fs.rmSync(tempDir, { recursive: true, force: true });
});

function headers(token: string) {
  return {
    "Content-Type": "application/json",
    Origin: "http://localhost:3000",
    Host: "localhost:3000",
    "x-forwarded-for": "10.25.0.1",
    Cookie: `${SESSION_COOKIE_NAME}=${token}`,
  };
}

describe("Phase 25 — light default, single theme, Shopify-style global buttons", () => {
  it("ships only Montolab Classic Light, light by default, with coral primary / dark hover button tokens", () => {
    expect(BUILT_IN_THEME_PRESETS.map((p) => p.id)).toEqual(["montolab-classic-light"]);
    const cfg = createDefaultThemeConfiguration();
    expect(cfg.defaultMode).toBe("light");
    expect(cfg.themeGeneration).toBe(25);
    const css = buildThemeCssVariables(cfg);
    expect(css).toContain("--mt-button-primary-bg: #D1444C;"); // Phase 28: stored #E84C54 is rendered as the AA-readable shade (contrast guard).
    expect(css).toContain("--mt-button-primary-hover-bg: #1E1E1E;");
    expect(css).toContain("--mt-button-secondary-hover-bg: #1E1E1E;");
    expect(css).toContain("--mt-dark-island-button-primary-bg:");
  });

  it("retires any theme saved before Phase 25 (e.g. the old dark default) exactly once", () => {
    const old = { ...createDefaultThemeConfiguration(), defaultMode: "dark" as const, updatedBy: "owner@montolab.com" };
    delete (old as { themeGeneration?: number }).themeGeneration;
    const migrated = normalizeStoredThemeConfig(old);
    expect(migrated.upgraded).toBe(true);
    expect(migrated.config.defaultMode).toBe("light");
    const kept = normalizeStoredThemeConfig({ ...migrated.config, updatedBy: "owner@montolab.com" });
    expect(kept.upgraded).toBe(false);
  });

  it("one primary colour + one hover colour drive every button; drafts stay private until published", async () => {
    const admin = await db.createUser({
      email: "phase25.buttons@montolab.com",
      name: "Ahmed Ansari",
      role: "SUPER_ADMIN",
      passwordHash: hashPassword("Phase25Buttons#2026!"),
      mustChangePassword: false,
    });
    const token = createSessionToken(admin);
    const current = await db.getThemeConfig();
    const light = structuredClone(current.draft.light);
    light.components.primaryButtonBg = "#2255AA";
    light.components.primaryButtonHoverBg = "#112233";
    light.components.secondaryButtonHoverBg = "#112233";
    const body = (publish: boolean) =>
      JSON.stringify({
        defaultMode: "light",
        activePresetId: current.activePresetId,
        light,
        dark: current.draft.dark,
        publish,
      });

    const draftRes = await putThemeHandler(
      new Request("http://localhost:3000/api/admin/theme", { method: "PUT", headers: headers(token), body: body(false) })
    );
    expect(draftRes.status).toBe(200);
    const afterDraft = await db.getThemeConfig();
    expect(afterDraft.draft.light.components.primaryButtonBg).toBe("#2255AA");
    expect(afterDraft.themeGeneration).toBe(25);
    expect(buildThemeCssVariables(afterDraft)).toContain("--mt-button-primary-bg: #D1444C;"); // Phase 28: stored #E84C54 is rendered as the AA-readable shade (contrast guard).

    const pubRes = await putThemeHandler(
      new Request("http://localhost:3000/api/admin/theme", { method: "PUT", headers: headers(token), body: body(true) })
    );
    expect(pubRes.status).toBe(200);
    const live = buildThemeCssVariables(await db.getThemeConfig());
    expect(live).toContain("--mt-button-primary-bg: #2255AA;");
    expect(live).toContain("--mt-button-primary-hover-bg: #112233;");
    expect(live).toContain("--mt-button-secondary-hover-bg: #112233;");
    // dark sections (image headers, footer) use the same primary fill as the page
    expect(live).toContain("--mt-dark-island-button-primary-bg: #2255AA;");
  });

  it("styles every button type from the shared variables with one identical hover motion", () => {
    const css = read("src/styles/mt-buttons.css");
    expect(css).toContain("var(--mt-button-primary-bg");
    expect(css).toContain("var(--mt-button-primary-hover-bg");
    expect(css).toContain("var(--mt-button-secondary-border");
    expect(css).toContain("var(--mt-button-secondary-hover-bg");
    expect(read("src/app/layout.tsx")).toContain("mt-buttons.css");
    const admin = read("src/features/admin/ThemeManagerClient.tsx");
    expect(admin).toContain("<ButtonThemeSettings");
    expect(read("src/features/admin/theme/ButtonThemeSettings.tsx")).toContain('id="theme-buttons"');
  });
});
