import type { MetadataRoute } from "next";
import { getCanonicalSiteUrl } from "@/features/seo/json-ld";
import {
  AI_SEARCH_BOTS,
  BLOCKED_CRAWLERS,
  SEARCH_ENGINE_BOTS,
  SOCIAL_PREVIEW_BOTS,
} from "@/lib/security/bot-policy";

/** Never useful in search results: admin console, JSON APIs, draft previews. */
const PRIVATE_PATHS = ["/admin", "/admin/", "/api/", "/page-preview/"];

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getCanonicalSiteUrl();

  return {
    rules: [
      // Default for every crawler: the whole public site, minus private paths.
      {
        userAgent: "*",
        allow: "/",
        disallow: PRIVATE_PATHS,
      },
      // Phase 27: explicitly welcome search engines, link-preview bots and AI search
      // crawlers (a named group replaces "*" for that bot, so it repeats the same rules).
      {
        userAgent: [...SEARCH_ENGINE_BOTS, ...SOCIAL_PREVIEW_BOTS, ...AI_SEARCH_BOTS],
        allow: "/",
        disallow: PRIVATE_PATHS,
      },
      // Abusive / low-value scrapers. The middleware also enforces this with a 403.
      {
        userAgent: [...BLOCKED_CRAWLERS],
        disallow: "/",
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
