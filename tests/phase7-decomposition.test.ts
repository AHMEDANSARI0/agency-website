import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildLeadTimeline,
  filterLeads,
  isFollowUpOverdue,
  leadSourceOf,
  parseProposalValue,
} from "@/features/admin/leads/lead-pipeline";
import {
  CLEAN_HOME_9_SECTIONS,
  SECTION_CATALOG,
} from "@/features/admin/PageBuilderClient";
import { DEFAULT_HOME_SECTIONS } from "@/lib/database/seed-data";
import type { LeadRecord } from "@/types/content";

const root = process.cwd();
const lines = (rel: string) =>
  fs.readFileSync(path.join(root, rel), "utf8").split("\n").length;
const listDir = (rel: string) =>
  fs
    .readdirSync(path.join(root, rel))
    .filter((f) => /\.(ts|tsx)$/.test(f))
    .map((f) => `${rel}/${f}`);

describe("Phase 7 — large file decomposition", () => {
  it("keeps the former monoliths within their new line budgets", () => {
    expect(lines("src/app/(website)/page.tsx")).toBeLessThanOrEqual(760);
    expect(lines("src/features/admin/PageBuilderClient.tsx")).toBeLessThanOrEqual(700);
    expect(lines("src/features/admin/SiteSettingsClient.tsx")).toBeLessThanOrEqual(700);
    expect(lines("src/features/admin/LeadsCrmClient.tsx")).toBeLessThanOrEqual(700);
  });

  it("keeps every extracted module small (≤500 lines)", () => {
    const modules = [
      ...listDir("src/features/admin/leads"),
      ...listDir("src/features/admin/site-settings"),
      "src/features/admin/page-builder/AddSectionDrawer.tsx",
      "src/features/admin/page-builder/SectionInlineEditor.tsx",
      "src/features/admin/page-builder/SectionRowHeader.tsx",
      "src/features/admin/page-builder/StudioCanvasPanel.tsx",
      "src/features/admin/page-builder/StudioFeedbackBanner.tsx",
      "src/features/admin/page-builder/StudioSidebarTabs.tsx",
      "src/features/admin/page-builder/StudioViewControls.tsx",
      "src/features/admin/page-builder/section-catalog.ts",
      "src/features/admin/page-builder/section-operations.ts",
      "src/features/admin/page-builder/studio-routes.ts",
      "src/features/home/home-content.ts",
      "src/features/home/home-metadata.ts",
      "src/features/home/home-section-props.ts",
      "src/features/home/home-static-content.ts",
      "src/components/sections/home/HomeEditorialBlocks.tsx",
    ];
    expect(modules.length).toBeGreaterThanOrEqual(25);
    for (const rel of modules) {
      expect(lines(rel), rel).toBeLessThanOrEqual(500);
    }
  });

  it("still exposes the page-builder catalog through PageBuilderClient", () => {
    expect(CLEAN_HOME_9_SECTIONS).toEqual(DEFAULT_HOME_SECTIONS);
    expect(SECTION_CATALOG.slice(0, 9).map((c) => c.type)).toEqual(
      DEFAULT_HOME_SECTIONS.map((s) => s.type)
    );
  });
});

describe("Phase 7 — extracted lead pipeline helpers", () => {
  const base = {
    company: "Acme",
    industry: "Clinic",
    interestedService: "AI Support",
    businessProblem: "Slow replies",
    privacyConsent: true,
    isDuplicateFlag: false,
    followUpDate: null,
    emailNotificationStatus: "sent",
    notes: [],
    statusHistory: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  } as const;
  const leads = [
    { ...base, id: "a", name: "Ann", email: "ann@x.io", status: "New", source: "", priority: "High" },
    { ...base, id: "b", name: "Bob", email: "bob@x.io", status: "Won", source: "linkedin", isDuplicateFlag: true, followUpDate: "2020-01-01" },
    { ...base, id: "c", name: "Cy", email: "cy@x.io", status: "Qualified", source: " referral ", followUpDate: "2020-01-01" },
  ] as unknown as LeadRecord[];
  const all = { searchQuery: "", statusFilter: "ALL", priorityFilter: "ALL", sourceFilter: "ALL", duplicatesOnly: false, followUpOnly: false } as const;

  it("normalises sources and filters exactly like the original inline logic", () => {
    expect(leads.map(leadSourceOf)).toEqual(["website_contact_form", "linkedin", "referral"]);
    expect(filterLeads(leads, all).map((l) => l.id)).toEqual(["a", "b", "c"]);
    expect(filterLeads(leads, { ...all, priorityFilter: "Medium" }).map((l) => l.id)).toEqual(["b", "c"]);
    expect(filterLeads(leads, { ...all, sourceFilter: "website_contact_form" }).map((l) => l.id)).toEqual(["a"]);
    expect(filterLeads(leads, { ...all, duplicatesOnly: true }).map((l) => l.id)).toEqual(["b"]);
    expect(filterLeads(leads, { ...all, followUpOnly: true, statusFilter: "Qualified" }).map((l) => l.id)).toEqual(["c"]);
    expect(filterLeads(leads, { ...all, searchQuery: "  REFERRAL " }).map((l) => l.id)).toEqual(["c"]);
  });

  it("flags overdue follow-ups only for open leads", () => {
    expect(leads.map((l) => isFollowUpOverdue(l, "2026-01-01"))).toEqual([false, false, true]);
  });

  it("parses proposal values with the same validation", () => {
    expect(parseProposalValue("")).toEqual({ valid: true, value: null });
    expect(parseProposalValue("$4,500 ")).toEqual({ valid: true, value: 4500 });
    expect(parseProposalValue("-5").valid).toBe(false);
    expect(parseProposalValue("abc").valid).toBe(false);
  });

  it("merges notes and stage history newest-first", () => {
    const timeline = buildLeadTimeline({
      ...leads[0],
      notes: [{ id: "n1", text: "hi", authorName: "Ahmed", createdAt: "2026-02-01T00:00:00.000Z" }],
      statusHistory: [
        { from: null, to: "New", changedAt: "2026-01-01T00:00:00.000Z", changedBy: "system" },
        { from: "New", to: "Qualified", changedAt: "2026-03-01T00:00:00.000Z", changedBy: "Ahmed", note: "fit" },
      ],
    } as unknown as LeadRecord);
    expect(timeline.map((t) => t.title)).toEqual([
      "Stage moved: New → Qualified",
      "Internal Qualification Note",
      "Created in stage: New",
    ]);
  });
});
