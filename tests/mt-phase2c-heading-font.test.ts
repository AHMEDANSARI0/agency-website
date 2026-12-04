import { afterEach, describe, expect, it, vi } from "vitest";
import { PUT, POST } from "@/app/api/admin/theme/route";
import { requireAdminApiAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";
import { buildThemeCssVariables, sanitizeDesignSystemTokens } from "@/features/themes/color-utils";
import { createDefaultThemeConfiguration } from "@/features/themes/presets";
import type { ThemeConfiguration, ThemeDesignTokens } from "@/types/theme";

vi.mock("@/lib/auth/server", () => ({ requireAdminApiAuth: vi.fn() }));
vi.mock("@/lib/cache/public-cache", () => ({ revalidateAllPublicContent: vi.fn() }));
afterEach(() => vi.restoreAllMocks());
const req = (method: string, data: unknown) => new Request("http://localhost/api/admin/theme", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
function fixture() {
  let stored = createDefaultThemeConfiguration();
  vi.mocked(requireAdminApiAuth).mockResolvedValue({ ok: true, user: { id: "test", email: "test@example.invalid", role: "SUPER_ADMIN" } } as never);
  vi.spyOn(db, "getThemeConfig").mockImplementation(async () => structuredClone(stored));
  vi.spyOn(db, "saveThemeConfig").mockImplementation(async (next) => { stored = structuredClone(next); return structuredClone(next); });
  vi.spyOn(db, "recordAuditLog").mockResolvedValue(undefined as never);
  return { get: () => stored };
}
function payload(config: ThemeConfiguration, font: unknown, publish = false) {
  return { defaultMode: config.defaultMode, activePresetId: config.activePresetId, designSystem: { ...config.designSystem, headingFont: font }, light: config.draft.light, dark: config.draft.dark, overrides: {}, publish };
}
describe("Phase 2C heading font control", () => {
  it("preserves exact prior CSS for legacy settings and follows the typography preset", () => {
    const config = createDefaultThemeConfiguration();
    const oldCss = buildThemeCssVariables(config);
    expect(buildThemeCssVariables({ ...config, designSystem: { ...config.designSystem!, headingFont: "preset" } })).toBe(oldCss);
  });
  it("allows only known font choices and emits fixed safe CSS", () => {
    expect(sanitizeDesignSystemTokens({ headingFont: "display" }).headingFont).toBe("display");
    expect(sanitizeDesignSystemTokens({ headingFont: "x; color:red" as ThemeDesignTokens["headingFont"] }).headingFont).toBeUndefined();
    for (const [font, expected] of [["display", "var(--font-display)"], ["sans", "var(--font-sans)"], ["system", "system-ui"]] as const) {
      const config = createDefaultThemeConfiguration();
      config.designSystem = { ...config.designSystem!, headingFont: font };
      expect(buildThemeCssVariables(config)).toContain(`--mt-font-heading: ${expected}`);
    }
  });
  it("keeps draft private, publishes and rolls the selection back", async () => {
    const f = fixture();
    const before = structuredClone(f.get());
    const original = buildThemeCssVariables(before);
    expect((await PUT(req("PUT", payload(before, "system")))).status).toBe(200);
    expect(f.get().designSystem?.headingFont).toBe("system");
    expect(f.get().draft.designSystem?.headingFont).toBe("system");
    expect(buildThemeCssVariables(f.get())).toBe(original);
    const preview = buildThemeCssVariables({ published: f.get().draft, designSystem: f.get().designSystem });
    expect(preview).toContain("--mt-font-heading: system-ui");
    expect((await PUT(req("PUT", payload(f.get(), "system", true)))).status).toBe(200);
    expect(f.get().publishedRender?.designSystem?.headingFont).toBe("system");
    expect(buildThemeCssVariables(f.get())).toContain("--mt-font-heading: system-ui");
    expect((await POST(req("POST", { action: "rollback" }))).status).toBe(200);
    expect(buildThemeCssVariables(f.get())).toBe(original);
  });
  it("rejects unlisted values without saving", async () => {
    const f = fixture();
    const save = vi.mocked(db.saveThemeConfig);
    expect((await PUT(req("PUT", payload(f.get(), "x; color:red")))).status).toBe(400);
    expect(save).not.toHaveBeenCalled();
  });
  it("rejects unauthorized updates", async () => {
    const f = fixture();
    vi.mocked(requireAdminApiAuth).mockResolvedValueOnce({ ok: false, response: new Response(null, { status: 403 }) } as never);
    expect((await PUT(req("PUT", payload(f.get(), "sans")))).status).toBe(403);
    expect(vi.mocked(db.saveThemeConfig)).not.toHaveBeenCalled();
  });
});
