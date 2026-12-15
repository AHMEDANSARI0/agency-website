"use client";

import React from "react";
import type { Config, Field } from "@puckeditor/core";
import type { PageSectionType } from "@/types/content";
import { BuilderSectionCanvas } from "@/features/admin/builder/BuilderSectionCanvas";
import { InnerBuilderCanvas } from "@/features/admin/builder/InnerBuilderCanvas";
import { useBuilderContext } from "@/features/admin/builder/builder-context";
import { INNER_CONTENT_TYPE } from "@/features/admin/builder/inner-puck-data";
import {
  INNER_BANNER_FIELDS,
  innerContentFields,
  innerHeaderFields,
} from "@/features/inner-pages/inner-page-fields";
import type { InnerBuilderSlug } from "@/features/inner-pages/inner-page-slugs";
import { specToField, toggleField } from "@/features/admin/builder/builder-fields";
import {
  HOME_CORE_TYPES,
  INNER_ITEM_LABELS,
  builderSectionsFor,
} from "@/features/admin/builder/builder-sections";
import { defaultSectionTitle, type BuilderPageKind } from "@/features/admin/builder/puck-data";
import { CONTENT_BLOCK_BUILDER_SPECS } from "@/features/admin/builder/builder-blocks";
import { CONTENT_BLOCK_TYPE, contentBlockMeta } from "@/features/content-blocks/content-blocks";

/**
 * Phase 41 (A11) — one Puck component per content-block design. They are
 * stored as `content_block` sections; `render` gets the props with the design.
 */
function contentBlockComponents(
  render: (puckType: string, label: string, props: Record<string, unknown>) => React.ReactElement
): Config["components"] {
  const components: Config["components"] = {};
  for (const spec of CONTENT_BLOCK_BUILDER_SPECS) {
    const meta = contentBlockMeta(spec.kind);
    const fields: Record<string, Field> = {
      visible: toggleField("Show on live site", true),
      title: { type: "text", label: "Heading" },
      subtitle: { type: "textarea", label: "Text under heading" },
    };
    for (const f of spec.fields) fields[f.key] = specToField(f);
    components[spec.puckType] = {
      label: spec.label,
      fields,
      defaultProps: {
        title: meta.defaults.title,
        subtitle: meta.defaults.subtitle,
        visible: true,
        block: spec.kind,
        ...structuredClone(meta.defaults.config),
      },
      render: (props: Record<string, unknown>) => render(spec.puckType, spec.label, { ...props, block: spec.kind }),
    };
  }
  return components;
}

const BLOCK_CATEGORY = {
  title: "Content blocks",
  components: CONTENT_BLOCK_BUILDER_SPECS.map((s) => s.puckType),
  defaultExpanded: true,
};

/**
 * The site's scroll-reveal hides `[data-reveal]` until its runtime marks them
 * in view; that runtime does not run in the builder, so show everything.
 */
export const BUILDER_CANVAS_CSS =
  "[data-mt-builder-canvas] [data-reveal],[data-mt-builder-canvas] [data-reveal]:not(.in)," +
  "[data-mt-builder-canvas] .mt-wave-char" +
  "{opacity:1!important;transform:none!important;clip-path:none!important}";

/** The canvas page wrapper: same shell classes as the live site layout. */
function BuilderCanvasRoot({ kind, children }: { kind: BuilderPageKind; children: React.ReactNode }) {
  const { live } = useBuilderContext();
  const wrapper =
    kind === "home"
      ? { id: "of-home-sections-root", className: "mt-light-surface bg-canvas text-ink-body" }
      : kind === "inner"
        ? // Phase 37: the page's own wrapper classes (its styles hang off them).
          { className: live.innerParts?.className ?? "mt-light-surface bg-canvas text-ink-body" }
        : { "data-custom-page": "", className: "mt-light-surface bg-canvas text-ink-body" };
  return (
    <div
      data-mt-builder-canvas={kind}
      data-mt-palette="default"
      className="mt-site-shell mt-light-surface min-h-screen bg-canvas text-ink-body"
      style={{ "--mt-home-nav-height": "88px" } as React.CSSProperties}
    >
      <style dangerouslySetInnerHTML={{ __html: BUILDER_CANVAS_CSS }} />
      <div {...wrapper}>{children}</div>
    </div>
  );
}

/**
 * Phase 36 — Puck config for a page kind. One Puck component per section
 * type; each renders through BuilderSectionCanvas, i.e. the live-site markup.
 */
