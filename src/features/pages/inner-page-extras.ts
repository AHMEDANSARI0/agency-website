import { ALWAYS_SHOWN_KEYS, isTextHidden } from "@/features/pages/hidden-texts";
import type { PageDocument, SiteSettings } from "@/types/content";
import { isPageDocumentLive } from "@/lib/pages/page-publication";
import { hasConfiguredContactEmail } from "@/lib/placeholders";
import { PAGE_LABEL_HREF_KEYS, PAGE_LABEL_TEXT_LIMITS } from "@/features/pages/page-labels";
import { resolveLocationLine } from "@/lib/site/location-line";

/**
 * Owner-editable content for the Contact page, the FAQ list heading and the
 * Blog sidebar. Values live in the page's "hero" section config (Admin →
 * Pages → choose the page → Page header → extra fields) and fall back to the
 * defaults below, so nothing breaks before the owner edits anything.
 */

export type SocialPlatform =
  | "facebook"
  | "x"
  | "linkedin"
  | "youtube"
  | "instagram"
  | "tiktok"
  | "whatsapp"
  | "github";

export const SOCIAL_PLATFORMS: { id: SocialPlatform; label: string }[] = [
  { id: "facebook", label: "Facebook" },
  { id: "x", label: "X (Twitter)" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "youtube", label: "YouTube" },
  { id: "instagram", label: "Instagram" },
  { id: "tiktok", label: "TikTok" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "github", label: "GitHub" },
];

export interface SocialLinkItem {
  id: string;
  platform: SocialPlatform;
  url: string;
}

/** Max lengths for every plain-text extra (shared by the admin form and the API sanitizer). */
export const EXTRA_TEXT_LIMITS: Record<string, number> = {
  // home sections
  integrationsHeading: 120,
  faqEyebrow: 60,
  faqSecondaryLabel: 40,
  // FAQ page list heading
  faqListEyebrow: 60,
  faqListHeading: 160,
  faqListSubtitle: 300,
  // Contact page
  contactEyebrow: 60,
  contactHeading: 200,
  contactText: 600,
  phoneHeading: 60,
  phoneLines: 300,
  locationHeading: 60,
  locationLines: 300,
  emailHeading: 60,
  emailLines: 300,
  hoursHeading: 60,
  hoursLines: 300,
  socialHeading: 60,
  formTitle: 80,
  formSubtitle: 240,
  formButtonLabel: 40,
  formSuccessMessage: 240,
  formConsentNote: 240,
  // Blog sidebar
  blogCategoriesHeading: 60,
  blogRecentHeading: 60,
  blogArchiveHeading: 60,
  blogTagsHeading: 60,
  blogPromoTitle: 100,
  blogPromoText: 240,
  blogPromoLabel: 40,
  // Phase 22: fixed template labels (Blog / Contact / Services pages)
  ...PAGE_LABEL_TEXT_LIMITS,
};

export const EXTRA_BOOLEAN_KEYS = [
  "showSandboxWidget",
  "showStandaloneCta",
  "showBlogSidebar",
  "showBlogSearch",
  "showFaqEmailNote",
  // Theme editor: page header / closing banner removed from an inner page.
  "removed",
  // Phase 22: hide the buttons in an inner page header.
  "hideHeaderButtons",
] as const;

export const EXTRA_ASSET_KEYS: readonly string[] = [
  "bentoArchitectImageUrl",
  "blogPromoImageUrl",
  "blogPromoHref",
  "faqSecondaryHref",
  ...PAGE_LABEL_HREF_KEYS,
];

export const DISPLAY_MODES = ["blog", "faq", "team", "process"] as const;

export const CONTACT_DEFAULTS = {
  contactEyebrow: "/ get in touch /",
  contactHeading: "We are always ready to help you and answer your questions",
  contactText:
    "Tell us where slow follow-ups or manual work cost your team hours. We reply within one business day.",
  phoneHeading: "Call Center",
  phoneLines: "",
  locationHeading: "Our Location",
  locationLines: "",
  emailHeading: "Email",
  hoursHeading: "Hours",
  socialHeading: "Social network",
  formTitle: "Get in Touch",
  formSubtitle: "Define your goals and identify areas where automation can add value to your business",
  formButtonLabel: "Send a message",
  formSuccessMessage: "Thank you! Your message has been received. We will reply within one business day.",
  formConsentNote: "I agree that my details are used to reply to me, as described in our",
};

export const FAQ_LIST_DEFAULTS = {
  faqListEyebrow: "/ faq /",
  faqListHeading: "Frequently Asked Questions",
  faqListSubtitle: "",
};

export const BLOG_SIDEBAR_DEFAULTS = {
  blogCategoriesHeading: "",
  blogRecentHeading: "Recent posts",
  blogArchiveHeading: "Archive",
  blogTagsHeading: "Tags",
  blogPromoTitle: "AI Strategy and Consulting",
  blogPromoText: "Practical guidance on deploying automation in your business.",
  blogPromoLabel: "Learn more",
  blogPromoImageUrl: "/images/mt-systems-core.jpg",
  blogPromoHref: "/services",
  blogPostsPerPage: 4,
  showBlogSidebar: true,
  showBlogSearch: true,
};

type Config = Record<string, unknown>;

function heroConfigOf(pageDoc: PageDocument | null | undefined): Config {
  const live = isPageDocumentLive(pageDoc ?? null) ? pageDoc : null;
  const hero = live?.sections.find((s) => s.type === "hero");
  return (hero?.config ?? {}) as Config;
}

