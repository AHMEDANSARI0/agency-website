import type { SiteSettings } from "@/types/content";
import type { BuilderFieldSpec } from "@/features/admin/builder/builder-sections";
import { getInnerPageDefaults, type InnerPageDefaults } from "@/features/pages/inner-page-defaults";
import {
  BLOG_SIDEBAR_DEFAULTS,
  CONTACT_DEFAULTS,
  FAQ_LIST_DEFAULTS,
} from "@/features/pages/inner-page-extras";
import { labelDefault, PAGE_LABEL_GROUPS } from "@/features/pages/page-labels";
import { ALWAYS_SHOWN_KEYS } from "@/features/pages/hidden-texts";
import { hasConfiguredContactEmail } from "@/lib/placeholders";
import type { InnerBuilderSlug } from "@/features/inner-pages/inner-page-slugs";
import { resolveLocationLine } from "@/lib/site/location-line";

/**
 * Phase 37 — what the page builder shows for a built-in inner page.
 *
 * Everything is stored exactly where the site already reads it: the page
 * header settings, the page-content texts (resolveInnerPageCopy), the Contact
 * / FAQ / Blog extras and the "page texts" all live in the page's "hero"
 * section config. The builder splits that one block into a "Page header" and
 * a "Page content" item for the owner, then merges them back on save.
 */

const heading = (id: string, label: string): BuilderFieldSpec => ({
  key: `_note_h_${id}` as `_note_${string}`,
  kind: "note",
  label,
  text: "",
  heading: true,
});
const note = (id: string, text: string, href?: string, linkLabel?: string): BuilderFieldSpec => ({
  key: `_note_${id}` as `_note_${string}`,
  kind: "note",
  label: "Note",
  text,
  ...(href ? { href, linkLabel } : {}),
});

/**
 * Page header settings (hero config). Phase 48: the fields open with what the
 * page shows; emptying a text hides it (the heading itself is required).
 */
export function innerHeaderFields(defaultVariant: "editorial" | "image"): BuilderFieldSpec[] {
  return [
    { key: "badgeLabel", kind: "text", label: "Small label above the heading (empty = hidden)" },
    {
      key: "bannerVariant",
      kind: "select",
      label: "Header style",
      defaultValue: defaultVariant,
      options: [
        { value: "editorial", label: "Light (text only)" },
        { value: "image", label: "Dark with image" },
      ],
    },
    { key: "bannerImageUrl", kind: "image", label: "Header image (dark style)" },
    { key: "watermarkLabel", kind: "text", label: "Big background word (empty = hidden)" },
    { key: "hideHeaderButtons", kind: "toggle", label: "Hide the header buttons", defaultValue: false },
    note("hdr_buttons", "These are the header buttons visitors see. Change the text or link, or empty a button’s text to remove that button."),
    { key: "ctaLabel", kind: "text", label: "Main button text" },
    { key: "ctaHref", kind: "link", label: "Main button link", placeholder: "/contact?intent=call" },
    { key: "secondaryCtaLabel", kind: "text", label: "Second button text" },
    { key: "secondaryCtaHref", kind: "link", label: "Second button link", placeholder: "/demos" },
  ];
}

/** Closing banner settings (cta_banner config). Phase 48: open with the live values; empty text = hidden. */
export const INNER_BANNER_FIELDS: BuilderFieldSpec[] = [
  { key: "badgeLabel", kind: "text", label: "Small label above the heading (empty = hidden)" },
  { key: "ctaLabel", kind: "text", label: "Main button text (empty = hidden)" },
  { key: "ctaHref", kind: "link", label: "Main button link", placeholder: "/contact" },
  { key: "secondaryCtaLabel", kind: "text", label: "Second button text (empty = hidden)" },
  { key: "secondaryCtaHref", kind: "link", label: "Second button link", placeholder: "/demos" },
];

type CopyKey = Exclude<keyof InnerPageDefaults, "innerCards">;
type CopyField = [CopyKey, string, ("text" | "textarea" | "toggle")?];