export function createBuilderConfig(
  kind: BuilderPageKind,
  inner?: { slug: InnerBuilderSlug; headerVariant: "editorial" | "image" }
): Config {
  if (kind === "inner" && inner) return createInnerBuilderConfig(inner.slug, inner.headerVariant);
  const specs = builderSectionsFor(kind);
  const labels = Object.fromEntries(specs.map((s) => [s.type, s.label]));
  const components: Config["components"] = {};

  for (const spec of specs) {
    const fields: Record<string, Field> = {
      visible: toggleField("Show on live site", true),
      // The home hero headline keeps its line breaks (Enter = new line).
      title:
        kind === "home" && spec.type === "hero"
          ? { type: "textarea", label: `${spec.titleLabel} (Enter = new line)` }
          : { type: "text", label: spec.titleLabel },
      subtitle: { type: "textarea", label: spec.subtitleLabel },
    };
    for (const f of spec.fields) fields[f.key] = specToField(f);

    const type = spec.type as PageSectionType;
    components[type] = {
      label: spec.label,
      fields,
      defaultProps: {
        title: defaultSectionTitle(type, labels),
        subtitle: "",
        visible: true,
        // New closing banners on the home page are switched on (that's why they were added).
        ...(kind === "home" && type === "cta_banner" ? { showStandaloneCta: true } : {}),
      },
      render: (props: Record<string, unknown>) => (
        <BuilderSectionCanvas type={type} label={spec.label} props={props} />
      ),
    };
  }

  Object.assign(
    components,
    contentBlockComponents((_puckType, label, props) => (
      <BuilderSectionCanvas type={CONTENT_BLOCK_TYPE} label={label} props={props} />
    ))
  );

  const all = specs.map((s) => s.type);
  const categories: Config["categories"] =
    kind === "home"
      ? {
          main: { title: "Main sections", components: HOME_CORE_TYPES, defaultExpanded: true },
          blocks: BLOCK_CATEGORY,
          more: { title: "More sections", components: all.filter((t) => !HOME_CORE_TYPES.includes(t)), defaultExpanded: true },
        }
      : {
          sections: { title: "Sections", components: all, defaultExpanded: true },
          blocks: BLOCK_CATEGORY,
        };

  return {
    categories,
    components,
    root: {
      fields: {},
      render: ({ children }: { children?: React.ReactNode }) => (
        <BuilderCanvasRoot kind={kind}>{children}</BuilderCanvasRoot>
      ),
    },
  };
}

/** Fixed items of an inner page: not draggable, duplicable, removable or addable. */
const FIXED = { drag: false, duplicate: false, delete: false, insert: false } as const;

/**
 * Phase 37 — Puck config for a built-in inner page: the page header, the
 * page's own content and the closing banner are fixed; text blocks can be
 * added and dragged between the content and the banner.
 */
function createInnerBuilderConfig(slug: InnerBuilderSlug, headerVariant: "editorial" | "image"): Config {
  const textSpec = builderSectionsFor("inner")[0];
  const withFields = (specs: Parameters<typeof specToField>[0][]) =>
    Object.fromEntries(specs.map((f) => [f.key, specToField(f)])) as Record<string, Field>;
  const render = (type: string) =>
    function InnerItem(props: Record<string, unknown>) {
      return <InnerBuilderCanvas type={type} label={INNER_ITEM_LABELS[type] ?? type} props={props} />;
    };

  const components: Config["components"] = {
    hero: {
      label: INNER_ITEM_LABELS.hero,
      permissions: FIXED,
      fields: {
        visible: toggleField("Show the page header", true),
        title: { type: "textarea", label: "Page heading" },
        subtitle: { type: "textarea", label: "Text under the heading" },
        ...withFields(innerHeaderFields(headerVariant)),
      },
      render: render("hero"),
    },
    [INNER_CONTENT_TYPE]: {
      label: INNER_ITEM_LABELS.inner_content,
      permissions: FIXED,
      fields: withFields(innerContentFields(slug)),
      render: render(INNER_CONTENT_TYPE),
    },
    rich_text: {
      label: textSpec.label,
      fields: {
        visible: toggleField("Show on live site", true),
        title: { type: "text", label: textSpec.titleLabel },
        subtitle: { type: "textarea", label: textSpec.subtitleLabel },
        ...withFields(textSpec.fields),
      },
      defaultProps: {
        title: "New text block",
        subtitle: "",
        visible: true,
        markdown: "Write your text here.\n\n- A list item\n- Another item",
      },
      render: render("rich_text"),
    },
    cta_banner: {
      label: INNER_ITEM_LABELS.cta_banner,
      permissions: FIXED,
      fields: {
        visible: toggleField("Show the closing banner", true),
        title: { type: "text", label: "Heading" },
        subtitle: { type: "textarea", label: "Text under the heading" },
        ...withFields(INNER_BANNER_FIELDS),
      },
      render: render("cta_banner"),
    },
    // Phase 41: content blocks go between the page content and the banner, like text blocks.
    ...contentBlockComponents((puckType, label, props) => (
      <InnerBuilderCanvas type={puckType} label={label} props={props} />
    )),
  };

  return {
    categories: {
      blocks: { title: "Add to this page", components: ["rich_text", ...BLOCK_CATEGORY.components], defaultExpanded: true },
      other: { visible: false },
    },
    components,
    root: {
      fields: {},
      render: ({ children }: { children?: React.ReactNode }) => (
        <BuilderCanvasRoot kind="inner">{children}</BuilderCanvasRoot>
      ),
    },
  };
}
