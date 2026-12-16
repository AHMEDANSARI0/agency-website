"use client";

import React from "react";
import type { PublishStatus, SeoMetadataFields } from "@/types/content";
import { computeSeoCompleteness, type SeoCheckInput } from "@/features/admin/cms/cms-helpers";
import { IndexQualityPanel } from "@/features/admin/seo/IndexQualityPanel";
import { useSiteSeoOthers } from "@/features/admin/seo/use-site-seo-others";
import { evaluateIndexQuality } from "@/lib/seo/index-quality";

/**
 * Phase 44 (C6) — index-quality warnings for service and case-study editors.
 * Their pages are mostly template text + fixed calls to action, so only the
 * title / description / readiness / indexability rules apply here.
 */
export function CmsIndexQuality(props: {
  path: string;
  checkInput: SeoCheckInput;
  status: PublishStatus;
  savedSeo?: SeoMetadataFields | null;
  siblings: { id: string; path: string; title: string; description: string }[];
  currentId: string;
  imagesMissingAlt?: number;
}) {
  const siteOthers = useSiteSeoOthers();
  const origin = typeof window === "undefined" ? "https://www.montolab.com" : window.location.origin;
  const { checkInput } = props;
  const report = evaluateIndexQuality({
    path: props.path,
    title: checkInput.seoTitle?.trim() || checkInput.title,
    description: checkInput.seoDescription?.trim() || checkInput.summary,
    hasH1: Boolean(checkInput.title.trim()),
    bodyText: checkInput.bodyText ?? "",
    internalLinkCount: 1,
    imagesMissingAlt: props.imagesMissingAlt ?? 0,
    readinessScore: computeSeoCompleteness(checkInput).score,
    others: [...siteOthers, ...props.siblings.filter((s) => s.id !== props.currentId)],
    noIndex: Boolean(props.savedSeo?.noIndex),
    canonicalUrl: props.savedSeo?.canonicalUrl ?? null,
    siteOrigin: origin,
    liveAfterPublish: props.status === "published",
    templateBody: true,
  });
  return <IndexQualityPanel report={report} />;
}
