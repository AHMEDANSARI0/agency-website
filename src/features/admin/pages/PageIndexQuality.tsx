"use client";

import React from "react";
import type { PageListRow, PageDetailsForm } from "@/features/admin/pages/page-list";
import { IndexQualityPanel } from "@/features/admin/seo/IndexQualityPanel";
import { useSiteSeoOthers } from "@/features/admin/seo/use-site-seo-others";
import { evaluateIndexQuality, sectionsContentStats } from "@/lib/seo/index-quality";

/**
 * Phase 44 (C6) — index-quality warnings in Pages → Title & SEO, judged on the
 * page's latest (draft) design — that is what "Publish" makes live.
 */
export function PageIndexQuality({ row, form }: { row: PageListRow; form: PageDetailsForm }) {
  const siteOthers = useSiteSeoOthers();
  const origin = typeof window === "undefined" ? "https://www.montolab.com" : window.location.origin;
  const sections = row.doc?.draftSections ?? row.doc?.sections ?? [];
  const builtIn = row.kind === "built-in";
  const stats = sectionsContentStats(sections, origin, { builtInHeader: builtIn });
  const known = siteOthers.find((o) => o.path === row.path);
  const hero = sections.find((s) => s.type === "hero");
  const title = form.seoTitle.trim() || (builtIn ? known?.title || form.title : form.title);
  const description = form.seoDescription.trim() || (builtIn ? known?.description || "" : hero?.subtitle?.trim() || known?.description || "");
  const scheduledAt = form.scheduledFor ? new Date(form.scheduledFor).getTime() : NaN;
  const report = evaluateIndexQuality({
    path: row.path,
    title,
    description,
    hasH1: stats.hasH1,
    bodyText: stats.text,
    internalLinkCount: stats.internalLinks,
    imagesMissingAlt: stats.imagesMissingAlt,
    others: siteOthers,
    noIndex: form.noIndex,
    canonicalUrl: form.canonicalUrl,
    siteOrigin: origin,
    liveAfterPublish: !Number.isFinite(scheduledAt) || scheduledAt <= Date.now(),
    templateBody: builtIn,
  });
  return <IndexQualityPanel report={report} />;
}
