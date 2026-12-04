import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  BUILT_IN_THEME_PRESETS,
  MONTOLAB_CREATIVE_AI_DUAL_PRESET,
  MONTOLAB_CREATIVE_AI_PRESET_ID,
} from "@/features/themes/presets";
import { evaluateThemeContrast } from "@/features/themes/color-utils";
import { getLiveSiteDiagnosticsReport } from "@/features/system/live-site-report";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { db } from "@/lib/database";
import { POST as postTelemetryError } from "@/app/api/telemetry/error/route";
import {
  GET as getLiveReportApi,
  POST as postLiveReportApi,
} from "@/app/api/admin/system/live-report/route";
import { POST as postAdminTheme } from "@/app/api/admin/theme/route";
import { GET as getSwCleanup } from "@/app/sw.js/route";
import nextConfig from "../next.config";

const ROOT = process.cwd();
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

describe("Phase 8 — Montolab Dual-Mode UI, Collapsible Admin Sidebar & Live Site Diagnostics", () => {
  let tmpDbFile = "";

  beforeEach(() => {
    tmpDbFile = path.join(
      os.tmpdir(),
      `montolab-phase8-${Date.now()}-${Math.random().toString(16).slice(2)}.json`
    );
    process.env.MONTOLAB_LOCAL_DB_PATH = tmpDbFile;
  });

  afterEach(() => {
    if (tmpDbFile && fs.existsSync(tmpDbFile)) {
      fs.unlinkSync(tmpDbFile);
    }
    delete process.env.MONTOLAB_LOCAL_DB_PATH;
  });

  it("registers Montolab Creative AI — Orbital Glow (Dark & Light) in Theme Content Library with zero WCAG AA contrast warnings", async () => {
    const preset = BUILT_IN_THEME_PRESETS.find(
      (p) => p.id === MONTOLAB_CREATIVE_AI_PRESET_ID
    );
    expect(preset).toBeDefined();
    expect(preset?.name).toContain("Montolab Creative AI");
    expect(MONTOLAB_CREATIVE_AI_DUAL_PRESET.dark.components.gradientFrom).toBe(
      "#FF7023"
    );
    expect(MONTOLAB_CREATIVE_AI_DUAL_PRESET.dark.components.gradientVia).toBe(
      "#BF4A91"
    );
    expect(MONTOLAB_CREATIVE_AI_DUAL_PRESET.dark.components.gradientTo).toBe(
      "#C823FF"
    );

    const darkWarnings = evaluateThemeContrast(
      "dark",
      MONTOLAB_CREATIVE_AI_DUAL_PRESET.dark
    );
    const lightWarnings = evaluateThemeContrast(
      "light",
      MONTOLAB_CREATIVE_AI_DUAL_PRESET.light
    );
    expect(darkWarnings).toHaveLength(0);
    expect(lightWarnings).toHaveLength(0);

    // Verify Admin Theme Content Library can apply & publish Montolab Creative AI preset
    const users = await db.listUsers();
    const superAdmin = users.find((u) => u.role === "SUPER_ADMIN")!;
    const token = await createSessionToken({
      id: superAdmin.id,
      email: superAdmin.email,
      name: superAdmin.name,
      role: superAdmin.role,
      isActive: true,
      mustChangePassword: false,
      sessionVersion: superAdmin.sessionVersion ?? 1,
      createdAt: superAdmin.createdAt,
    });

    const applyReq = new Request("http://localhost:3000/api/admin/theme", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Host: "localhost:3000",
        Origin: "http://localhost:3000",
        Cookie: `${SESSION_COOKIE_NAME}=${token}`,
      },
      body: JSON.stringify({
        action: "apply_preset",
        presetId: MONTOLAB_CREATIVE_AI_PRESET_ID,
        publish: true,
      }),
    });
    const res = await postAdminTheme(applyReq);
    expect(res.status).toBe(200);
    const updatedTheme = await db.getThemeConfig();
    expect(updatedTheme.activePresetId).toBe(MONTOLAB_CREATIVE_AI_PRESET_ID);
    expect(updatedTheme.published.dark.components.gradientFrom).toBe("#FF7023");
    expect(updatedTheme.published.light.colors.background).toBe("#FAF8F6");
  });

  it("removes the old orbital halo while retaining scroll choreography, mobile-safe deck rules, content and Navbar", () => {
    const css = readSrc("src/styles/globals.css");
    expect(css).toContain(".mt-hero-circle-wrapper");
    expect(css).toContain(".mt-gradient-circle");
    expect(css).toContain(".mt-core-circle");
    expect(css).toContain("background-color: var(--mt-color-bg)");
    expect(css).toContain("[data-scroll-card]");
    expect(css).toContain(".mt-sticky-deck-card");
    expect(css).toContain("@media (min-width: 1024px)");
    expect(css).toContain(".mt-horizon-card");
    expect(css).toContain(".mt-horizon-beam");

    const hero = readSrc("src/components/sections/PinnedHero.tsx");
    expect(hero).not.toContain("mt-hero-circle-wrapper");
    expect(hero).not.toContain("mt-core-circle");
    expect(hero).toContain("Automate the work.");
    expect(hero).toContain("Workflow command center");
    expect(hero).not.toContain("bg-[#0B0615]");

    const layout = readSrc("src/app/(website)/layout.tsx");
    expect(layout).toContain("Navbar");
    expect(layout).toContain("ScrollCardChoreography");
    expect(layout).toContain("ClientErrorMonitor");
  });

  it("upgrades AdminShell with collapsible desktop icon-rail, collapsible 4-group hierarchy, and global Live Site Report alerts", () => {
    const shell = readSrc("src/components/admin/AdminShell.tsx");
    expect(shell).toContain("montolab_admin_sidebar_collapsed");
    expect(shell).toContain("PanelLeftClose");
    expect(shell).toContain("PanelLeftOpen");
    expect(shell).toContain("w-[72px]");
    expect(shell).toContain("w-[260px]");
    expect(shell).toContain("/admin/diagnostics");
    expect(shell).toContain("Live Site Report");
    expect(shell).toContain("Live Site Error Alert:");
  });

  it("captures live visitor/route errors via telemetry API, surfaces them in Live Site Diagnostics Report, and allows Admin resolution with audit logging", async () => {
    const baseline = await getLiveSiteDiagnosticsReport();
    expect(baseline.criticalCount).toBe(0);
    expect(baseline.unresolvedIncidentCount).toBe(0);

    // Simulate a live client runtime crash on /pricing
    const errReq = new Request("http://localhost:3000/api/telemetry/error", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "198.51.100.88",
      },
      body: JSON.stringify({
        source: "client_runtime",
        severity: "critical",
        route: "/pricing",
        message: "TypeError: Failed to render custom workflow calculator",
      }),
    });
    const errRes = await postTelemetryError(errReq);
    expect(errRes.status).toBe(200);

    const afterCrash = await getLiveSiteDiagnosticsReport();
    expect(afterCrash.overallStatus).toBe("critical");
    expect(afterCrash.criticalCount).toBeGreaterThanOrEqual(1);
    expect(afterCrash.unresolvedIncidentCount).toBe(1);
    expect(afterCrash.topAlertTitle).toContain("unresolved runtime error");

    // Verify Admin summary endpoint + incident resolution endpoint
    const users = await db.listUsers();
    const superAdmin = users.find((u) => u.role === "SUPER_ADMIN")!;
    const token = await createSessionToken({
      id: superAdmin.id,
      email: superAdmin.email,
      name: superAdmin.name,
      role: superAdmin.role,
      isActive: true,
      mustChangePassword: false,
      sessionVersion: superAdmin.sessionVersion ?? 1,
      createdAt: superAdmin.createdAt,
    });

    const summaryRes = await getLiveReportApi(
      new Request(
        "http://localhost:3000/api/admin/system/live-report?summary=1",
        {
          headers: { Cookie: `${SESSION_COOKIE_NAME}=${token}` },
        }
      )
    );
    expect(summaryRes.status).toBe(200);
    const summaryJson = await summaryRes.json();
    expect(summaryJson.overallStatus).toBe("critical");
    expect(summaryJson.unresolvedIncidentCount).toBe(1);

    const incidentId = afterCrash.incidents[0]!.id;
    const resolveRes = await postLiveReportApi(
      new Request("http://localhost:3000/api/admin/system/live-report", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Host: "localhost:3000",
          Origin: "http://localhost:3000",
          Cookie: `${SESSION_COOKIE_NAME}=${token}`,
        },
        body: JSON.stringify({
          action: "resolve_incident",
          incidentId,
        }),
      })
    );
    expect(resolveRes.status).toBe(200);
    const resolvedPayload = await resolveRes.json();
    expect(resolvedPayload.report.unresolvedIncidentCount).toBe(0);
    expect(resolvedPayload.report.criticalCount).toBe(0);
  });

  it("prevents dev-mode /_next/static immutable cache poisoning and cleans rogue /sw.js workers", async () => {
    const headerRules = await nextConfig.headers!();
    const staticRule = headerRules.find(
      (r) => r.source === "/_next/static/:path*"
    );
    expect(staticRule).toBeDefined();
    const cc = staticRule!.headers.find((h) => h.key === "Cache-Control");
    // In non-production (`NODE_ENV !== "production"`), must NEVER set `immutable`
    expect(cc?.value).toContain("no-store");
    expect(cc?.value).not.toContain("immutable");

    const swRes = getSwCleanup();
    expect(swRes.status).toBe(200);
    expect(swRes.headers.get("Cache-Control")).toContain("no-store");
    const swText = await swRes.text();
    expect(swText).toContain("self.registration.unregister()");
  });
});
