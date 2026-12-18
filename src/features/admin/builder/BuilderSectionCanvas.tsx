"use client";

import React from "react";
import type { PageSectionType } from "@/types/content";
import { renderCustomPageSection } from "@/features/page-sections/custom-page-sections-view";
import { builderPropsToSection } from "@/features/admin/builder/puck-data";
import { useBuilderContext } from "@/features/admin/builder/builder-context";
import { contentBlockEmptyReason } from "@/features/admin/builder/builder-blocks";
import { BuilderBlockPreview } from "@/features/admin/builder/BuilderBlockPreview";
import { blockContactInfo } from "@/features/content-blocks/content-blocks";

/** Keeps one broken section from taking the whole editor down. */
export class SectionErrorBoundary extends React.Component<
  { label: string; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("[page builder] section preview failed", error);
  }
  render() {
    if (this.state.failed) {
      return (
        <BuilderNotice tone="warning" title={`${this.props.label}: preview unavailable`}>
          This section couldn’t be previewed here. Its settings still save normally — check
          it on the live page after publishing.
        </BuilderNotice>
      );
    }
    return this.props.children;
  }
}

export function BuilderNotice({
  tone,
  title,
  children,
}: {
  tone: "muted" | "warning";
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-[1840px] px-3 py-3 sm:px-6">
      <div
        data-builder-notice={tone}
        className={`rounded-2xl border-2 border-dashed px-5 py-6 text-center font-sans text-sm ${
          tone === "warning"
            ? "border-[#E8A23A] bg-[#FFF8EC] text-[#6B4A10]"
            : "border-[#C9CCD4] bg-[#F6F7F9] text-[#4A4F5C]"
        }`}
      >
        <p className="font-semibold">{title}</p>
        <p className="mx-auto mt-1 max-w-xl text-[13px] leading-relaxed">{children}</p>
      </div>
    </div>
  );
}

/** Why a section renders nothing — shown in the canvas so it stays clickable. */
function emptyReason(type: PageSectionType, config: Record<string, unknown>): string {
  if (type === "how_it_works" || type === "team_preview") {
    return "No published team members yet — add them in Admin → Content → Team.";
  }
  if (type === "testimonials" || type === "founder_intro") {
    return "No published client quotes yet — add them in Admin → Content → Testimonials.";
  }
  if (type === "faq_section") return "No published FAQs yet — add them in Admin → Content → FAQs.";
  if (type === "content_block") return contentBlockEmptyReason(config);
  return "This section has nothing to show yet, so it is skipped on the live site.";
}

/** One page section in the Puck canvas — the same markup the live site renders. */
export function BuilderSectionCanvas({
  type,
  label,
  props,
}: {
  type: PageSectionType;
  label: string;
  props: Record<string, unknown>;
}) {
  const { preview } = useBuilderContext();
  const section = builderPropsToSection(type, props);

  // Phase 47: content blocks show a grey example while empty + a "hidden on live site" badge.
  if (type === "content_block") {
    return (
      <BuilderItemFrame id={section.id} type={section.type} visible={section.isVisible}>
        <SectionErrorBoundary label={label}>
          <BuilderBlockPreview section={{ ...section, isVisible: true }} contact={blockContactInfo(preview.settings)} />
        </SectionErrorBoundary>
      </BuilderItemFrame>
    );
  }

  const rendered = renderCustomPageSection(section, {
    settings: preview.settings,
    pageTitle: preview.pageTitle,
    collections: preview.collections,
  });

  const body = rendered ? (
    <SectionErrorBoundary label={label}>{rendered}</SectionErrorBoundary>
  ) : (
    <BuilderNotice tone="muted" title={label}>
      {emptyReason(type, section.config)}
    </BuilderNotice>
  );

  return (
    <BuilderItemFrame id={section.id} type={section.type} visible={section.isVisible}>
      {body}
    </BuilderItemFrame>
  );
}

/** Wrapper of one canvas item: section markers + the "hidden" badge. */
export function BuilderItemFrame({
  id,
  type,
  visible,
  children,
}: {
  id: string;
  type: string;
  visible: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      data-ve-section-id={id}
      data-ve-section-type={type}
      data-of-theme-spacing={type === "hero" ? undefined : "true"}
      data-builder-hidden={visible ? undefined : "true"}
      className="relative"
    >
      {!visible && (
        <div className="pointer-events-none absolute left-3 top-3 z-[60] rounded-full bg-[#1F2937] px-3 py-1 font-sans text-[11px] font-semibold uppercase tracking-wide text-white shadow">
          Hidden on live site
        </div>
      )}
      <div className={visible ? undefined : "opacity-40"}>{children}</div>
    </div>
  );
}
