import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/server", () => ({
  requireAdminApiAuth: vi.fn(),
}));

import { requireAdminApiAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";
import { InteractiveDemosHub } from "@/features/demos/InteractiveDemosHub";
import { ThemeManagerClient } from "@/features/admin/ThemeManagerClient";
import {
  BUILT_IN_THEME_PRESETS,
  createDefaultThemeConfiguration,
} from "@/features/themes/presets";
import {
  GET as getThemeRoute,
  POST as postThemeRoute,
  PUT as putThemeRoute,
} from "@/app/api/admin/theme/route";

const ROOT = process.cwd();

function countLines(relPath: string): number {
  const full = path.join(ROOT, relPath);
  return fs.readFileSync(full, "utf8").split("\n").length;
}

function collectSourceFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectSourceFiles(full, acc);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      acc.push(path.relative(ROOT, full));
    }
  }
  return acc;
}

describe("Phase 3 — Modular Architecture & Monolith Decomposition", () => {
  let tmpDbPath = "";

  beforeEach(() => {
    tmpDbPath = path.join(
      os.tmpdir(),
      `montolab-phase3-${process.pid}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}.json`
    );
    process.env.MONTOLAB_LOCAL_DB_PATH = tmpDbPath;
    delete process.env.DATABASE_URL;

    const seed = createInitialSeedSnapshot();
    vi.mocked(requireAdminApiAuth).mockResolvedValue({
      ok: true,
      user: {
        id: "usr_phase3_admin",
        email: "admin@montolab.xyz",
        name: "Phase 3 Admin",
        role: "SUPER_ADMIN",
        isActive: true,
        mustChangePassword: false,
        sessionVersion: 1,
        passwordChangedAt: null,
        createdAt: new Date().toISOString(),
        lastLoginAt: null,
      },
      settings: seed.siteSettings,
    });
  });

  afterEach(() => {
    if (tmpDbPath && fs.existsSync(tmpDbPath)) {
      fs.rmSync(tmpDbPath, { force: true });
    }
    delete process.env.MONTOLAB_LOCAL_DB_PATH;
    vi.restoreAllMocks();
  });

  it("1. enforces strict file-size ceilings across database, API controllers, demo panels, and the entire src/ tree", () => {
    expect(countLines("src/lib/database/index.ts")).toBeLessThanOrEqual(120);
    expect(countLines("src/app/api/admin/theme/route.ts")).toBeLessThanOrEqual(
      120
    );
    expect(countLines("src/app/api/admin/cms/route.ts")).toBeLessThanOrEqual(
      420
    );
    expect(
      countLines("src/features/demos/InteractiveDemosHub.tsx")
    ).toBeLessThanOrEqual(550);

    const repoDir = path.join(ROOT, "src/lib/database/repositories");
    const repoFiles = fs
      .readdirSync(repoDir)
      .filter((f) => f.endsWith(".ts"))
      .sort();
    expect(repoFiles).toEqual([
      "backups-health-repository.ts",
      "catalog-repository.ts",
      "config-repository.ts",
      "crm-media-seo-repository.ts",
      "security-telemetry-repository.ts",
      "users-repository.ts",
    ]);
    for (const file of repoFiles) {
      const lines = countLines(
        path.join("src/lib/database/repositories", file)
      );
      expect(
        lines,
        `${file} exceeded 800-line repository ceiling`
      ).toBeLessThanOrEqual(800);
    }

    const demoPanelsDir = path.join(ROOT, "src/features/demos/panels");
    const panelFiles = fs
      .readdirSync(demoPanelsDir)
      .filter((f) => f.endsWith(".tsx"))
      .sort();
    expect(panelFiles).toEqual([
      "LeadQualificationPanel.tsx",
      "ReadinessAssessmentPanel.tsx",
      "SavingsCalculatorPanel.tsx",
      "SupportGeneratorPanel.tsx",
      "WorkflowBuilderPanel.tsx",
    ]);
    for (const file of panelFiles) {
      const lines = countLines(path.join("src/features/demos/panels", file));
      expect(
        lines,
        `${file} exceeded 380-line panel ceiling`
      ).toBeLessThanOrEqual(380);
    }

    // Global anti-monolith budget: zero TypeScript/React files anywhere in src/ exceed 1,500 lines
    for (const rel of collectSourceFiles(path.join(ROOT, "src"))) {
      expect(
        countLines(rel),
        `${rel} exceeded global 1,500-line monolith ceiling`
      ).toBeLessThanOrEqual(1500);
    }
  });

  it("2. preserves dynamic `this` binding across decomposed database repositories for cross-domain calls and Vitest spies", async () => {
    // Seed one media asset so listMediaAssets() proceeds past its empty-store
    // fast path into the cross-repository Promise.all fan-out below.
    await db.saveMediaAsset({
      id: "media_phase3_binding_probe",
      filename: "phase3-binding-probe.svg",
      originalName: "phase3-binding-probe.svg",
      mimeType: "image/svg+xml",
      sizeBytes: 1024,
      url: "/uploads/phase3-binding-probe.svg",
      storageProvider: "local",
      altText: "Phase 3 binding probe",
      category: "svg",
      uploadedBy: "usr_phase3_admin",
      usedIn: [],
      createdAt: new Date().toISOString(),
    });

    const spyBrand = vi.spyOn(db, "getBrandAssets");
    const spyPages = vi.spyOn(db, "listPages");

    const assets = await db.listMediaAssets();
    expect(spyBrand).toHaveBeenCalledTimes(1);
    expect(spyPages).toHaveBeenCalledTimes(1);
    expect(Array.isArray(assets)).toBe(true);
    expect(assets.some((a) => a.id === "media_phase3_binding_probe")).toBe(
      true
    );
  });

  it("3. executes decomposed Admin Theme PUT, Preset Apply, and Rollback end-to-end and aligns ThemeManagerClient contract", async () => {
    const themeClientSrc = fs.readFileSync(
      path.join(ROOT, "src/features/admin/ThemeManagerClient.tsx"),
      "utf8"
    );
    expect(themeClientSrc).not.toContain('action: "publish_theme"');
    expect(themeClientSrc).toContain('method: "PUT"');
    expect(themeClientSrc).toContain("json.themeConfig");

    const getRes = await getThemeRoute(
      new Request("https://montolab.xyz/api/admin/theme")
    );
    expect(getRes.status).toBe(200);
    const initialBody = (await getRes.json()) as {
      themeConfig: ReturnType<typeof createDefaultThemeConfiguration>;
    };

    const putRes = await putThemeRoute(
      new Request("https://montolab.xyz/api/admin/theme", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultMode: "dark",
          activePresetId: initialBody.themeConfig.activePresetId,
          designSystem: {
            ...initialBody.themeConfig.designSystem,
            animationIntensity: "minimal",
          },
          light: initialBody.themeConfig.draft.light,
          dark: initialBody.themeConfig.draft.dark,
          publish: true,
        }),
      })
    );
    expect(putRes.status).toBe(200);
    const putBody = (await putRes.json()) as {
      ok: boolean;
      themeConfig: ReturnType<typeof createDefaultThemeConfiguration>;
    };
    expect(putBody.ok).toBe(true);
    expect(putBody.themeConfig.designSystem?.animationIntensity).toBe(
      "minimal"
    );
    expect(putBody.themeConfig.previousPublished).toBeTruthy();

    const htmlWithRollback = renderToStaticMarkup(
      <ThemeManagerClient
        initialConfig={putBody.themeConfig}
        builtInPresets={BUILT_IN_THEME_PRESETS}
      />
    );
    expect(htmlWithRollback).toContain("Rollback Published");

    const rollbackRes = await postThemeRoute(
      new Request("https://montolab.xyz/api/admin/theme", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rollback" }),
      })
    );
    expect(rollbackRes.status).toBe(200);
    const rollbackBody = (await rollbackRes.json()) as {
      ok: boolean;
      themeConfig: ReturnType<typeof createDefaultThemeConfiguration>;
    };
    expect(rollbackBody.ok).toBe(true);
    expect(rollbackBody.themeConfig.previousPublished).toBeNull();
  });

  it("4. renders all 5 extracted InteractiveDemosHub simulator panels cleanly", () => {
    const p1 = renderToStaticMarkup(
      <InteractiveDemosHub initialTab="lead-qualification" />
    );
    expect(p1).toContain("Enquiry Scoring, SLA Routing &amp; Pre-Call Dossier");
    expect(p1).toContain("Export Brief (.txt)");
    expect(p1).toContain("Reset Inputs");

    const p2 = renderToStaticMarkup(
      <InteractiveDemosHub initialTab="support-generator" />
    );
    expect(p2).toContain(
      "Approved SOP Triage &amp; Human Escalation Guardrails"
    );

    const p3 = renderToStaticMarkup(
      <InteractiveDemosHub initialTab="workflow-builder" />
    );
    expect(p3).toContain("Pipeline &amp; Outage Resilience Simulator");

    const p4 = renderToStaticMarkup(
      <InteractiveDemosHub initialTab="savings-calculator" />
    );
    expect(p4).toContain("Tool 04 · Capacity &amp; Cost Model");

    const p5 = renderToStaticMarkup(
      <InteractiveDemosHub initialTab="readiness-assessment" />
    );
    expect(p5).toContain("Automation Readiness &amp; Pilot Roadmap");
  });
});
