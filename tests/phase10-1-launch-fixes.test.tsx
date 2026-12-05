import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BrandMark } from "@/components/ui/BrandMark";
import { Badge } from "@/components/ui/Badge";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";

const root = process.cwd();
const read = (p: string) => fs.readFileSync(path.join(root, p), "utf8");

describe("Phase 10.1 — launch-check fixes found on owner content", () => {
  const originalDbPath = process.env.MONTOLAB_LOCAL_DB_PATH;
  afterEach(() => {
    if (originalDbPath === undefined) delete process.env.MONTOLAB_LOCAL_DB_PATH;
    else process.env.MONTOLAB_LOCAL_DB_PATH = originalDbPath;
    vi.resetModules();
  });

  it("1. home logo link has no aria-label that could hide visible text (WCAG 2.5.3) and is still named", () => {
    const seed = createInitialSeedSnapshot();
    const variants = [
      { ...seed.brandAssets },
      { ...seed.brandAssets, lightLogoUrl: null, darkLogoUrl: null },
      { ...seed.brandAssets, brandName: "Acme Ops", lightLogoUrl: null, darkLogoUrl: null },
    ];
    for (const brand of variants) {
      const html = renderToStaticMarkup(<BrandMark brand={brand} tone="light" />);
      expect(html).toContain('href="/"');
      expect(html).not.toMatch(/<a[^>]*aria-label=/);
      expect(html).toMatch(/<span class="sr-only">[^<]*home<\/span>/);
      expect(html).not.toMatch(/alt="[^"]+"/);
    }
    const custom = renderToStaticMarkup(
      <BrandMark brand={variants[2]} tone="light" />
    );
    expect(custom).toContain("Acme Ops</span>");
    expect(custom).toContain('<span class="sr-only"> home</span>');
    const standalone = renderToStaticMarkup(
      <BrandMark brand={seed.brandAssets} tone="light" asLink={false} />
    );
    expect(standalone).toContain('alt="');
    expect(standalone).not.toContain('alt=""');
  });

  it("2. accent badge text is readable for any Admin theme primary", () => {
    const html = renderToStaticMarkup(<Badge variant="accent">Tier A</Badge>);
    expect(html).toContain("mt-badge-accent-text");
    expect(html).not.toMatch(/\btext-primary\b/);
    const css = read("src/styles/globals.css");
    expect(css).toMatch(/\.mt-badge-accent-text\s*\{[^}]*color-mix\(in srgb, var\(--mt-color-primary\) 50%, var\(--mt-color-heading\)\)/);
  });

  it("3. public data cache is namespaced per build so stale entries never leak into a new build", () => {
    const cacheSrc = read("src/lib/cache/public-cache.ts");
    expect(cacheSrc).toContain('["montolab-public-v5", PUBLIC_CACHE_EPOCH, cacheKey]');
    expect(cacheSrc).toContain("process.env.MONTOLAB_CACHE_EPOCH");
    const config = read("next.config.ts");
    expect(config).toMatch(/env:\s*\{\s*MONTOLAB_CACHE_EPOCH:\s*process\.env\.MONTOLAB_CACHE_EPOCH \|\| String\(Date\.now\(\)\)/);
  });

  it("4. an unreadable local DB file is never overwritten with seed data", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mt-p101-"));
    const file = path.join(dir, "montolab-db.json");
    const broken = '{"schemaVersion": 18, "services": [ /* half-written';
    fs.writeFileSync(file, broken, "utf8");
    process.env.MONTOLAB_LOCAL_DB_PATH = file;
    vi.resetModules();
    const { readLocalSnapshot } = await import("@/lib/database/local-snapshot");
    const snap = readLocalSnapshot();
    expect(Array.isArray(snap.services)).toBe(true);
    expect(fs.readFileSync(file, "utf8")).toBe(broken);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("5. a valid owner DB file is read as-is (owner slugs, not seed slugs)", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mt-p101-"));
    const file = path.join(dir, "montolab-db.json");
    const snap = createInitialSeedSnapshot();
    snap.services = snap.services.filter((s) => s.slug === "workflow-automation");
    snap.services.push({ ...snap.services[0], id: "svc-hvac", slug: "hvac-dispatch-automation" });
    fs.writeFileSync(file, JSON.stringify(snap), "utf8");
    process.env.MONTOLAB_LOCAL_DB_PATH = file;
    vi.resetModules();
    const { readLocalSnapshot } = await import("@/lib/database/local-snapshot");
    expect(readLocalSnapshot().services.map((s) => s.slug).sort()).toEqual([
      "hvac-dispatch-automation",
      "workflow-automation",
    ]);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
