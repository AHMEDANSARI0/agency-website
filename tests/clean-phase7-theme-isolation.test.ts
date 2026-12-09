import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MONTOLAB_CLASSIC_LIGHT_PRESET_ID } from "@/features/themes/presets";
import { db } from "@/lib/database";
import {
  CURRENT_SEED_VERSION,
  createInitialSeedSnapshot,
} from "@/lib/database/seed-data";

describe("Phase 7 — Vitest DB Isolation & Dark-First Production Theme Seed Alignment", () => {
  it("1. strips ambient .env DATABASE_URL and isolates MONTOLAB_LOCAL_DB_PATH inside os.tmpdir()", () => {
    expect(process.env.DATABASE_URL).toBeUndefined();
    expect(process.env.MONTOLAB_LOCAL_DB_PATH).toBeTruthy();

    const resolvedLocalPath = path.resolve(
      process.env.MONTOLAB_LOCAL_DB_PATH as string
    );
    const resolvedTmpDir = path.resolve(os.tmpdir());
    const workspaceDefaultDb = path.resolve(
      process.cwd(),
      "data",
      "montolab-db.json"
    );

    expect(resolvedLocalPath.startsWith(resolvedTmpDir)).toBe(true);
    expect(resolvedLocalPath).not.toBe(workspaceDefaultDb);
  });

  it("2. removes legacy createSoaleProductionThemeSeed ('light') and persists upgraded kv_configs theme_config in PostgreSQL", () => {
    const dbIndexSrc = fs.readFileSync(
      path.join(process.cwd(), "src/lib/database/index.ts"),
      "utf8"
    );
    const dbRuntimeSrc = fs.readFileSync(
      path.join(process.cwd(), "src/lib/database/runtime.ts"),
      "utf8"
    );
    const dbConfigRepoSrc = fs.readFileSync(
      path.join(process.cwd(), "src/lib/database/repositories/config-repository.ts"),
      "utf8"
    );

    expect(dbIndexSrc + dbRuntimeSrc + dbConfigRepoSrc).not.toContain(
      "createSoaleProductionThemeSeed"
    );
    expect(dbRuntimeSrc).toContain("themeConfigUpgraded");
    expect(dbConfigRepoSrc).toContain("themeConfigUpgraded");
    expect(CURRENT_SEED_VERSION).toBeGreaterThanOrEqual(13);
  });

  // Phase 24.2: the owner reverted the Phase 24 dark default to Montolab Classic Light.
  it("3. deterministically resolves defaultMode === 'light' and montolab-classic-light out-of-the-box", async () => {
    const seed = createInitialSeedSnapshot();
    expect(seed.themeConfig.activePresetId).toBe(
      MONTOLAB_CLASSIC_LIGHT_PRESET_ID
    );
    expect(seed.themeConfig.defaultMode).toBe("light");

    const runtimeTheme = await db.getThemeConfig();
    expect(runtimeTheme.activePresetId).toBe(MONTOLAB_CLASSIC_LIGHT_PRESET_ID);
    expect(runtimeTheme.defaultMode).toBe("light");
  });
});
