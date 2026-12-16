import type {
  BlogPost,
  CaseStudyItem,
  FaqItem,
  ServiceItem,
  SiteSettings,
  TeamMember,
} from "@/types/content";
import type { BrandAssetConfig } from "@/types/brand";
import { hasConfiguredContactEmail } from "@/lib/placeholders";

/** Owner decision (Phase 39): the one public address of the site. */
export const PRODUCTION_SITE_URL = "https://www.montolab.com";
const DEV_SITE_URL = "http://localhost:3000";

const isLocalHost = (host: string) => /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/i.test(host);

/**
 * Phase 44.1 — a production build must never put "localhost" into canonical
 * tags, the sitemap, robots.txt, JSON-LD or share images. When
 * NEXT_PUBLIC_SITE_URL is missing (or points at localhost) in production, use
 * Netlify's primary domain (`URL`, a real https domain), else the owner's
 * address. Development keeps http://localhost:3000.
 */
export function resolveCanonicalSiteUrl(env: {
  NEXT_PUBLIC_SITE_URL?: string;
  URL?: string;
  NODE_ENV?: string;
}): string {
  const production = env.NODE_ENV === "production";
  const raw = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) {
    const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    try {
      const parsed = new URL(withProtocol);
      if (!(production && isLocalHost(parsed.hostname))) {
        const configured = parsed.origin + parsed.pathname.replace(/\/+$/, "");
        return preferPrimaryHost(configured, env.URL);
      }
    } catch {
      // fall through to the fallback below
    }
  }
  if (!production) return DEV_SITE_URL;
  try {
    const primary = env.URL?.trim() ? new URL(env.URL.trim()) : null;
    if (primary && primary.protocol === "https:" && !primary.port && !isLocalHost(primary.hostname) && !/\.netlify\.app$/i.test(primary.hostname)) {
      return primary.origin;
    }
  } catch {
    // ignore and use the owner's address
  }
  return PRODUCTION_SITE_URL;
}

export function getCanonicalSiteUrl(): string {
  return resolveCanonicalSiteUrl({
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    URL: process.env.URL,
    NODE_ENV: process.env.NODE_ENV,
  });
}

/**
 * Phase 39 (www canonical): Netlify sets `URL` to the site's PRIMARY domain —
 * the one that answers 200 while the other one 301-redirects to it. When the
 * configured site URL is the same domain with / without "www.", canonical
 * tags, sitemap <loc>s and JSON-LD use the primary host, so they never point
 * at a redirecting URL. Any other difference keeps the configured value.
 */
export function preferPrimaryHost(configured: string, primaryUrl: string | undefined): string {
  const raw = primaryUrl?.trim();
  if (!raw) return configured;
  try {
    const want = new URL(configured);
    const primary = new URL(raw);
    if (primary.protocol !== "https:" || want.protocol !== "https:") return configured;
    if (primary.port || primary.username || primary.password) return configured;
    const a = want.hostname.toLowerCase();
    const b = primary.hostname.toLowerCase();
    if (a === b) return configured;
    const sameSite = a === `www.${b}` || b === `www.${a}`;
    if (!sameSite) return configured;
    return `https://${b}${want.pathname.replace(/\/+$/, "")}`;
  } catch {
    return configured;
  }
}

/**
 * Safely serializes structured data for <script type="application/ld+json">
 * Escapes <, >, and & so closing script tags or HTML entities can never break out.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function buildBreadcrumbJsonLd(
  items: { name: string; path: string }[],
  baseUrl = getCanonicalSiteUrl()
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: `${baseUrl}${item.path.startsWith("/") ? item.path : `/${item.path}`}`,
    })),
  };
}

export function buildOrganizationAndWebsiteJsonLd(
  settings: SiteSettings,
  brand: BrandAssetConfig,
  baseUrl = getCanonicalSiteUrl()
) {
  const logoUrl =
    brand.lightLogoUrl || brand.darkLogoUrl || brand.symbolUrl || "/logo.svg";
  const resolvedLogo =
    logoUrl && logoUrl.startsWith("/") ? `${baseUrl}${logoUrl}` : logoUrl;
  const validEmail = hasConfiguredContactEmail(settings.contactEmail)
    ? settings.contactEmail
    : undefined;

  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${baseUrl}/#organization`,
      name: settings.companyName,
      description: `${settings.positioning}. ${settings.tagline}`,
      url: baseUrl,
      ...(validEmail ? { email: validEmail } : {}),
      ...(settings.founderName?.trim()
        ? { founder: { "@type": "Person", name: settings.founderName.trim() } }
        : {}),
      // Phase 39: worldwide — no country list; the email only when it is configured.
      contactPoint: [
        {
          "@type": "ContactPoint",
          contactType: "sales and customer support",
          ...(validEmail ? { email: validEmail } : { url: `${baseUrl}/contact` }),
          availableLanguage: ["English"],
        },
      ],
      knowsAbout: [
        "AI chatbots and customer-support automation",
        "Workflow automation",
        "Lead capture and CRM integration",
        "Custom software and web applications",
        "Reporting and analytics automation",
      ],
      // Phase 39: worldwide by default — areaServed only if the owner lists markets.
      ...areaServedFromSettings(settings),
      ...(resolvedLogo ? { logo: resolvedLogo } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${baseUrl}/#website`,
      url: baseUrl,
      name: settings.companyName,
      description: settings.tagline,
      inLanguage: "en",
      publisher: {
        "@id": `${baseUrl}/#organization`,
      },
    },
  ];
}

export function buildServiceJsonLd(
  service: ServiceItem,
  settings: SiteSettings,
  baseUrl = getCanonicalSiteUrl()
) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.title,
    serviceType: service.categoryName,
    description: service.shortSummary,
    url: `${baseUrl}/services/${service.slug}`,
    provider: {
      "@type": "Organization",
      name: settings.companyName,
      url: baseUrl,
    },
    ...areaServedFromSettings(settings),
  };
}

/** Owner-listed markets (Admin → Settings) or nothing at all: no invented regions. */
function areaServedFromSettings(settings: Pick<SiteSettings, "targetMarkets">): { areaServed?: { "@type": "Place"; name: string }[] } {
  const markets = (settings.targetMarkets ?? []).map((m) => (typeof m === "string" ? m.trim() : "")).filter(Boolean);
  return markets.length > 0 ? { areaServed: markets.map((name) => ({ "@type": "Place" as const, name })) } : {};
}

