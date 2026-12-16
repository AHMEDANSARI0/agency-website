import type { Metadata } from "next";
import type { SiteSettings } from "@/types/content";

/**
 * Phase 44 (C4) — Search Console readiness (pure helpers, shared by the admin
 * API, the /admin/seo panel and the root layout metadata).
 */

const TOKEN_RE = /^[A-Za-z0-9_-]{8,120}$/;

/**
 * Accepts the bare token or the whole tag Google / Bing shows
 * (`<meta name="google-site-verification" content="abc…" />`) and returns the
 * token, "" for empty input, or null when it is not a valid token.
 */
export function sanitizeVerificationToken(raw: string | null | undefined): string | null {
  let value = String(raw ?? "").trim();
  if (!value) return "";
  const fromTag = value.match(/content\s*=\s*["']([^"']+)["']/i);
  if (fromTag) value = fromTag[1].trim();
  value = value.replace(/^google-site-verification\s*[:=]\s*/i, "").trim();
  return TOKEN_RE.test(value) ? value : null;
}

/** `metadata.verification` for the root layout (nothing when no token is set). */
export function verificationMetadata(settings: Pick<SiteSettings, "searchConsole"> | null | undefined): Metadata["verification"] | undefined {
  const google = sanitizeVerificationToken(settings?.searchConsole?.googleSiteVerification);
  const bing = sanitizeVerificationToken(settings?.searchConsole?.bingSiteVerification);
  if (!google && !bing) return undefined;
  return {
    ...(google ? { google } : {}),
    ...(bing ? { other: { "msvalidate.01": bing } } : {}),
  };
}

export interface IndexingChecklistItem {
  id: string;
  title: string;
  steps: string[];
  link?: { label: string; href: string };
}

/** The manual "Indexing checklist" in /admin/seo (owner ticks each step). */
export function indexingChecklistItems(siteUrl: string): IndexingChecklistItem[] {
  const base = siteUrl.replace(/\/+$/, "");
  const host = (() => {
    try {
      return new URL(base).hostname.replace(/^www\./, "");
    } catch {
      return "montolab.com";
    }
  })();
  return [
    {
      id: "verify_domain",
      title: "Verify the domain in Google Search Console",
      steps: [
        `Search Console → Add property → Domain → ${host}.`,
        "Recommended: copy the TXT record and add it in your DNS (Cloudflare → DNS → Add record → TXT, name @). This covers www, apex, http and https.",
        "Alternative: URL-prefix property for " + base + " and paste the meta-tag token in “Google site verification” above.",
      ],
      link: { label: "Open Search Console", href: "https://search.google.com/search-console" },
    },
    {
      id: "submit_sitemap",
      title: "Submit the sitemap",
      steps: [`Search Console → Sitemaps → enter ${base}/sitemap.xml → Submit.`, "Status should become “Success”. New pages are found from it automatically."],
      link: { label: "Open sitemap.xml", href: `${base}/sitemap.xml` },
    },
    {
      id: "inspect_key_urls",
      title: "Inspect the key URLs",
      steps: [
        `URL Inspection → paste ${base}/ , then /services, /about, /contact and your most important service page.`,
        "Each should say “URL is on Google” or “URL can be indexed”. If not, open the reason and fix it.",
        "Request indexing only for important pages — the daily quota is small.",
      ],
    },
    {
      id: "bing_import",
      title: "Import the site to Bing Webmaster Tools",
      steps: [
        "Bing Webmaster Tools → Add site → Import from Google Search Console (fastest), or verify with the Bing token above.",
        "Bing also uses IndexNow: set INDEXNOW_KEY on Netlify so new pages reach Bing at once.",
      ],
      link: { label: "Open Bing Webmaster Tools", href: "https://www.bing.com/webmasters" },
    },
  ];
}

export interface IndexingChecklistState {
  items: Record<string, { done: boolean; at: string; by: string }>;
}

export function normalizeChecklistState(raw: unknown, validIds: readonly string[]): IndexingChecklistState {
  const items: IndexingChecklistState["items"] = {};
  const src = raw && typeof raw === "object" ? (raw as { items?: unknown }).items : null;
  if (src && typeof src === "object") {
    for (const id of validIds) {
      const v = (src as Record<string, unknown>)[id];
      if (v && typeof v === "object" && (v as { done?: unknown }).done === true) {
        items[id] = {
          done: true,
          at: String((v as { at?: unknown }).at ?? ""),
          by: String((v as { by?: unknown }).by ?? "").slice(0, 120),
        };
      }
    }
  }
  return { items };
}

/** The steps shown after a page is published (C4: manual URL Inspection request). */
export const REQUEST_INDEXING_STEPS: readonly string[] = [
  "Open Google Search Console → URL Inspection (top search bar).",
  "Paste the page URL and press Enter.",
  "Click “Request indexing”. Wait for the confirmation.",
  "Do this only for important new pages — the quota is limited and the sitemap already lists every published page.",
];
