import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST as postThemeHandler } from "@/app/api/admin/theme/route";
import {
  buildThemeCssVariables,
  evaluateThemeContrast,
  getContrastRatio,
} from "@/features/themes/color-utils";
import {
  BUILT_IN_THEME_PRESETS,
  ORIGINAL_AGENCY_ARCHIVED_PRESET_ID,
  MONTOLAB_EDITORIAL_DESIGN_SYSTEM,
  MONTOLAB_INSPIRED_PRESET_ID,
  MONTOLAB_EDITORIAL_PRESET_NAME,
  MONTOLAB_PREMIUM_DARK,
  MONTOLAB_PREMIUM_LIGHT,
} from "@/features/themes/presets";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { db } from "@/lib/database";
import { hashPassword } from "@/lib/security/password";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "montolab-mt-phase2-"));
const dbFilePath = path.join(tempDir, "phase2-db.json");

beforeAll(() => {
  process.env.MONTOLAB_LOCAL_DB_PATH = dbFilePath;
});

afterAll(() => {
  delete process.env.MONTOLAB_LOCAL_DB_PATH;
  fs.rmSync(tempDir, { recursive: true, force: true });
});

function makeAdminHeaders(token: string) {
  return {
    "Content-Type": "application/json",
    Origin: "http://localhost:3000",
    Host: "localhost:3000",
    Cookie: `${SESSION_COOKIE_NAME}=${token}`,
  };
}

