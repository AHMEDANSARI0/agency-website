/**
 * Phase 37 — built-in inner pages edited in the drag-and-drop page builder.
 * (Light module: no page markup, safe to import anywhere.)
 */
export const INNER_BUILDER_SLUGS = [
  "about",
  "services",
  "solutions",
  "case-studies",
  "pricing",
  "how-it-works",
  "demos",
  "blog",
  "team",
  "faq",
  "contact",
  "privacy-policy",
  "terms-of-service",
  "cookie-policy",
] as const;

export type InnerBuilderSlug = (typeof INNER_BUILDER_SLUGS)[number];

export function isInnerBuilderSlug(slug: string): slug is InnerBuilderSlug {
  return (INNER_BUILDER_SLUGS as readonly string[]).includes(slug);
}

/** Collections each page lists (the builder loads only these). */
export const INNER_PAGE_DATA_NEEDS: Record<
  InnerBuilderSlug,
  ("blogPosts" | "caseStudies" | "faqs" | "services" | "pillars" | "teamMembers")[]
> = {
  about: [],
  services: ["services", "pillars"],
  solutions: ["services"],
  "case-studies": ["caseStudies"],
  pricing: ["faqs"],
  "how-it-works": [],
  demos: [],
  blog: ["blogPosts"],
  team: ["teamMembers"],
  faq: ["faqs"],
  contact: [],
  "privacy-policy": [],
  "terms-of-service": [],
  "cookie-policy": [],
};

/**
 * Pages whose closing banner only shows once the owner adds one (the public
 * route passes `onlyExplicitCta`) — the builder starts them with it hidden.
 */
export const BANNER_OFF_BY_DEFAULT: readonly InnerBuilderSlug[] = [
  "contact",
  "privacy-policy",
  "terms-of-service",
  "cookie-policy",
];