export function buildCaseStudyJsonLd(
  study: CaseStudyItem,
  workTypeLabel: string,
  settings: SiteSettings,
  baseUrl = getCanonicalSiteUrl()
) {
  return {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: study.title,
    description: study.problemSummary,
    genre: workTypeLabel,
    about: study.industry,
    author: {
      "@type": "Organization",
      name: settings.companyName,
      url: baseUrl,
    },
    publisher: {
      "@type": "Organization",
      name: settings.companyName,
      url: baseUrl,
    },
    dateModified: study.updatedAt,
    mainEntityOfPage: `${baseUrl}/case-studies/${study.slug}`,
  };
}

export function buildInteractiveDemosJsonLd(
  settings: SiteSettings,
  baseUrl = getCanonicalSiteUrl()
) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: `${settings.companyName} Interactive Automation Lab`,
    url: `${baseUrl}/demos`,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires JavaScript",
    description:
      "Five deterministic interactive workflow demonstrations: Lead Qualification, Grounded AI Customer Support, Workflow Simulator, Multi-Currency Savings Calculator, and Readiness Assessment.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    provider: {
      "@type": "Organization",
      name: settings.companyName,
      url: baseUrl,
    },
  };
}

export function buildArticleJsonLd(
  post: BlogPost,
  settings: SiteSettings,
  baseUrl = getCanonicalSiteUrl()
) {
  const imageUrl = post.featuredImageUrl
    ? post.featuredImageUrl.startsWith("/")
      ? `${baseUrl}${post.featuredImageUrl}`
      : post.featuredImageUrl
    : undefined;

  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    articleSection: post.category,
    keywords: post.tags.join(", "),
    author: {
      "@type": "Person",
      name: post.authorName,
    },
    publisher: {
      "@type": "Organization",
      name: settings.companyName,
      url: baseUrl,
    },
    datePublished: post.publishedAt || post.updatedAt,
    dateModified: post.updatedAt,
    mainEntityOfPage: `${baseUrl}/blog/${post.slug}`,
    ...(imageUrl ? { image: [imageUrl] } : {}),
  };
}

export function buildFaqPageJsonLd(faqs: readonly Pick<FaqItem, "question" | "answer">[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

/**
 * Phase 40 (A8) — Person entries for the published team (only real, published
 * members; nothing is invented). Each person links to the Organization via
 * worksFor; the photo and LinkedIn appear only when they are real https / site URLs.
 */
export function buildTeamPersonsJsonLd(
  members: readonly TeamMember[],
  baseUrl = getCanonicalSiteUrl()
) {
  const absolute = (value: string | null | undefined): string | undefined => {
    const v = value?.trim();
    if (!v || /\{\{/.test(v)) return undefined;
    if (v.startsWith("/") && !v.startsWith("//")) return `${baseUrl}${v}`;
    try {
      const u = new URL(v);
      return u.protocol === "https:" && !u.username && !u.password ? u.toString() : undefined;
    } catch {
      return undefined;
    }
  };
  return members
    .filter((m) => m.isPublished !== false && m.name?.trim())
    .map((m) => {
      const image = absolute(m.avatarUrl);
      const linkedin = absolute(m.linkedinUrl);
      const bio = m.bio?.trim();
      return {
        "@context": "https://schema.org",
        "@type": "Person",
        name: m.name.trim(),
        ...(m.role?.trim() ? { jobTitle: m.role.trim() } : {}),
        ...(bio ? { description: bio.length > 300 ? `${bio.slice(0, 297).trimEnd()}…` : bio } : {}),
        ...(image ? { image } : {}),
        ...(linkedin ? { sameAs: [linkedin] } : {}),
        url: `${baseUrl}/team`,
        worksFor: { "@id": `${baseUrl}/#organization` },
      };
    });
}
