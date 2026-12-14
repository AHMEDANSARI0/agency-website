/**
 * Phase 35 — every content library has its own Admin sidebar page:
 *   /admin/content/blog, /admin/content/services, … (no React imports here:
 *   shared by the middleware, server pages, the sidebar and the theme editor).
 */
export type AdminContentTab = "blog" | "service" | "case_study" | "faq" | "testimonial" | "team";

export interface AdminContentRoute {
  tab: AdminContentTab;
  slug: string;
  label: string;
  description: string;
}

export const ADMIN_CONTENT_ROUTES: AdminContentRoute[] = [
  { tab: "blog", slug: "blog", label: "Blog posts", description: "Articles, guides and insights" },
  { tab: "service", slug: "services", label: "Services", description: "Service pages and the services list" },
  { tab: "case_study", slug: "case-studies", label: "Case studies", description: "Projects and workflow blueprints" },
  { tab: "faq", slug: "faqs", label: "FAQs", description: "Questions and answers" },
  { tab: "testimonial", slug: "testimonials", label: "Testimonials", description: "Verified client quotes" },
  { tab: "team", slug: "team", label: "Team", description: "Founder and team members" },
];

export function adminContentHref(tab: string | null | undefined): string {
  const route = ADMIN_CONTENT_ROUTES.find((r) => r.tab === tab);
  return `/admin/content/${route?.slug ?? "blog"}`;
}

export function adminContentRouteBySlug(slug: string | null | undefined): AdminContentRoute | null {
  return ADMIN_CONTENT_ROUTES.find((r) => r.slug === slug) ?? null;
}

/** Old `?tab=` / `?type=` values (blog, service, case_study, …) → the new page. */
export function adminContentHrefForLegacyTab(tab: string | null | undefined): string {
  if (tab && /^[a-z_]{2,20}$/.test(tab) && ADMIN_CONTENT_ROUTES.some((r) => r.tab === tab)) {
    return adminContentHref(tab);
  }
  return "/admin/content/blog";
}
