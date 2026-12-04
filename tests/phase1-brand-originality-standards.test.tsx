import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { readMontolabEnv } from "@/lib/env-compat";
import { PROD_SESSION_COOKIE_NAME, DEV_SESSION_COOKIE_NAME } from "@/lib/auth/session-cookie";
import { HomeTeamPreview } from "@/components/sections/HomeTeamPreview";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";
import { GET as getRssXml } from "@/app/rss.xml/route";

function walkFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

describe("Phase 1 — Brand Migration, Naming Hygiene, Originality & Public Standards", () => {
  it("1. deletes brand-rebrand.ts and enforces zero neuros/soale/omniflow filenames across src, public, scripts, and tests", () => {
    const root = process.cwd();
    expect(fs.existsSync(path.join(root, "src/lib/brand-rebrand.ts"))).toBe(
      false
    );

    const checkedFiles = [
      ...walkFiles(path.join(root, "src")),
      ...walkFiles(path.join(root, "public")),
      ...walkFiles(path.join(root, "scripts")),
      ...walkFiles(path.join(root, "tests")),
    ].map((p) => path.relative(root, p));

    const forbiddenPathMatches = checkedFiles.filter((rel) =>
      /(neuros|soale|omniflow)/i.test(rel)
    );
    expect(forbiddenPathMatches).toEqual([]);
  });

  it("2. prioritizes MONTOLAB_* env vars and emits a single deprecation warning when falling back to legacy env vars", () => {
    const legacyKey = ["OMNI", "FLOW_TEST_COMPAT_VAR"].join("");
    const modernKey = "MONTOLAB_TEST_COMPAT_VAR";
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      delete process.env[modernKey];
      process.env[legacyKey] = "legacy-fallback-value";

      expect(readMontolabEnv("TEST_COMPAT_VAR")).toBe("legacy-fallback-value");
      expect(readMontolabEnv("TEST_COMPAT_VAR")).toBe("legacy-fallback-value");
      expect(warnSpy).toHaveBeenCalledTimes(1);

      process.env[modernKey] = "modern-primary-value";
      expect(readMontolabEnv("TEST_COMPAT_VAR")).toBe("modern-primary-value");
    } finally {
      delete process.env[modernKey];
      delete process.env[legacyKey];
      warnSpy.mockRestore();
    }
  });

  it("3. standardizes session cookies on __Host-montolab_session and seeds only Founder Ahmed Ansari with zero fake quotes", () => {
    expect(PROD_SESSION_COOKIE_NAME).toBe("__Host-montolab_session");
    expect(DEV_SESSION_COOKIE_NAME).toBe("montolab_session");

    const seed = createInitialSeedSnapshot();
    expect(seed.siteSettings.companyName).toBe("Montolab");
    expect(seed.testimonials).toHaveLength(0);
    expect(seed.teamMembers).toHaveLength(1);
    expect(seed.teamMembers[0]?.name).toBe("Ahmed Ansari");
    expect(seed.teamMembers[0]?.avatarUrl).toBeNull();

    // Renders Founder with clean AA monogram fallback when avatarUrl is null
    const founderHtml = renderToStaticMarkup(
      <HomeTeamPreview members={seed.teamMembers} variant="editorial-home" />
    );
    expect(founderHtml).toContain("Ahmed Ansari");
    expect(founderHtml).toContain(">AA<");
    expect(founderHtml).not.toContain("neuros-team");

    // Hides section completely if team DB is empty (never invents placeholder people)
    const emptyHtml = renderToStaticMarkup(
      <HomeTeamPreview members={[]} variant="editorial-home" />
    );
    expect(emptyHtml).toBe("");
  });

  it("4. serves valid RSS 2.0 XML at /rss.xml, ships ORIGINALITY_AUDIT.md & migration 0007, and enforces GPC consent controls", async () => {
    const root = process.cwd();
    expect(fs.existsSync(path.join(root, "docs/ORIGINALITY_AUDIT.md"))).toBe(
      true
    );
    expect(fs.existsSync(path.join(root, ".env.example"))).toBe(true);
    expect(
      fs.existsSync(
        path.join(
          root,
          "supabase/migrations/20261203120000_0007_montolab_brand_migration.sql"
        )
      )
    ).toBe(true);

    const rssRes = await getRssXml();
    expect(rssRes.status).toBe(200);
    expect(rssRes.headers.get("content-type")).toContain("application/rss+xml");
    const rssXml = await rssRes.text();
    expect(rssXml).toContain('<rss version="2.0"');

    const consentSrc = fs.readFileSync(
      path.join(root, "src/components/analytics/AnalyticsConsentManager.tsx"),
      "utf8"
    );
    expect(consentSrc).toContain("globalPrivacyControl");
    expect(consentSrc).toContain("Reject Non-Essential");
  });
});
