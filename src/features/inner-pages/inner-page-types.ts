import type React from "react";
import type {
  BlogPost,
  CaseStudyItem,
  FaqItem,
  PageDocument,
  ServiceCategoryPillar,
  ServiceItem,
  SiteSettings,
  TeamMember,
} from "@/types/content";
import type { PageHeaderProps } from "@/components/ui/PageHeaderView";
import type { PageConversionBannerProps } from "@/components/sections/PageConversionBannerView";

/**
 * Phase 37 — the built-in inner pages (About, Services, Pricing, …) are split
 * into three parts that both the public route and the drag-and-drop page
 * builder render: the page header, the page's own content and the closing
 * banner. The owner's text blocks sit between the content and the banner.
 */

/** Published collections an inner page may list (only what it needs is loaded). */
export interface InnerPageData {
  blogPosts?: BlogPost[];
  caseStudies?: CaseStudyItem[];
  faqs?: FaqItem[];
  services?: ServiceItem[];
  pillars?: ServiceCategoryPillar[];
  teamMembers?: TeamMember[];
}

export interface InnerPageContext {
  settings: SiteSettings;
  /** The live page document (already checked with isPageDocumentLive), or null. */
  pageDoc: PageDocument | null;
  data: InnerPageData;
}

export interface InnerPageParts {
  /** Classes of the page wrapper (page-specific styles hang off these). */
  className: string;
  header: Omit<PageHeaderProps, "block">;
  body: React.ReactNode;
  banner: PageConversionBannerProps;
  /**
   * Phase 44 (C7): the FAQs this page really SHOWS — the public route emits
   * FAQPage structured data from exactly these (never for hidden FAQs).
   */
  faqsShown?: FaqItem[];
}

export type InnerPageRenderer = (ctx: InnerPageContext) => InnerPageParts;
