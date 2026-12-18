"use client";

import React from "react";
import type { PageSectionBlock } from "@/types/content";
import { PageHeaderView } from "@/components/ui/PageHeaderView";
import { PageConversionBannerView } from "@/components/sections/PageConversionBannerView";
import { builderPropsToSection } from "@/features/admin/builder/puck-data";
import { useBuilderContext } from "@/features/admin/builder/builder-context";
import { BuilderBlockPreview } from "@/features/admin/builder/BuilderBlockPreview";
import { isEmptyRichTextSection } from "@/features/content-blocks/content-blocks";
import { blockContactInfo, kindFromPuckType } from "@/features/content-blocks/content-blocks";
import {
  BuilderItemFrame,
  BuilderNotice,
  SectionErrorBoundary,
} from "@/features/admin/builder/BuilderSectionCanvas";
import {
  INNER_BANNER_KEYS,
  INNER_CONTENT_TYPE,
  INNER_HEADER_KEYS,
  builderPageDoc,
  effectiveHeaderSubtitle,
} from "@/features/admin/builder/inner-puck-data";

const pickKeys = (config: Record<string, unknown>, keys: string[]) =>
  Object.fromEntries(Object.entries(config).filter(([k]) => keys.includes(k)));

/**
 * Phase 37 — one item of a built-in inner page in the builder canvas. Header,
 * content and banner come from the same page renderer the public route uses
 * (fed with the current edits); text blocks use the live text-block markup.
 */
export function InnerBuilderCanvas({
  type,
  label,
  props,
}: {
  type: string;
  label: string;
  props: Record<string, unknown>;
}) {
  const { preview, live } = useBuilderContext();
  const parts = live.innerParts;
  const defaults = preview.innerDefaults;
  if (!parts || !defaults) return null;
  const slug = preview.slug;
  const visible = props.visible !== false;
  const id = typeof props.id === "string" ? props.id : `${slug}_${type}`;

  let rendered: React.ReactNode = null;
  let emptyText = "This part has nothing to show yet.";
  const blockKind = kindFromPuckType(type);
  if (blockKind) {
    // Phase 41: content blocks — the same markup as the live page.
    // Phase 47: grey example while empty + "hidden on live site" badge (same as custom pages).
    const section = { ...builderPropsToSection("content_block", { ...props, block: blockKind }), isVisible: true };
    rendered = <BuilderBlockPreview section={section} contact={blockContactInfo(preview.settings)} />;
  } else if (type === INNER_CONTENT_TYPE) {
    rendered = parts.body;
  } else if (type === "hero") {
    const section = builderPropsToSection("hero", props);
    const block: PageSectionBlock = {
      ...section,
      // The canvas shows hidden items too (dimmed, with a badge).
      isVisible: true,
      subtitle:
        effectiveHeaderSubtitle(props.subtitle, defaults, String(parts.header.description ?? "")) ??
        String(parts.header.description ?? ""),
      config: pickKeys(section.config, INNER_HEADER_KEYS),
    };
    rendered = <PageHeaderView {...parts.header} headerBlock={block} />;
  } else if (type === "cta_banner") {
    const section = builderPropsToSection("cta_banner", props);
    const block: PageSectionBlock = {
      ...section,
      isVisible: true,
      config: pickKeys(section.config, INNER_BANNER_KEYS),
    };
    rendered = (
      <PageConversionBannerView {...parts.banner} pageDoc={builderPageDoc(slug, slug, [block])} />
    );
  } else if (type === "rich_text") {
    const block: PageSectionBlock = { ...builderPropsToSection("rich_text", props), isVisible: true };
    // Phase 47: an empty text block is skipped on the live site — say so instead of showing nothing.
    emptyText = "Hidden on live site: write a heading or some text in the panel on the right.";
    rendered = isEmptyRichTextSection(block) ? null : (
      <PageConversionBannerView
        {...parts.banner}
        onlyExplicitCta
        pageDoc={builderPageDoc(slug, slug, [block])}
      />
    );
  }

  return (
    <BuilderItemFrame id={id} type={blockKind ? "content_block" : type} visible={visible}>
      {rendered ? (
        <SectionErrorBoundary label={label}>{rendered}</SectionErrorBoundary>
      ) : (
        <BuilderNotice tone="muted" title={label}>
          {emptyText}
        </BuilderNotice>
      )}
    </BuilderItemFrame>
  );
}
