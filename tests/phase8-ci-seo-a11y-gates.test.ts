import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as rules from "../scripts/quality/seo-rules.mjs";
import { readRouteSource } from "./helpers/inner-route-source";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

type Finding = { level: string; rule: string; message: string };
const goodPage = {
  path: "/pricing",
  status: 200,
  lang: "en",
  title: "Pricing — Montolab Automation",
  description: "Fixed-scope automation packages with clear deliverables, written scope and zero vendor lock-in.",
  canonical: "https://montolab.com/pricing",
  robots: "index, follow",
  h1Count: 1,
  ogTitle: "Pricing",
  ogDescription: "Fixed-scope packages",
  ogImage: "https://montolab.com/og.png",
  jsonLd: ['{"@context":"https://schema.org"}'],
};
const ruleIds = (list: Finding[]) => list.map((f) => `${f.level}:${f.rule}`);

describe("Phase 8 — SEO rules", () => {
  it("accepts a well-formed public page", () => {
    expect(rules.evaluatePageSeo(goodPage)).toEqual([]);
  });

  it("flags missing/invalid essentials as errors", () => {
    const ids = ruleIds(
      rules.evaluatePageSeo({
        ...goodPage,
        status: 500,
        lang: "",
        title: "",
        description: "",
        canonical: "/pricing",
        h1Count: 2,
        ogTitle: "",
        robots: "noindex",
        jsonLd: ["{broken"],
      })
    );
    for (const id of ["status", "html-lang", "title", "meta-description", "canonical", "h1", "og:title", "robots", "json-ld"]) {
      expect(ids).toContain(`error:${id}`);
    }
  });

  it("only warns on length / optional Open Graph issues", () => {
    const ids = ruleIds(rules.evaluatePageSeo({ ...goodPage, title: "Hi there you", description: "short", ogImage: "", ogDescription: "" }));
    expect(ids).toEqual(["warn:description-length", "warn:og:description", "warn:og:image"]);
  });

  it("requires noindex where expected (admin / previews)", () => {
    expect(ruleIds(rules.evaluatePageSeo({ ...goodPage, expectNoIndex: true }))).toEqual(["error:robots"]);
    expect(rules.evaluatePageSeo({ ...goodPage, robots: "noindex, nofollow", expectNoIndex: true })).toEqual([]);
  });

  it("detects duplicate titles across indexable pages", () => {
    const site = rules.evaluateSiteSeo([
      { ...goodPage, path: "/a" },
      { ...goodPage, path: "/b" },
      { ...goodPage, path: "/admin", expectNoIndex: true },
    ]);
    expect(ruleIds(site)).toEqual(["error:duplicate-title", "warn:duplicate-description"]);
    expect(site[0].message).toContain("/a, /b");
  });

  it("validates robots.txt and parses sitemap paths host-independently", () => {
    expect(rules.evaluateRobotsTxt(200, "User-agent: *\nAllow: /\nSitemap: https://montolab.com/sitemap.xml")).toEqual([]);
    expect(rules.evaluateRobotsTxt(200, "User-agent: *\nDisallow: /\n").length).toBe(2);
    expect(
      rules.sitemapPaths("<urlset><url><loc>https://montolab.com/</loc></url><url><loc> https://x.io/blog/a </loc></url><url><loc>https://montolab.com/</loc></url></urlset>")
    ).toEqual(["/", "/blog/a"]);
  });

  it("blocks only critical/serious axe violations", () => {
    const { blocking, advisory } = rules.classifyAxeViolations([
      { id: "a", impact: "critical" },
      { id: "b", impact: "serious" },
      { id: "c", impact: "moderate" },
      { id: "d", impact: "minor" },
    ]);
    expect(blocking.map((v: { id: string }) => v.id)).toEqual(["a", "b"]);
    expect(advisory.map((v: { id: string }) => v.id)).toEqual(["c", "d"]);
  });
});

describe("Phase 8 — CI workflow & scripts", () => {
  const wf = read(".github/workflows/ci.yml");
  const pkg = JSON.parse(read("package.json"));

  it("runs every quality gate in order", () => {
    const steps = ["npm ci", "npm audit --audit-level=moderate", "npm run preflight", "npm run typecheck", "npm run lint", "npm run test", "npm run build", "playwright-core install --with-deps chromium", "npm run audit:site"];
    let last = -1;
    for (const step of steps) {
      const at = wf.indexOf(step);
      expect(at, step).toBeGreaterThan(last);
      last = at;
    }
    expect(wf).toContain("pull_request:");
    expect(wf).toContain("permissions:\n  contents: read");
    expect(wf).toContain("node-version: 22");
  });

  it("keeps CI-only env out of the deploy job and makes deploy opt-in", () => {
    const [qualityJob, deployJob] = wf.split("\n  deploy:");
    expect(qualityJob).toContain('MONTOLAB_ALLOW_LOCAL_DEV_DB: "true"');
    expect(deployJob).not.toContain("MONTOLAB_ALLOW_LOCAL_DEV_DB");
    expect(deployJob).not.toContain("ci-only-not-a-secret");
    expect(wf.split("\njobs:")[0]).not.toContain("AUTH_SECRET");
    expect(deployJob).toContain("needs: quality");
    expect(deployJob).toContain("vars.MONTOLAB_DEPLOY_FROM_CI == 'true'");
    expect(deployJob).toMatch(/vercel@\d+\.\d+\.\d+/);
    expect(deployJob).not.toContain("vercel@latest");
  });

  it("exposes audit:site / verify:ci and pins the audit tooling", () => {
    expect(pkg.scripts["audit:site"]).toBe("node scripts/quality/site-audit.mjs");
    expect(pkg.scripts["verify:ci"]).toBe("npm run verify && npm run audit:site");
    expect(pkg.devDependencies["axe-core"]).toMatch(/^\d+\.\d+\.\d+$/);
    expect(pkg.devDependencies["playwright-core"]).toMatch(/^\d+\.\d+\.\d+$/);
    expect(read(".gitignore")).toContain("reports/");
  });
});

describe("Phase 8 — accessibility regressions fixed by the gate", () => {
  const walk = (dir: string): string[] =>
    fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.(tsx?|css)$/.test(e.name) ? [`${dir}/${e.name}`] : []
    );
  const sources = walk("src");

  it("never mixes a colour into an arbitrary gradient background (invalid CSS, drops the background)", () => {
    for (const rel of sources) {
      expect(read(rel), rel).not.toMatch(/bg-\[(?:radial|linear|conic)-gradient\([^\]\s"]*\),#[0-9a-fA-F]{3,8}\]/);
    }
    expect(readRouteSource("src/app/(website)/about/page.tsx")).toContain("bg-[#18181b] bg-[radial-gradient(");
  });

  it("pairs the primary button background with its label on dark surfaces", () => {
    const css = read("src/styles/mt-inner-pages.css");
    const block = css.slice(css.indexOf(".mt-dark-surface,\nhtml[data-theme=\"light\"] .mt-dark-surface"));
    const body = block.slice(0, block.indexOf("}"));
    expect(body).toContain("--mt-color-primary-fg: #111114;");
    expect(body).toContain("--mt-btn-primary-bg: #ffffff;");
  });

  it("uses the AA-safe coral for small coral text (icons may keep #e84c54)", () => {
    for (const rel of sources) {
      for (const line of read(rel).split("\n")) {
        if (line.includes("text-[#e84c54]")) expect(line, rel).toMatch(/<(CheckCircle2|ShieldCheck)\b/);
      }
    }
  });
});
