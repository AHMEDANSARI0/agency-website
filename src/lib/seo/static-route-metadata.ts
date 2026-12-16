import type { Metadata } from "next";
import {
  getCachedBrandAssets,
  getCachedPageBySlug,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { resolveShareImage, shareImageMetadata } from "@/lib/og/share-image";
import { isPageDocumentLive } from "@/lib/pages/page-publication";
import { getCanonicalSiteUrl } from "@/features/seo/json-ld";
import { fitPageTitle } from "@/lib/seo/title";

export interface StaticRouteSeoDefault {
  slug: string;
  path: string;
  label: string;
  defaultTitle: string;
  defaultDescription: string;
  primaryH1: string;
  /** Top-level structured-data types the page emits (Phase 44: matches the real output; FAQPage / Person only when shown). */
  jsonLdTypes: string[];
  sitemapPriority: number;
  changeFrequency: "weekly" | "monthly" | "yearly";
}

export const STATIC_ROUTE_SEO_DEFAULTS: Record<string, StaticRouteSeoDefault> = {
  services: {
    slug: "services",
    path: "/services",
    label: "Services Directory",
    defaultTitle: "AI Automation & Business Services",
    defaultDescription:
      "Explore Montolab’s 8 core automation services: Lead Management, Grounded AI Customer Support, Workflow Automation, and specialized AI operations.",
    primaryH1: "Workflow & AI Systems Built Around Real Business Bottlenecks",
    jsonLdTypes: ["BreadcrumbList"],
    sitemapPriority: 0.9,
    changeFrequency: "weekly",
  },
  solutions: {
    slug: "solutions",
    path: "/solutions",
    label: "Industry Solutions",
    defaultTitle: "Solutions by Industry & Team",
    defaultDescription:
      "Practical AI and workflow automation solutions tailored for service businesses, consultants, and agencies.",
    primaryH1: "Practical Automation Playbooks by Industry",
    jsonLdTypes: ["BreadcrumbList"],
    sitemapPriority: 0.85,
    changeFrequency: "weekly",
  },
  pricing: {
    slug: "pricing",
    path: "/pricing",
    label: "Pricing & Scopes",
    defaultTitle: "Pricing & Written Scopes",
    defaultDescription:
      "Clear fixed-scope automation pricing from Montolab — Starter, Growth, Scale, and Enterprise builds with 100% client ownership.",
    primaryH1: "Simple, Written Scope Before Any Build Starts",
    jsonLdTypes: ["BreadcrumbList", "FAQPage"],
    sitemapPriority: 0.9,
    changeFrequency: "weekly",
  },
  "how-it-works": {
    slug: "how-it-works",
    path: "/how-it-works",
    label: "How It Works",
    defaultTitle: "How It Works & Delivery Process",
    defaultDescription:
      "Our transparent 4-phase process for reviewing, building, testing, and handing over reliable AI workflow automation for growing service businesses.",
    primaryH1: "From Bottleneck Review to Live Workflow in Weeks",
    jsonLdTypes: ["BreadcrumbList"],
    sitemapPriority: 0.85,
    changeFrequency: "monthly",
  },
  "case-studies": {
    slug: "case-studies",
    path: "/case-studies",
    label: "Case Studies Index",
    defaultTitle: "Case Studies & Workflow Blueprints",
    defaultDescription:
      "Detailed technical breakdowns of Montolab lead qualification, policy-grounded customer support, and agency onboarding automation architectures.",
    primaryH1: "Transparent Workflow Architectures & Scenario Proof",
    jsonLdTypes: ["BreadcrumbList"],
    sitemapPriority: 0.85,
    changeFrequency: "weekly",
  },
  demos: {
    slug: "demos",
    path: "/demos",
    label: "Interactive Demos",
    defaultTitle: "Interactive Automation Demos & ROI",
    defaultDescription:
      "Test Montolab’s 5 live workflow demos: Lead Qualification, Grounded AI Support, Workflow Simulator, Multi-Currency ROI Calculator, and Readiness Check.",
    primaryH1: "Test Five Live Workflow Simulators in Your Browser",
    jsonLdTypes: ["WebApplication", "BreadcrumbList"],
    sitemapPriority: 0.85,
    changeFrequency: "monthly",
  },
  blog: {
    slug: "blog",
    path: "/blog",
    label: "Blog & Guides Index",
    defaultTitle: "Insights & Automation Playbooks",
    defaultDescription:
      "Operational articles and implementation guides on lead qualification, policy-grounded AI customer support, and reliable business workflows.",
    primaryH1: "Practical Implementation Guides & Operations Notes",
    jsonLdTypes: ["BreadcrumbList"],
    sitemapPriority: 0.8,
    changeFrequency: "weekly",
  },
  about: {
    slug: "about",
    path: "/about",
    label: "About Us",
    defaultTitle: "About Us & Engineering Standards",
    defaultDescription:
      "Founded by Ahmed Ansari, Montolab builds dependable, transparent AI automation and business workflow systems for service businesses and agencies.",
    primaryH1: "Practical Engineering for Businesses That Value Reliability",
    jsonLdTypes: ["BreadcrumbList"],
    sitemapPriority: 0.75,
    changeFrequency: "monthly",
  },
  team: {
    slug: "team",
    path: "/team",
    label: "Founder & Team",
    defaultTitle: "Founder & Engineering Leadership",
    defaultDescription:
      "Meet Ahmed Ansari, Founder of Montolab, and learn how our automation engineering engagements are led.",
    primaryH1: "Founder-Led Engineering With Direct Accountability",
    jsonLdTypes: ["BreadcrumbList", "Person"],
    sitemapPriority: 0.7,
    changeFrequency: "monthly",
  },
  faq: {
    slug: "faq",
    path: "/faq",
    label: "FAQ",
    defaultTitle: "Frequently Asked Questions",
    defaultDescription:
      "Clear answers about Montolab’s AI automation process, data ownership, cost control, human guardrails, and how an engagement works.",
    primaryH1: "Straight Answers Before We Talk",
    jsonLdTypes: ["BreadcrumbList", "FAQPage"],
    sitemapPriority: 0.75,
    changeFrequency: "monthly",
  },
  contact: {
    slug: "contact",
    path: "/contact",
    label: "Contact & Booking",
    defaultTitle: "Book a Free Workflow Review",
    defaultDescription:
      "Book a free 25-minute workflow review or send an enquiry to Montolab. Answer leads faster, stop manual copy-pasting, and keep human approval gates.",
    primaryH1: "Let’s Review One Workflow Bottleneck Together",
    jsonLdTypes: ["BreadcrumbList"],
    sitemapPriority: 0.9,
    changeFrequency: "monthly",
  },
  "privacy-policy": {
    slug: "privacy-policy",
    path: "/privacy-policy",
    label: "Privacy Policy",
    defaultTitle: "Privacy Policy & Data Governance",
    defaultDescription:
      "How Montolab collects, processes, protects, and retains business enquiry data.",
    primaryH1: "Privacy Policy",
    jsonLdTypes: ["BreadcrumbList"],
    sitemapPriority: 0.3,
    changeFrequency: "yearly",
  },
  "terms-of-service": {
    slug: "terms-of-service",
    path: "/terms-of-service",
    label: "Terms of Service",
    defaultTitle: "Terms of Service & Engagement",
    defaultDescription:
      "Website terms of use, interactive demonstration disclaimers, client IP ownership, and engagement principles for Montolab.",
    primaryH1: "Terms of Service",
    jsonLdTypes: ["BreadcrumbList"],
    sitemapPriority: 0.3,
    changeFrequency: "yearly",
  },
  "cookie-policy": {
    slug: "cookie-policy",
    path: "/cookie-policy",
    label: "Cookie Policy",
    defaultTitle: "Cookie Policy & Consent Controls",
    defaultDescription:
      "Clear details on essential theme storage, admin authentication cookies, and optional consent-gated analytics on Montolab.",
    primaryH1: "Cookie Policy",
    jsonLdTypes: ["BreadcrumbList"],
    sitemapPriority: 0.3,
    changeFrequency: "yearly",
  },
};

/**
 * Resolves full dynamic Next.js `Metadata` for any static route (`slug`),
 * merging Admin-saved `PageDocument.seo` overrides from the CMS over clean
 * defaults so every page supports 1-click live SEO fixes without code changes.
 */
export async function buildStaticRouteMetadata(slug: string): Promise<Metadata> {
  const [rawPageDoc, settings] = await Promise.all([
    getCachedPageBySlug(slug),
    getCachedSiteSettings(),
  ]);
  const brandAssets = await getCachedBrandAssets();
  const pageDoc = isPageDocumentLive(rawPageDoc) ? rawPageDoc : null;

  const fallback = STATIC_ROUTE_SEO_DEFAULTS[slug] ?? {
    slug,
    path: `/${slug}`,
    label: slug,
    defaultTitle: slug,
    defaultDescription: settings.tagline,
    primaryH1: slug,
    jsonLdTypes: ["BreadcrumbList"],
    sitemapPriority: 0.5,
    changeFrequency: "monthly" as const,
  };

  const baseUrl = getCanonicalSiteUrl();
  const brand = settings.companyName || "Montolab";

  const rawTitle = pageDoc?.seo?.seoTitle?.trim() || fallback.defaultTitle;
  // Phase 28: titles over 70 chars are fitted (brand dropped / trimmed) — Admin text stays as saved.
  const fittedTitle = fitPageTitle(rawTitle, brand);
  const fullDisplayTitle = fittedTitle.display;

  const description =
    pageDoc?.seo?.seoDescription?.trim() || fallback.defaultDescription;

  const rawCanonical = pageDoc?.seo?.canonicalUrl?.trim();
  const canonical = rawCanonical
    ? rawCanonical.startsWith("http")
      ? rawCanonical
      : `${baseUrl}${rawCanonical.startsWith("/") ? "" : "/"}${rawCanonical}`
    : `${baseUrl}${fallback.path}`;

  const ogTitle = pageDoc?.seo?.ogTitle?.trim() || fullDisplayTitle;
  const ogDescription = pageDoc?.seo?.ogDescription?.trim() || description;
  const share = shareImageMetadata(
    resolveShareImage({
      key: `page/${slug}`,
      pageImage: pageDoc?.seo?.ogImageUrl,
      brand: brandAssets,
      baseUrl,
      versionSeed: `${ogTitle}|${ogDescription}`,
    }),
    ogTitle
  );
  const noIndex = Boolean(pageDoc?.seo?.noIndex);

  return {
    title: fittedTitle.title,
    description,
    alternates: {
      canonical,
    },
    openGraph: {
      title: ogTitle,
      description: ogDescription,
      url: canonical,
      type: "website",
      siteName: brand,
      locale: "en_US",
      images: share.openGraph,
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description: ogDescription,
      images: share.twitter,
    },
    robots: {
      index: !noIndex,
      follow: !noIndex,
    },
  };
}
