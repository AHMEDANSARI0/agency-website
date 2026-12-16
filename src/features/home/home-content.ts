import {
  getCachedPublishedBlogPosts,
  getCachedPublishedCaseStudies,
  getCachedPublishedFaqs,
  getCachedPublishedServices,
  getCachedPublishedTeamMembers,
  getCachedPublishedTestimonials,
  getCachedServicePillars,
} from "@/lib/cache/public-cache";

/** Optional home collections; the route decides which ones its visible sections need. */
export interface HomeCollectionNeeds {
  caseStudies: boolean;
  blogPosts: boolean;
  faqs: boolean;
  testimonials: boolean;
  team: boolean;
}

/**
 * Loads the (cached) CMS collections for the home page. Pillars and services are
 * always read; every other collection is skipped unless a visible section needs it.
 */
export async function loadHomeCollections(needs: HomeCollectionNeeds) {
  const [pillars, services, caseStudies, blogPosts, faqs, testimonials, team] =
    await Promise.all([
      getCachedServicePillars(),
      getCachedPublishedServices(),
      needs.caseStudies ? getCachedPublishedCaseStudies() : Promise.resolve([]),
      needs.blogPosts ? getCachedPublishedBlogPosts() : Promise.resolve([]),
      needs.faqs ? getCachedPublishedFaqs() : Promise.resolve([]),
      needs.testimonials ? getCachedPublishedTestimonials() : Promise.resolve([]),
      needs.team ? getCachedPublishedTeamMembers() : Promise.resolve([]),
    ]);

  return { pillars, services, caseStudies, blogPosts, faqs, testimonials, team };
}

/** The collections a page-builder / custom page section can show (cards, posts, FAQs, team…). */
export type HomeCollections = Awaited<ReturnType<typeof loadHomeCollections>>;