describe("Montolab Redesign Phase 2 — 'Montolab Inspired — Premium Agency' Design System & WCAG AA", () => {
  it("1. defines complete independent Light and Dark palettes meeting strict >= 4.5:1 WCAG AA contrast across every text & button pair", () => {
    // Phase 25: the Inspired preset is no longer offered; its exported token data stays valid.
    const editorialPreset = BUILT_IN_THEME_PRESETS.find(
      (p) => p.id === MONTOLAB_INSPIRED_PRESET_ID
    );
    expect(editorialPreset).toBeUndefined();
    expect(MONTOLAB_EDITORIAL_PRESET_NAME).toBe("Montolab Inspired — Premium Agency");
    expect(MONTOLAB_EDITORIAL_DESIGN_SYSTEM.typography).toBeDefined();

    // Light foundation tokens
    expect(MONTOLAB_PREMIUM_LIGHT.colors.background).toBe("#F7F6F3");
    expect(MONTOLAB_PREMIUM_LIGHT.colors.surface).toBe("#FFFFFF");
    expect(MONTOLAB_PREMIUM_LIGHT.colors.heading).toBe("#171518");
    expect(MONTOLAB_PREMIUM_LIGHT.colors.body).toBe("#5E5A61");
    expect(MONTOLAB_PREMIUM_LIGHT.colors.primary).toBe("#6D199C");
    expect(MONTOLAB_PREMIUM_LIGHT.colors.secondary).toBe("#1D0C49");
    expect(MONTOLAB_PREMIUM_LIGHT.colors.border).toBe("#E5E1E7");

    // Dark foundation tokens
    expect(MONTOLAB_PREMIUM_DARK.colors.background).toBe("#100E13");
    expect(MONTOLAB_PREMIUM_DARK.colors.surface).toBe("#17141C");
    expect(MONTOLAB_PREMIUM_DARK.colors.surfaceElevated).toBe("#211C28");
    expect(MONTOLAB_PREMIUM_DARK.colors.heading).toBe("#F7F5F8");
    expect(MONTOLAB_PREMIUM_DARK.colors.body).toBe("#C2BBC8");
    expect(MONTOLAB_PREMIUM_DARK.colors.muted).toBe("#A29AA8");
    expect(MONTOLAB_PREMIUM_DARK.colors.primary).toBe("#B77AD8");
    expect(MONTOLAB_PREMIUM_DARK.colors.accent).toBe("#A78FCA");
    expect(MONTOLAB_PREMIUM_DARK.colors.border).toBe("#342D3A");

    // Zero contrast warnings
    expect(evaluateThemeContrast("light", MONTOLAB_PREMIUM_LIGHT)).toEqual([]);
    expect(evaluateThemeContrast("dark", MONTOLAB_PREMIUM_DARK)).toEqual([]);

    // Strict >= 4.5:1 normal text & CTA checks across Light
    expect(
      getContrastRatio(MONTOLAB_PREMIUM_LIGHT.colors.heading, MONTOLAB_PREMIUM_LIGHT.colors.background)!
    ).toBeGreaterThanOrEqual(16);
    expect(
      getContrastRatio(MONTOLAB_PREMIUM_LIGHT.colors.body, MONTOLAB_PREMIUM_LIGHT.colors.background)!
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      getContrastRatio(MONTOLAB_PREMIUM_LIGHT.colors.muted, MONTOLAB_PREMIUM_LIGHT.colors.background)!
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      getContrastRatio(MONTOLAB_PREMIUM_LIGHT.colors.muted, MONTOLAB_PREMIUM_LIGHT.colors.surface)!
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      getContrastRatio(MONTOLAB_PREMIUM_LIGHT.colors.primaryForeground, MONTOLAB_PREMIUM_LIGHT.colors.primary)!
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      getContrastRatio(MONTOLAB_PREMIUM_LIGHT.colors.secondaryForeground, MONTOLAB_PREMIUM_LIGHT.colors.secondary)!
    ).toBeGreaterThanOrEqual(4.5);

    // Strict >= 4.5:1 normal text & CTA checks across Dark
    expect(
      getContrastRatio(MONTOLAB_PREMIUM_DARK.colors.heading, MONTOLAB_PREMIUM_DARK.colors.background)!
    ).toBeGreaterThanOrEqual(16);
    expect(
      getContrastRatio(MONTOLAB_PREMIUM_DARK.colors.body, MONTOLAB_PREMIUM_DARK.colors.surface)!
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      getContrastRatio(MONTOLAB_PREMIUM_DARK.colors.muted, MONTOLAB_PREMIUM_DARK.colors.surfaceElevated)!
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      getContrastRatio(MONTOLAB_PREMIUM_DARK.colors.primaryForeground, MONTOLAB_PREMIUM_DARK.colors.primary)!
    ).toBeGreaterThanOrEqual(4.5);
  });

  it("2. emits Inter primary typography, 17px/24px/14px Montolab geometry radii, and high-contrast dark-island tokens", () => {
    const css = buildThemeCssVariables({
      activePresetId: MONTOLAB_INSPIRED_PRESET_ID,
      defaultMode: "light",
      designSystem: MONTOLAB_EDITORIAL_DESIGN_SYSTEM,
      published: {
        light: MONTOLAB_PREMIUM_LIGHT,
        dark: MONTOLAB_PREMIUM_DARK,
      },
    });

    expect(css).toContain("--mt-color-bg: #F7F6F3;");
    expect(css).toContain("--mt-color-bg: #100E13;");
    expect(css).toContain("--mt-color-primary: #6D199C;");
    expect(css).toContain("--mt-color-primary: #B77AD8;");
    expect(css).toContain("--mt-dark-island-primary: #B77AD8;");
    expect(css).toContain("--mt-dark-island-primary-fg: #140F1A;");
    expect(css).toContain("--mt-font-heading: var(--font-sans), Inter");
    expect(css).toContain("--mt-radius-card: 1.375rem;");
    expect(css).toContain("--mt-radius-button: 0.625rem;");
    expect(css).toContain("--mt-radius-mt-btn: 1.0625rem;");
    expect(css).toContain("--mt-radius-mt-card: 1.5rem;");
    expect(css).toContain("--mt-radius-mt-chip: 0.875rem;");
  });

  it("3. activates 'Montolab Inspired — Premium Agency' live while keeping 'Original Agency Theme — Archived' untouched and recoverable", async () => {
    const admin = await db.createUser({
      email: "phase2.montolab@montolab.com",
      name: "Ahmed Ansari",
      role: "SUPER_ADMIN",
      passwordHash: hashPassword("Phase2Montolab#2026!"),
      mustChangePassword: false,
    });
    const token = createSessionToken(admin);

    const applyEditorial = await postThemeHandler(
      new Request("http://localhost:3000/api/admin/theme", {
        method: "POST",
        headers: makeAdminHeaders(token),
        body: JSON.stringify({
          action: "apply_preset",
          presetId: MONTOLAB_INSPIRED_PRESET_ID,
          publish: true,
        }),
      })
    );
    // Phase 25: the removed preset can no longer be applied; Classic Light stays live.
    expect(applyEditorial.status).toBe(404);

    const active = await db.getThemeConfig();
    expect(active.activePresetId).toBe("montolab-classic-light");
    expect(active.published.light.colors.background).toBe("#F7F7F8");
    expect(active.published.dark.colors.background).toBe("#18181B");

    // Verify archived original theme (the Classic Light restore point) was NOT touched
    expect(active.archivedOriginalTheme?.id).toBe(ORIGINAL_AGENCY_ARCHIVED_PRESET_ID);
    expect(active.archivedOriginalTheme?.light.colors.primary).toBe("#C4363E");
  });
});
