import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildThemeCssVariables,
  headingAnimationVars,
  sanitizeDesignSystemTokens,
} from "@/features/themes/color-utils";
import { designSystemSchema } from "@/features/themes/admin-theme-schemas";
import { readRouteSource } from "./helpers/inner-route-source";

delete process.env.DATABASE_URL;

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const vars = (list: Array<[string, string]>) => Object.fromEntries(list);

describe("Phase 20 — site polish", () => {
  it("heading animation is an admin setting that becomes CSS variables", () => {
    expect(vars(headingAnimationVars(undefined, undefined))["--mt-wave-y"]).toBe("114%");
    const fade = vars(headingAnimationVars("fade", "fast"));
    expect(fade["--mt-wave-y"]).toBe("0%");
    expect(fade["--mt-wave-step"]).toBe("8ms");
    const off = vars(headingAnimationVars("none", "slow"));
    expect(off["--mt-wave-o"]).toBe("1");
    expect(off["--mt-wave-dur"]).toBe("0ms");
    const rise = vars(headingAnimationVars("rise", "normal"));
    expect(rise["--mt-wave-step"]).toBe("0ms");

    const ds = sanitizeDesignSystemTokens({ headingAnimation: "fade", headingAnimationSpeed: "slow" });
    expect(ds.headingAnimation).toBe("fade");
    expect(sanitizeDesignSystemTokens({ headingAnimation: "bogus" as never }).headingAnimation).toBeUndefined();
    expect(designSystemSchema.safeParse({ headingAnimation: "wave", headingAnimationSpeed: "fast" }).success).toBe(true);
    expect(designSystemSchema.safeParse({ headingAnimation: "spin" }).success).toBe(false);

    const css = JSON.stringify(buildThemeCssVariables({ designSystem: ds } as never));
    expect(css).toContain("--mt-wave-step");
  });

  it("wave CSS reads the admin variables and the admin panel exposes the control", () => {
    const wave = read("src/styles/home-sections.css");
    expect(wave).toContain("var(--mt-wave-y, 114%)");
    expect(wave).toContain("var(--mt-wave-step, 10ms)");
    const panel = read("src/features/admin/theme/HeadingMotionControls.tsx");
    expect(panel).toContain("Heading text animation");
    expect(panel).toContain("headingAnimationSpeed");
    expect(read("src/features/admin/ThemeManagerClient.tsx")).toContain("<HeadingMotionControls");
  });

  it("plain headings on inner pages now use the letter wave", () => {
    for (const file of [
      "src/app/(website)/faq/page.tsx",
      "src/app/(website)/contact/page.tsx",
      "src/components/sections/mt/MtWorkShowcase.tsx",
      "src/components/sections/mt/MtServicesShowcase.tsx",
    ]) {
      expect(readRouteSource(file)).toContain("<WaveText text=");
    }
  });

  it("new home header: transparent over the hero, slides in after it and out on return", () => {
    const hook = read("src/components/layout/useHeroOverlayNav.ts");
    expect(hook).toContain(".nx-home .nx-hero");
    expect(hook).toContain('"leaving"');
    expect(read("src/components/layout/Navbar.tsx")).toContain("useHeroOverlayNav(headerRef, pathname)");
    const css = read("src/styles/home-neural.css");
    expect(css).toContain("@keyframes nx-nav-in");
    expect(css).toContain("@keyframes nx-nav-out");
    expect(css).toContain('[data-hero-nav="top"] .of-floating-bar');
  });

  it("footer columns share one grid rhythm and the about block has no empty first column", () => {
    const footer = read("src/components/layout/Footer.tsx");
    expect(footer).toContain("mt-footer-cols");
    // Phase 47: + the optional Resources column (4 plain columns).
    expect(footer.match(/className="mt-footer-col"/g)?.length).toBe(4);
    expect(read("src/styles/mt-footer.css")).toContain(".mt-footer-cols > .mt-footer-pair { display: contents; }");
    expect(read("src/styles/home-neural.css")).toContain(".nx-about-copy { grid-column: 1; }");
  });
});
