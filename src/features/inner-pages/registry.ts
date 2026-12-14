import type { InnerPageRenderer } from "@/features/inner-pages/inner-page-types";
import type { InnerBuilderSlug } from "@/features/inner-pages/inner-page-slugs";
import { renderAboutPage } from "@/features/inner-pages/views/about";
import { renderServicesPage } from "@/features/inner-pages/views/services";
import { renderSolutionsPage } from "@/features/inner-pages/views/solutions";
import { renderCaseStudiesPage } from "@/features/inner-pages/views/case-studies";
import { renderPricingPage } from "@/features/inner-pages/views/pricing";
import { renderHowItWorksPage } from "@/features/inner-pages/views/how-it-works";
import { renderDemosPage } from "@/features/inner-pages/views/demos";
import { renderBlogPage } from "@/features/inner-pages/views/blog";
import { renderTeamPage } from "@/features/inner-pages/views/team";
import { renderFaqPage } from "@/features/inner-pages/views/faq";
import { renderContactPage } from "@/features/inner-pages/views/contact";
import { renderPrivacyPolicyPage } from "@/features/inner-pages/views/privacy-policy";
import { renderTermsOfServicePage } from "@/features/inner-pages/views/terms-of-service";
import { renderCookiePolicyPage } from "@/features/inner-pages/views/cookie-policy";

/** Phase 37 — every built-in inner page's renderer (public route + page builder). */
export const INNER_PAGE_RENDERERS: Record<InnerBuilderSlug, InnerPageRenderer> = {
  about: renderAboutPage,
  services: renderServicesPage,
  solutions: renderSolutionsPage,
  "case-studies": renderCaseStudiesPage,
  pricing: renderPricingPage,
  "how-it-works": renderHowItWorksPage,
  demos: renderDemosPage,
  blog: renderBlogPage,
  team: renderTeamPage,
  faq: renderFaqPage,
  contact: renderContactPage,
  "privacy-policy": renderPrivacyPolicyPage,
  "terms-of-service": renderTermsOfServicePage,
  "cookie-policy": renderCookiePolicyPage,
};
