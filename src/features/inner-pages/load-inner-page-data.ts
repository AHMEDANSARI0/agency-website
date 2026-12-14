import {
  getCachedPublishedBlogPosts,
  getCachedPublishedCaseStudies,
  getCachedPublishedFaqs,
  getCachedPublishedServices,
  getCachedPublishedTeamMembers,
  getCachedServicePillars,
} from "@/lib/cache/public-cache";
import type { InnerPageData } from "@/features/inner-pages/inner-page-types";
import { INNER_PAGE_DATA_NEEDS, type InnerBuilderSlug } from "@/features/inner-pages/inner-page-slugs";

/**
 * Phase 37 — the published collections an inner page lists, for the page
 * builder canvas (same cached reads as the public route). Article bodies and
 * revisions never go to the browser.
 */
export async function loadInnerPageData(slug: InnerBuilderSlug): Promise<InnerPageData> {
  const needs = new Set(INNER_PAGE_DATA_NEEDS[slug]);
  const [blogPosts, caseStudies, faqs, services, pillars, teamMembers] = await Promise.all([
    needs.has("blogPosts") ? getCachedPublishedBlogPosts() : null,
    needs.has("caseStudies") ? getCachedPublishedCaseStudies() : null,
    needs.has("faqs") ? getCachedPublishedFaqs() : null,
    needs.has("services") ? getCachedPublishedServices() : null,
    needs.has("pillars") ? getCachedServicePillars() : null,
    needs.has("teamMembers") ? getCachedPublishedTeamMembers() : null,
  ]);
  const data: InnerPageData = {};
  if (blogPosts) data.blogPosts = blogPosts.map((post) => ({ ...post, contentMarkdown: "", revisions: [] }));
  if (caseStudies) data.caseStudies = caseStudies;
  if (faqs) data.faqs = faqs;
  if (services) data.services = services;
  if (pillars) data.pillars = pillars;
  if (teamMembers) data.teamMembers = teamMembers;
  return data;
}