const cards = (label: string, opts: { tag?: string; bullets?: boolean } = {}): BuilderFieldSpec => ({
  key: "innerCards",
  kind: "cards",
  label,
  ...(opts.tag ? { tagLabel: opts.tag } : {}),
  ...(opts.bullets ? { bullets: true } : {}),
});

const LEGAL: { copy: CopyField[]; extra: BuilderFieldSpec[] } = {
  copy: [
    ["sectionEyebrow", "Effective date line (under the page title)"],
    ["showBodySection", "Show the contact paragraph", "toggle"],
    ["cardTitle", "Contact paragraph — heading"],
    ["bodyParagraph1", "Contact paragraph — text (the contact email / link is added after it)", "textarea"],
    ["bodyParagraph2", "Contact paragraph — extra text", "textarea"],
  ],
  extra: [cards("Clauses (heading + text)")],
};

/** Per page: the content texts it really shows, in page order. */
const PAGE_CONTENT: Record<InnerBuilderSlug, { copy: CopyField[]; extra: BuilderFieldSpec[] }> = {
  about: {
    copy: [
      ["showBodySection", "Show this content section", "toggle"],
      ["sectionEyebrow", "Small label"],
      ["sectionHeading", "Heading", "textarea"],
      ["accentPhrase", "Highlighted words (colour gradient)"],
      ["sectionHeadingSuffix", "Words after the highlight", "textarea"],
      ["cardEyebrow", "Main card — small label"],
      ["cardTitle", "Main card — title"],
      ["bodyParagraph1", "Main card — paragraph 1", "textarea"],
      ["bodyParagraph2", "Main card — paragraph 2", "textarea"],
      ["bodyParagraph3", "Main card — paragraph 3", "textarea"],
      ["showSecondarySection", "Show the dark card", "toggle"],
      ["secondaryEyebrow", "Dark card — small label"],
      ["secondaryHeading", "Dark card — heading", "textarea"],
      ["secondaryDescription", "Dark card — text", "textarea"],
    ],
    extra: [cards("Principles list", { tag: "Number" })],
  },
  services: {
    copy: [
      ["showBodySection", "Show the services list", "toggle"],
      ["sectionEyebrow", "Services list — small label"],
      ["sectionHeading", "Services list — heading", "textarea"],
      ["bodyParagraph1", "Services list — intro text", "textarea"],
      ["showSecondarySection", "Show “included in every project”", "toggle"],
      ["secondaryEyebrow", "Included — small label"],
      ["secondaryHeading", "Included — heading", "textarea"],
      ["secondaryDescription", "Included — text", "textarea"],
    ],
    extra: [
      cards("Included deliverables (cards)"),
      note("services", "The services themselves are edited in Admin → Content → Services.", "/admin/content/services", "Open Services"),
    ],
  },
  solutions: {
    copy: [],
    extra: [
      cards("Industry cards (in order — empty fields keep the built-in text)", { tag: "Badge" }),
      note("solutions", "The two service links of each industry come from your published services (Admin → Content → Services)."),
    ],
  },
  "case-studies": {
    copy: [
      ["showBodySection", "Show the note above the projects", "toggle"],
      ["sectionEyebrow", "Note — bold start"],
      ["sectionHeading", "Note — text", "textarea"],
    ],
    extra: [
      note("cases", "Projects are edited in Admin → Content → Case studies.", "/admin/content/case-studies", "Open Case studies"),
    ],
  },
  pricing: {
    copy: [
      ["showBodySection", "Show “what shapes the price”", "toggle"],
      ["sectionEyebrow", "Small label"],
      ["sectionHeading", "Heading", "textarea"],
      ["bodyParagraph1", "Intro text", "textarea"],
      ["showSecondarySection", "Show the FAQ list", "toggle"],
    ],
    extra: [
      cards("Price factor cards"),
      note("pricing", "Plans and prices are edited in Admin → Settings → Pricing; the questions in Admin → Content → FAQs.", "/admin/settings", "Open Settings"),
    ],
  },
  "how-it-works": {
    copy: [],
    extra: [
      cards("Phase cards", { tag: "Phase label", bullets: true }),
      note("hiw", "Inside the two interactive tools (pipeline diagram, before/after switch) the demo data stays as designed — their headings are below."),
    ],
  },
  demos: {
    copy: [["showBodySection", "Show the highlight cards", "toggle"]],
    extra: [cards("Highlight cards")],
  },
  blog: {
    copy: [],
    extra: [
      heading("blog_sidebar", "Sidebar & layout"),
      { key: "blogPostsPerPage", kind: "number", label: "Posts per page", min: 2, max: 12 },
      { key: "showBlogSidebar", kind: "toggle", label: "Show the right sidebar", defaultValue: true },
      { key: "showBlogSearch", kind: "toggle", label: "Show the search box", defaultValue: true },
      { key: "blogCategoriesHeading", kind: "text", label: "Categories box title (empty = no title)" },
      { key: "blogRecentHeading", kind: "text", label: "Recent posts title" },
      { key: "blogArchiveHeading", kind: "text", label: "Archive title" },
      { key: "blogTagsHeading", kind: "text", label: "Tags title" },
      { key: "blogPromoTitle", kind: "text", label: "Promo card title" },
      { key: "blogPromoText", kind: "textarea", label: "Promo card text" },
      { key: "blogPromoLabel", kind: "text", label: "Promo button text" },
      { key: "blogPromoHref", kind: "link", label: "Promo link" },
      { key: "blogPromoImageUrl", kind: "image", label: "Promo card image" },
      note("blog", "Articles are written in Admin → Content → Blog.", "/admin/content/blog", "Open Blog"),
    ],
  },
  team: {
    copy: [
      ["sectionEyebrow", "Small label"],
      ["sectionHeading", "Heading", "textarea"],
    ],
    extra: [note("team", "Team members are edited in Admin → Content → Team (this part hides when nobody is published).", "/admin/content/team", "Open Team")],
  },
  faq: {
    copy: [],
    extra: [
      { key: "faqListEyebrow", kind: "text", label: "Small label above the questions" },
      { key: "faqListHeading", kind: "text", label: "Questions heading" },
      { key: "faqListSubtitle", kind: "textarea", label: "Questions intro paragraph" },
      note("faq", "The questions are edited in Admin → Content → FAQs.", "/admin/content/faqs", "Open FAQs"),
    ],
  },
  contact: {
    copy: [],
    extra: [
      { key: "contactEyebrow", kind: "text", label: "Small label" },
      { key: "contactHeading", kind: "textarea", label: "Big heading" },
      { key: "contactText", kind: "textarea", label: "Paragraph" },
      heading("contact_details", "Contact details"),
      { key: "phoneHeading", kind: "text", label: "Phone block title" },
      { key: "phoneLines", kind: "textarea", label: "Phone numbers (one per line, empty = hidden)" },
      { key: "locationHeading", kind: "text", label: "Location block title" },
      { key: "locationLines", kind: "textarea", label: "Address (one line per row, empty = hidden)" },
      { key: "emailHeading", kind: "text", label: "Email block title" },
      { key: "emailLines", kind: "textarea", label: "Emails (one per line, empty = hidden)" },
      { key: "hoursHeading", kind: "text", label: "Hours block title" },
      { key: "hoursLines", kind: "textarea", label: "Hours / response time (one per line, empty = hidden)" },
      { key: "socialHeading", kind: "text", label: "Social block title" },
      { key: "socialLinks", kind: "socialLinks", label: "Social icons" },
      heading("contact_form", "Contact form"),
      { key: "formTitle", kind: "text", label: "Form title" },
      { key: "formSubtitle", kind: "textarea", label: "Form subtitle" },
      { key: "formButtonLabel", kind: "text", label: "Button text" },
      { key: "formSuccessMessage", kind: "textarea", label: "Message after sending" },
      { key: "formConsentNote", kind: "textarea", label: "Consent text (before the Privacy Policy link)" },
    ],
  },
  "privacy-policy": LEGAL,
  "terms-of-service": LEGAL,
  "cookie-policy": LEGAL,
};

