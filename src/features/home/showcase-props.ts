import type { CaseStudyItem, ServiceItem } from "@/types/content";

/**
 * Client islands only receive the fields they render. Passing whole CMS
 * records (problem statements, FAQs, SEO, detail-page overrides…) into a
 * "use client" component serializes all of it into every page's HTML.
 */
export const SHOWCASE_SERVICE_FIELDS = [
  "id",
  "slug",
  "title",
  "categoryName",
  "isFlagshipPriority",
  "badgeLabel",
  "shortSummary",
  "processSteps",
  "benefits",
  "order",
] as const;
export type ShowcaseService = Pick<ServiceItem, (typeof SHOWCASE_SERVICE_FIELDS)[number]>;

export const SHOWCASE_CASE_STUDY_FIELDS = [
  "id",
  "slug",
  "title",
  "workType",
  "industry",
  "businessType",
  "problemSummary",
  "proposedAutomation",
  "automatedWorkflowAfter",
  "technologiesUsed",
] as const;
export type ShowcaseCaseStudy = Pick<CaseStudyItem, (typeof SHOWCASE_CASE_STUDY_FIELDS)[number]>;

function pick<T extends object, K extends keyof T>(item: T, keys: readonly K[]): Pick<T, K> {
  const out = {} as Pick<T, K>;
  for (const key of keys) out[key] = item[key];
  return out;
}

export const toShowcaseServices = (services: ServiceItem[]): ShowcaseService[] =>
  services.map((s) => pick(s, SHOWCASE_SERVICE_FIELDS));

export const toShowcaseCaseStudies = (items: CaseStudyItem[]): ShowcaseCaseStudy[] =>
  items.map((c) => pick(c, SHOWCASE_CASE_STUDY_FIELDS));
