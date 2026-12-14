import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BUTTON_MIN_CONTRAST,
  buildThemeCssVariables,
  ensureReadableButtonPair,
  getContrastRatio,
  resolveButtonColors,
  sanitizeTokenSet,
} from "@/features/themes/color-utils";
import {
  MONTOLAB_CLASSIC_LIGHT_DARK,
  MONTOLAB_CLASSIC_LIGHT_LIGHT,
} from "@/features/themes/presets";
import { fitPageTitle, PAGE_TITLE_MAX } from "@/lib/seo/title";
import type { ThemeConfiguration, ThemeTokenSet } from "@/types/theme";
import { readRouteSource } from "./helpers/inner-route-source";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

function withButton(base: ThemeTokenSet, patch: Partial<ThemeTokenSet["components"]>): ThemeTokenSet {
  return { ...base, colors: { ...base.colors }, components: { ...base.components, ...patch } };
}

function configWith(light: ThemeTokenSet, dark: ThemeTokenSet = MONTOLAB_CLASSIC_LIGHT_DARK): Partial<ThemeConfiguration> {
  return { published: { light, dark } } as Partial<ThemeConfiguration>;
}

describe("Phase 28 — button contrast guard (axe color-contrast on every route)", () => {
  it("the saved coral is below AA with white text; the guard renders a close coral that passes", () => {
    expect(getContrastRatio("#FFFFFF", "#E84C54")!).toBeLessThan(BUTTON_MIN_CONTRAST);
    const fixed = ensureReadableButtonPair("#E84C54", "#FFFFFF");
    expect(fixed.adjusted).toBe(true);
    expect(fixed.bg).toBe("#D1444C");
    expect(fixed.text).toBe("#FFFFFF");
    expect(fixed.ratio!).toBeGreaterThanOrEqual(BUTTON_MIN_CONTRAST);
  });

  it("leaves readable pairs and translucent fills untouched", () => {
    expect(ensureReadableButtonPair("#7E22CE", "#FFFFFF")).toMatchObject({ bg: "#7E22CE", adjusted: false });
    expect(ensureReadableButtonPair("#FFFFFF", "#18181B")).toMatchObject({ bg: "#FFFFFF", adjusted: false });
    expect(ensureReadableButtonPair("transparent", "#111114")).toMatchObject({ bg: "transparent", adjusted: false });
    expect(ensureReadableButtonPair("rgba(0, 0, 0, 0.4)", "#FFFFFF").adjusted).toBe(false);
  });

  it("lightens the fill when the label is dark, and works for any colour the owner picks", () => {
    const darkText = ensureReadableButtonPair("#555555", "#111114");
    expect(darkText.ratio!).toBeGreaterThanOrEqual(BUTTON_MIN_CONTRAST);
    expect(getContrastRatio("#111114", darkText.bg)!).toBeGreaterThanOrEqual(BUTTON_MIN_CONTRAST);
    for (const bg of ["#FACC15", "#22C55E", "#06B6D4", "#F97316", "#EF2929", "#A3E635"]) {
      const r = ensureReadableButtonPair(bg, "#FFFFFF");
      expect(getContrastRatio(r.text, r.bg)!, bg).toBeGreaterThanOrEqual(BUTTON_MIN_CONTRAST);
    }
  });

  it("every filled button state of Classic Light (light + dark) passes 4.5:1", () => {
    for (const set of [MONTOLAB_CLASSIC_LIGHT_LIGHT, MONTOLAB_CLASSIC_LIGHT_DARK]) {
      const b = resolveButtonColors(set);
      expect(getContrastRatio(b.primaryText, b.primaryBg)!).toBeGreaterThanOrEqual(BUTTON_MIN_CONTRAST);
      expect(getContrastRatio(b.primaryHoverText, b.primaryHoverBg)!).toBeGreaterThanOrEqual(BUTTON_MIN_CONTRAST);
      expect(getContrastRatio(b.secondaryHoverText, b.secondaryHoverBg)!).toBeGreaterThanOrEqual(BUTTON_MIN_CONTRAST);
    }
  });

  it("a live theme that still stores #E84C54 is published as readable CSS (page, dark islands, brand vars)", () => {
    const css = buildThemeCssVariables(configWith(MONTOLAB_CLASSIC_LIGHT_LIGHT));
    expect(css).toContain("--mt-button-primary-bg: #D1444C;");
    expect(css).toContain("--mt-dark-island-button-primary-bg: #D1444C;");
    expect(css).toContain("--mt-brand-button-primary-bg: #D1444C;");
    expect(css).toContain("--mt-btn-primary-bg: #D1444C;");
    expect(css).not.toMatch(/--mt-button-primary-bg: #E84C54;/);
  });

  it("the owner can switch the guard off in Admin (stored as components.buttonContrastGuard)", () => {
    const off = withButton(MONTOLAB_CLASSIC_LIGHT_LIGHT, { buttonContrastGuard: false });
    expect(sanitizeTokenSet(off, MONTOLAB_CLASSIC_LIGHT_LIGHT).components.buttonContrastGuard).toBe(false);
    expect(resolveButtonColors(off).primaryBg).toBe("#E84C54");
    expect(buildThemeCssVariables(configWith(off))).toContain("--mt-button-primary-bg: #E84C54;");
    const junk = withButton(MONTOLAB_CLASSIC_LIGHT_LIGHT, { buttonContrastGuard: "no" as unknown as boolean });
    expect(sanitizeTokenSet(junk, MONTOLAB_CLASSIC_LIGHT_LIGHT).components.buttonContrastGuard).toBeUndefined();
  });

  it("a border that matched the hover fill follows the adjusted fill", () => {
    const set = withButton(MONTOLAB_CLASSIC_LIGHT_LIGHT, {
      secondaryButtonHoverBg: "#E84C54",
      secondaryButtonHoverText: "#FFFFFF",
      secondaryButtonHoverBorder: "#E84C54",
    });
    const b = resolveButtonColors(set);
    expect(b.secondaryHoverBg).toBe("#D1444C");
    expect(b.secondaryHoverBorder).toBe("#D1444C");
  });

  it("CSS fallbacks use the readable coral; Admin panel exposes the switch + ratios", () => {
    const css = read("src/styles/mt-buttons.css");
    expect(css).not.toMatch(/#E84C54/i);
    expect(css).toContain("#D1444C");
    const admin = read("src/features/admin/theme/ButtonThemeSettings.tsx");
    expect(admin).toContain("Keep button text readable");
    expect(admin).toContain("buttonContrastGuard = contrastGuard");
    expect(admin).toContain("applyButtonContrastGuard(stored)");
  });

  it("/team dark box opts into dark-island buttons; /demos active card has no faded text", () => {
    expect(readRouteSource("src/app/(website)/team/page.tsx")).toContain(
      'className="mt-button-on-dark rounded-2xl border border-line bg-[var(--mt-dark-island-surface)]'
    );
    expect(read("src/features/demos/InteractiveDemosHub.tsx")).not.toContain("opacity-85");
  });
});

describe("Phase 28 — page titles stay within 70 characters", () => {
  const userTitles = [
    "HVAC Contractor Solutions | Lead Follow-Up & Appointment Automation | Montolab",
    "HVAC Automation Insights | Lead Follow-Up & Service Operations | Montolab",
    "HVAC Automation FAQ | Missed Calls, Scheduling & Customer Messaging | Montolab",
  ];

  it("short titles keep the normal '| Montolab' template", () => {
    expect(fitPageTitle("Pricing & Written Scopes")).toEqual({
      title: "Pricing & Written Scopes",
      display: "Pricing & Written Scopes | Montolab",
      fit: "full",
    });
  });

  it("the three titles from the live audit fit by dropping only the brand (all keywords kept)", () => {
    const expected = [
      "HVAC Contractor Solutions | Lead Follow-Up & Appointment Automation",
      "HVAC Automation Insights | Lead Follow-Up & Service Operations",
      "HVAC Automation FAQ | Missed Calls, Scheduling & Customer Messaging",
    ];
    userTitles.forEach((t, i) => {
      const fitted = fitPageTitle(t, "Montolab");
      expect(fitted.fit).toBe("brand-dropped");
      expect(fitted.display).toBe(expected[i]);
      expect(fitted.title).toEqual({ absolute: expected[i] });
      expect(fitted.display.length).toBeLessThanOrEqual(PAGE_TITLE_MAX);
    });
  });

  it("very long titles drop trailing segments, then cut at a word boundary", () => {
    const seg = fitPageTitle(
      "Commercial HVAC Lead Management Automation Playbook | Missed Call Text Back and Dispatch | Montolab"
    );
    expect(seg.display.length).toBeLessThanOrEqual(PAGE_TITLE_MAX);
    expect(seg.display.startsWith("Commercial HVAC Lead Management Automation Playbook")).toBe(true);
    const words = fitPageTitle(
      "An extremely long single segment title about automating every part of an HVAC contractor's office workflow"
    );
    expect(words.fit).toBe("trimmed");
    expect(words.display.length).toBeLessThanOrEqual(PAGE_TITLE_MAX);
    expect(words.display).not.toMatch(/\s$/);
  });

  it("every title builder uses fitPageTitle; detail pages now have their own Open Graph + robots", () => {
    expect(read("src/lib/seo/static-route-metadata.ts")).toContain("fitPageTitle(rawTitle, brand)");
    expect(read("src/features/pages/custom-page-metadata.ts")).toContain("fitPageTitle(");
    const entry = read("src/lib/seo/entry-metadata.ts");
    expect(entry).toContain("fitPageTitle(");
    expect(entry).toContain("openGraph:");
    expect(entry).toContain("robots: { index: !noIndex, follow: !noIndex }");
    for (const f of ["blog", "case-studies", "services"]) {
      const src = read(`src/app/(website)/${f}/[slug]/page.tsx`);
      expect(src, f).toContain("buildEntryMetadata({");
      expect(src, f).not.toContain(".replace(/(?:\\s*[|—–\\-:]\\s*Montolab");
    }
    expect(read("src/features/seo/site-seo-inspector.ts")).toContain('id: "title_auto_shortened"');
  });
});

describe("Phase 28 — trimmed titles never end on a joiner word", () => {
  it("drops dangling 'and' / '&' / 'vs' after a word-boundary cut", () => {
    const t = fitPageTitle(
      "When to Use Deterministic Rules vs AI in Business Workflows and Operations Teams | Montolab Insights"
    );
    expect(t.display.length).toBeLessThanOrEqual(PAGE_TITLE_MAX);
    expect(t.display).not.toMatch(/\b(and|or|of|the|for|to|with|in|on|vs)$/i);
    expect(t.display).not.toMatch(/[&,|—–-]$/);
  });
});