/**
 * Labels the builder edits elsewhere (they are the header buttons now), so
 * they are not listed twice in "Page content".
 */
const HEADER_BUTTON_LABEL_KEYS = new Set(["blogRssLabel", "svcDemoLabel", "svcDemoHref"]);

/** Fixed words / buttons / lists of the page template ("page texts", Phase 22 + 48). */
function pageTextFields(slug: InnerBuilderSlug): BuilderFieldSpec[] {
  return (PAGE_LABEL_GROUPS[slug] ?? []).flatMap((group) => {
    const fields = group.fields.filter((f) => !HEADER_BUTTON_LABEL_KEYS.has(f.key));
    if (fields.length === 0) return [];
    return [
      heading(`labels_${group.id}`, group.title),
      ...fields.map(
        (f): BuilderFieldSpec => ({
          key: f.key,
          kind: f.href ? "link" : f.multiline ? "textarea" : "text",
          label: f.required || ALWAYS_SHOWN_KEYS.includes(f.key) ? `${f.label} (required)` : f.label,
        })
      ),
    ];
  });
}

/** Phase 48: the first note of every "Page content" panel. */
const HIDE_NOTE = note(
  "hide_rule",
  "Every text here is what the page shows. Empty a text to hide it on the live page (empty links use the built-in link; fields marked “required” can’t be hidden)."
);

