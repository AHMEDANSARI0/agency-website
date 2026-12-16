import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { PRODUCTION_SITE_URL, resolveCanonicalSiteUrl } from "@/features/seo/json-ld";
import { stripAdminHintsFromMarkdown } from "@/lib/site/public-text";
import { parseSafeMarkdown } from "@/features/blog/markdown";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

describe("Phase 44.1 — production never uses localhost as the canonical site URL", () => {
  it("uses NEXT_PUBLIC_SITE_URL when it is set (www twin of Netlify primary respected)", () => {
    expect(resolveCanonicalSiteUrl({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://www.montolab.com/" })).toBe("https://www.montolab.com");
    expect(resolveCanonicalSiteUrl({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "www.montolab.com" })).toBe("https://www.montolab.com");
    expect(resolveCanonicalSiteUrl({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://montolab.com", URL: "https://www.montolab.com" })).toBe("https://www.montolab.com");
  });

  it("missing or localhost value in production -> Netlify primary domain, else the owner's address", () => {
    expect(resolveCanonicalSiteUrl({ NODE_ENV: "production" })).toBe(PRODUCTION_SITE_URL);
    expect(PRODUCTION_SITE_URL).toBe("https://www.montolab.com");
    expect(resolveCanonicalSiteUrl({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "http://localhost:3000" })).toBe(PRODUCTION_SITE_URL);
    expect(resolveCanonicalSiteUrl({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "", URL: "https://www.montolab.com" })).toBe("https://www.montolab.com");
    expect(resolveCanonicalSiteUrl({ NODE_ENV: "production", URL: "https://montolab-site.netlify.app" })).toBe(PRODUCTION_SITE_URL);
    expect(resolveCanonicalSiteUrl({ NODE_ENV: "production", URL: "http://localhost:8888" })).toBe(PRODUCTION_SITE_URL);
    expect(resolveCanonicalSiteUrl({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3313" })).toBe(PRODUCTION_SITE_URL);
  });

  it("development and tests keep localhost", () => {
    expect(resolveCanonicalSiteUrl({ NODE_ENV: "development" })).toBe("http://localhost:3000");
    expect(resolveCanonicalSiteUrl({ NODE_ENV: "test" })).toBe("http://localhost:3000");
    expect(resolveCanonicalSiteUrl({ NODE_ENV: "development", NEXT_PUBLIC_SITE_URL: "http://localhost:3313" })).toBe("http://localhost:3313");
  });
});

describe("Phase 44.1 — admin instructions are removed from owner Markdown blocks", () => {
  const md = [
    "### Start with the workflow",
    "Review the catalog below. Each service record can be updated in Admin → Storefront Studio → Content Library.",
    "",
    "### What we keep human-controlled",
    "- Dispatch stays with staff",
    "- Edit this in Admin -> Pages",
  ].join("\n");

  it("drops only the admin sentence; headings, paragraphs and lists stay", () => {
    const out = stripAdminHintsFromMarkdown(md);
    expect(out).not.toMatch(/Admin|Storefront Studio|Content Library/);
    expect(out).toContain("Review the catalog below.");
    expect(out).toContain("### What we keep human-controlled");
    expect(out).toContain("- Dispatch stays with staff");
    const blocks = parseSafeMarkdown(out);
    expect(blocks.filter((b) => b.type === "h3")).toHaveLength(2);
    expect(stripAdminHintsFromMarkdown("No hints here.\n\nSecond.")).toBe("No hints here.\n\nSecond.");
  });

  it("page text blocks and home rich text use it", () => {
    expect(read("src/components/sections/PageConversionBannerView.tsx")).toMatch(/parseSafeMarkdown\(stripAdminHintsFromMarkdown\(md\)\)/);
    expect(read("src/components/sections/home/HomeEditorialBlocks.tsx")).toMatch(/parseSafeMarkdown\(stripAdminHintsFromMarkdown\(markdown\)\)/);
  });
});