// Phase 48: a text the owner emptied in the page builder (hiddenTexts) is "" — not the default.
const text = (cfg: Config, key: string, fallback: string): string =>
  typeof cfg[key] === "string" && (cfg[key] as string).trim()
    ? (cfg[key] as string).trim()
    : isTextHidden(cfg, key) && !ALWAYS_SHOWN_KEYS.includes(key)
      ? ""
      : fallback;

const lines = (value: string): string[] =>
  value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

export function normalizeSocialLinks(value: unknown): SocialLinkItem[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set(SOCIAL_PLATFORMS.map((p) => p.id));
  return value
    .map((raw, idx) => {
      const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
      return {
        id: typeof obj.id === "string" && obj.id ? obj.id.slice(0, 40) : `social_${idx + 1}`,
        platform: (allowed.has(obj.platform as SocialPlatform)
          ? obj.platform
          : "facebook") as SocialPlatform,
        url: typeof obj.url === "string" ? obj.url.trim().slice(0, 300) : "",
      };
    })
    .filter((item) => /^https?:\/\//i.test(item.url) || item.url.startsWith("mailto:"))
    .slice(0, 8);
}

export function resolveContactPageContent(
  pageDoc: PageDocument | null | undefined,
  settings: Pick<SiteSettings, "contactEmail" | "targetMarkets"> & Partial<Pick<SiteSettings, "supportHours">>
) {
  const cfg = heroConfigOf(pageDoc);
  // Phase 40 (A7): rows with an unfilled {{TOKEN}} never render.
  const realLines = (value: string) => lines(value).filter((line) => !/\{\{[A-Z0-9_]+\}\}/.test(line));
  const ownerEmail = hasConfiguredContactEmail(settings.contactEmail)
    ? settings.contactEmail
    : "";
  return {
    eyebrow: text(cfg, "contactEyebrow", CONTACT_DEFAULTS.contactEyebrow),
    heading: text(cfg, "contactHeading", CONTACT_DEFAULTS.contactHeading),
    text: text(cfg, "contactText", CONTACT_DEFAULTS.contactText),
    phoneHeading: text(cfg, "phoneHeading", CONTACT_DEFAULTS.phoneHeading),
    phoneLines: realLines(text(cfg, "phoneLines", "")),
    locationHeading: text(cfg, "locationHeading", CONTACT_DEFAULTS.locationHeading),
    locationLines: lines(
      text(cfg, "locationLines", resolveLocationLine(settings))
    ),
    emailHeading: text(cfg, "emailHeading", CONTACT_DEFAULTS.emailHeading),
    emailLines: realLines(text(cfg, "emailLines", ownerEmail)),
    hoursHeading: text(cfg, "hoursHeading", CONTACT_DEFAULTS.hoursHeading),
    hoursLines: realLines(text(cfg, "hoursLines", settings.supportHours?.trim() ?? "")),
    socialHeading: text(cfg, "socialHeading", CONTACT_DEFAULTS.socialHeading),
    socialLinks: normalizeSocialLinks(cfg.socialLinks),
    formTitle: text(cfg, "formTitle", CONTACT_DEFAULTS.formTitle),
    formSubtitle: text(cfg, "formSubtitle", CONTACT_DEFAULTS.formSubtitle),
    formButtonLabel: text(cfg, "formButtonLabel", CONTACT_DEFAULTS.formButtonLabel),
    formSuccessMessage: text(cfg, "formSuccessMessage", CONTACT_DEFAULTS.formSuccessMessage),
    formConsentNote: text(cfg, "formConsentNote", CONTACT_DEFAULTS.formConsentNote),
  };
}

export function resolveFaqListHeading(pageDoc: PageDocument | null | undefined) {
  const cfg = heroConfigOf(pageDoc);
  return {
    eyebrow: text(cfg, "faqListEyebrow", FAQ_LIST_DEFAULTS.faqListEyebrow),
    heading: text(cfg, "faqListHeading", FAQ_LIST_DEFAULTS.faqListHeading),
    subtitle: text(cfg, "faqListSubtitle", FAQ_LIST_DEFAULTS.faqListSubtitle),
  };
}

export function resolveBlogSidebarContent(pageDoc: PageDocument | null | undefined) {
  const cfg = heroConfigOf(pageDoc);
  const perPage =
    typeof cfg.blogPostsPerPage === "number" && Number.isFinite(cfg.blogPostsPerPage)
      ? Math.min(12, Math.max(2, Math.round(cfg.blogPostsPerPage)))
      : BLOG_SIDEBAR_DEFAULTS.blogPostsPerPage;
  const D = BLOG_SIDEBAR_DEFAULTS;
  return {
    categoriesHeading: text(cfg, "blogCategoriesHeading", D.blogCategoriesHeading),
    recentHeading: text(cfg, "blogRecentHeading", D.blogRecentHeading),
    archiveHeading: text(cfg, "blogArchiveHeading", D.blogArchiveHeading),
    tagsHeading: text(cfg, "blogTagsHeading", D.blogTagsHeading),
    promoTitle: text(cfg, "blogPromoTitle", D.blogPromoTitle),
    promoText: text(cfg, "blogPromoText", D.blogPromoText),
    promoLabel: text(cfg, "blogPromoLabel", D.blogPromoLabel),
    promoImageUrl: text(cfg, "blogPromoImageUrl", D.blogPromoImageUrl),
    promoHref: text(cfg, "blogPromoHref", D.blogPromoHref),
    postsPerPage: perPage,
    showSidebar: cfg.showBlogSidebar !== false,
    showSearch: cfg.showBlogSearch !== false,
  };
}

export type BlogSidebarContent = ReturnType<typeof resolveBlogSidebarContent>;