/** Fields of the "Page content" item for a page. */
export function innerContentFields(slug: InnerBuilderSlug): BuilderFieldSpec[] {
  const page = PAGE_CONTENT[slug];
  const copy = page.copy.map(
    ([key, label, kind]): BuilderFieldSpec =>
      kind === "toggle"
        ? { key, kind: "toggle", label, defaultValue: true }
        : { key, kind: kind ?? "text", label }
  );
  return [HIDE_NOTE, ...copy, ...page.extra, ...pageTextFields(slug)];
}

/** Phase 48: content keys whose empty value means "hidden" (text fields that may hide). */
export function innerHideableKeys(slug: InnerBuilderSlug): string[] {
  return innerContentFields(slug)
    .filter((f) => (f.kind === "text" || f.kind === "textarea") && !ALWAYS_SHOWN_KEYS.includes(f.key))
    .filter((f) => !(PAGE_LABEL_GROUPS[slug] ?? []).some((g) => g.fields.some((l) => l.key === f.key && l.required)))
    .map((f) => f.key);
}

/** Keys owned by the "Page content" item (everything else in the hero config is kept as is). */
export function innerContentKeys(slug: InnerBuilderSlug): string[] {
  return innerContentFields(slug)
    .filter((f) => f.kind !== "note")
    .map((f) => f.key);
}

/**
 * What the page shows when a content field was never edited. The builder
 * fills the fields with these, and a value equal to its default is not
 * stored — so the page keeps following the built-in text (e.g. a new company
 * name) until the owner really changes it.
 */
export function innerContentDefaults(
  slug: InnerBuilderSlug,
  settings: Pick<SiteSettings, "companyName" | "founderName" | "contactEmail" | "targetMarkets"> &
    Partial<Pick<SiteSettings, "supportHours" | "primaryCtaLabel" | "primaryCtaHref">>
): Record<string, unknown> {
  const copy = getInnerPageDefaults(slug, settings);
  const out: Record<string, unknown> = {};
  for (const [key] of PAGE_CONTENT[slug].copy) out[key] = copy[key];
  if (PAGE_CONTENT[slug].extra.some((f) => f.key === "innerCards")) {
    out.innerCards = structuredClone(copy.innerCards);
  }
  if (slug === "contact") {
    Object.assign(out, CONTACT_DEFAULTS, {
      locationLines: resolveLocationLine(settings),
      emailLines: hasConfiguredContactEmail(settings.contactEmail) ? settings.contactEmail : "",
      hoursLines: /\{\{/.test(settings.supportHours ?? "") ? "" : settings.supportHours ?? "",
      socialLinks: [],
    });
  }
  if (slug === "faq") Object.assign(out, FAQ_LIST_DEFAULTS);
  if (slug === "blog") Object.assign(out, BLOG_SIDEBAR_DEFAULTS);
  for (const group of PAGE_LABEL_GROUPS[slug] ?? []) {
    for (const f of group.fields) if (!HEADER_BUTTON_LABEL_KEYS.has(f.key)) out[f.key] = labelDefault(f, settings);
  }
  return out;
}
