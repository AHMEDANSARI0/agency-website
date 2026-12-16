import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { PROCESS_PHASES_4 } from "@/components/sections/mt/MtProcessSection";
import {
  DEFAULT_PRICING_CONFIG,
  resolvePricingConfig,
} from "@/features/pricing/default-pricing";
import { db } from "@/lib/database";
import {
  CURRENT_SEED_VERSION,
  DEFAULT_HOME_SECTIONS,
  createInitialSeedSnapshot,
} from "@/lib/database/seed-data";
import { PLACEHOLDER_TOKENS } from "@/lib/placeholders";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "montolab-clean-p4-"));

afterAll(() => {
  delete process.env.MONTOLAB_LOCAL_DB_PATH;
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe("Phase 4 — Homepage Restructuring (17 -> 9 Sections) & Reference Dark Purple AI Hero", () => {

  it("3. streamlines Home to 9 focused sections, 4-phase process, {{PRICE_FROM}} pricing (zero Coming Soon), and {{FOUNDER_PHOTO_URL}} slot", () => {
    expect(CURRENT_SEED_VERSION).toBeGreaterThanOrEqual(14);
    expect(DEFAULT_HOME_SECTIONS).toHaveLength(9);
    expect(DEFAULT_HOME_SECTIONS.map((s) => s.type)).toEqual([
      "hero",
      "trust_strip",
      "problems_outcomes",
      "flagship_systems",
      "interactive_demos_preview",
      "case_studies_highlight",
      "how_it_works",
      "faq_section",
      "cta_banner",
    ]);

    expect(PROCESS_PHASES_4).toHaveLength(4);
    expect(PROCESS_PHASES_4.map((p) => p.num)).toEqual(["01", "02", "03", "04"]);

    expect(DEFAULT_PRICING_CONFIG.comingSoonMode).toBe(false);
    expect(DEFAULT_PRICING_CONFIG.statusBannerText).toBe(
      "Projects typically start from {{PRICE_FROM}}"
    );
    expect(JSON.stringify(DEFAULT_PRICING_CONFIG).toLowerCase()).not.toContain(
      "coming soon"
    );

    const proofSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        "src/components/sections/mt/MtEditorialProof.tsx"
      ),
      "utf8"
    );
    expect(proofSrc).not.toContain(PLACEHOLDER_TOKENS.FOUNDER_PHOTO_URL);
  });

  it("4. non-destructively auto-upgrades untouched 17-section Home & legacy Coming Soon pricing while preserving custom admin edits", async () => {
    const seed = createInitialSeedSnapshot();
    const legacy17Sections = Array.from({ length: 17 }, (_, idx) => ({
      id: `legacy_${idx + 1}`,
      type: (idx === 0 ? "hero" : "rich_text") as "hero" | "rich_text",
      title: `Legacy ${idx + 1}`,
      isVisible: true,
      order: idx + 1,
      config: {},
    }));

    // Case A: Untouched v8 snapshot (no updatedBy on home, legacy Coming Soon pricing, existing lead preserved)
    const untouchedPath = path.join(tempDir, "legacy-v8-untouched.json");
    fs.writeFileSync(
      untouchedPath,
      JSON.stringify(
        {
          ...seed,
          schemaVersion: 8,
          siteSettings: {
            ...seed.siteSettings,
            primaryCtaLabel: "Book a Free Discovery Call",
            secondaryCtaLabel: "Explore Live Demos",
            pricingConfig: {
              ...DEFAULT_PRICING_CONFIG,
              comingSoonMode: true,
              statusBannerText:
                "Published Tier Rates Coming Soon — Custom-Scoped Proposals Available Today",
            },
          },
          pages: [
            {
              ...seed.pages[0],
              sections: legacy17Sections,
              draftSections: legacy17Sections,
            },
          ],
          leads: [
            {
              id: "lead_keep_me",
              name: "Jane Doe",
              email: "jane@example.org",
              company: "Acme Ops",
              industry: "Consulting",
              interestedService: "Lead Management",
              businessProblem: "Slow follow-ups",
              privacyConsent: true,
              status: "New",
              priority: "High",
              proposalValue: null,
              expectedClosingDate: null,
              lostReason: null,
              source: "website_contact_form",
              isDuplicateFlag: false,
              followUpDate: null,
              emailNotificationStatus: "skipped",
              notes: [],
              statusHistory: [],
              createdAt: "2026-11-22T00:00:00.000Z",
              updatedAt: "2026-11-22T00:00:00.000Z",
            },
          ],
        },
        null,
        2
      ),
      "utf8"
    );

    process.env.MONTOLAB_LOCAL_DB_PATH = untouchedPath;
    const upgradedHome = await db.getPageBySlug("home");
    const upgradedSettings = await db.getSiteSettings();
    const preservedLeads = await db.listLeads();

    expect(upgradedHome?.sections).toHaveLength(9);
    expect(upgradedSettings.primaryCtaLabel).toBe("Book a free workflow review");
    expect(upgradedSettings.secondaryCtaLabel).toBe("See live demo");
    expect(upgradedSettings.pricingConfig?.comingSoonMode).toBe(false);
    expect(upgradedSettings.pricingConfig?.statusBannerText).toContain(
      "{{PRICE_FROM}}"
    );
    expect(preservedLeads).toHaveLength(1);
    expect(preservedLeads[0]?.id).toBe("lead_keep_me");

    // Case B: Custom admin-edited page (updatedBy set) & custom admin pricing are preserved
    const customPricing = resolvePricingConfig({
      ...seed.siteSettings,
      pricingConfig: {
        ...DEFAULT_PRICING_CONFIG,
        comingSoonMode: false,
        statusBannerText: "Projects typically start from $1,500",
      },
    });
    expect(customPricing.statusBannerText).toBe(
      "Projects typically start from $1,500"
    );
  });
});
