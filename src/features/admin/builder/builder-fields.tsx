"use client";

import React from "react";
import { ExternalLink } from "lucide-react";
import { FieldLabel, type Field } from "@puckeditor/core";
import { AdminImageField } from "@/features/admin/page-builder/AdminImageField";
import { ProjectCardsEditor } from "@/features/admin/page-builder/ProjectCardsEditor";
import { SITE_LINKS_LIST_ID } from "@/features/admin/pages/SiteLinksDatalist";
import { SOCIAL_PLATFORMS } from "@/features/pages/inner-page-extras";
import type { BuilderFieldSpec } from "@/features/admin/builder/builder-sections";
import { BLOCK_ICONS, BLOCK_ICON_LABELS } from "@/features/content-blocks/content-blocks";

/**
 * Phase 36 — turns the builder field specs into Puck fields. Built-in Puck
 * fields where they fit; small custom fields for links (site-page
 * suggestions), on/off switches, images (upload + media library) and the
 * existing project-card editor.
 */

const INPUT =
  "w-full rounded-md border border-[#DCDEE3] bg-white px-3 py-2 text-[13px] text-[#1F2937] outline-none focus:border-[#5A67D8] focus:ring-2 focus:ring-[#5A67D8]/20";

function linkField(label: string, placeholder?: string): Field {
  return {
    type: "custom",
    label,
    render: ({ value, onChange, id, readOnly }) => (
      <FieldLabel label={label} el="div" readOnly={readOnly}>
        <input
          id={id}
          type="text"
          inputMode="url"
          list={SITE_LINKS_LIST_ID}
          value={typeof value === "string" ? value : ""}
          placeholder={placeholder}
          readOnly={readOnly}
          onChange={(e) => onChange(e.target.value)}
          className={INPUT}
        />
      </FieldLabel>
    ),
  };
}

export function toggleField(label: string, defaultValue: boolean): Field {
  return {
    type: "custom",
    label,
    render: ({ value, onChange, id, readOnly }) => {
      const checked = typeof value === "boolean" ? value : defaultValue;
      return (
        <label
          htmlFor={id}
          className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-[#DCDEE3] bg-white px-3 py-2.5 text-[13px] text-[#1F2937]"
        >
          <span>{label}</span>
          <span className="relative inline-flex shrink-0 items-center">
            <input
              id={id}
              type="checkbox"
              role="switch"
              className="peer sr-only"
              checked={checked}
              disabled={readOnly}
              onChange={(e) => onChange(e.target.checked)}
            />
            <span className="h-5 w-9 rounded-full bg-[#C9CCD4] transition-colors peer-checked:bg-[#2F855A] peer-focus-visible:ring-2 peer-focus-visible:ring-[#5A67D8]/40" />
            <span className="absolute left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" />
          </span>
        </label>
      );
    },
  };
}

function imageField(label: string): Field {
  return {
    type: "custom",
    label,
    render: ({ value, onChange }) => (
      <div data-builder-image-field="">
        <AdminImageField
          label={label}
          value={typeof value === "string" ? value : ""}
          onChange={(url) => onChange(url)}
        />
      </div>
    ),
  };
}

function noteField(spec: Extract<BuilderFieldSpec, { kind: "note" }>): Field {
  if (spec.heading) {
    return {
      type: "custom",
      label: spec.label,
      render: () => (
        <p
          data-builder-field-heading=""
          className="-mb-1 mt-2 border-t border-[#E3E5EA] pt-3 text-[11px] font-bold uppercase tracking-[0.08em] text-[#4A4F5C]"
        >
          {spec.label}
        </p>
      ),
    };
  }
  return {
    type: "custom",
    label: spec.label,
    render: () => (
      <p className="rounded-md border border-[#E3E5EA] bg-[#F6F7F9] px-3 py-2.5 text-[12px] leading-relaxed text-[#4A4F5C]">
        {spec.text}{" "}
        {spec.href && (
          <a
            href={spec.href}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#4C51BF] hover:underline"
          >
            {spec.linkLabel || "Open"} <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        )}
      </p>
    ),
  };
}

/** Phase 37: a list of short lines edited as one textarea (one per line). */
function linesField(label: string): Field {
  return {
    type: "custom",
    label,
    render: ({ value, onChange, id, readOnly }) => (
      <FieldLabel label={label} el="div" readOnly={readOnly}>
        <textarea
          id={id}
          rows={3}
          value={Array.isArray(value) ? value.join("\n") : ""}
          readOnly={readOnly}
          onChange={(e) => {
            const lines = e.target.value.split("\n");
            onChange(lines.every((l) => !l.trim()) ? [] : lines);
          }}
          className={INPUT}
        />
      </FieldLabel>
    ),
  };
}

export function specToField(spec: BuilderFieldSpec): Field {
  switch (spec.kind) {
    case "text":
      return { type: "text", label: spec.label, placeholder: spec.placeholder };
    case "textarea":
      return { type: "textarea", label: spec.label, placeholder: spec.placeholder };
    case "link":
      return linkField(spec.label, spec.placeholder);
    case "number":
      return { type: "number", label: spec.label, placeholder: spec.placeholder, min: spec.min, max: spec.max };
    case "toggle":
      return toggleField(spec.label, spec.defaultValue);
    case "select":
      return {
        type: "select",
        label: spec.label,
        // The default comes first so an unset value shows what the site really uses.
        options: [
          ...spec.options.filter((o) => o.value === spec.defaultValue),
          ...spec.options.filter((o) => o.value !== spec.defaultValue),
        ],
      };
    case "image":
      return imageField(spec.label);
    case "partners":
      return {
        type: "array",
        label: spec.label,
        max: 12,
        getItemSummary: (item: { name?: string }, i?: number) => item?.name || `Logo ${(i ?? 0) + 1}`,
        defaultItemProps: (i: number) => ({ id: `pm_${Date.now().toString(36)}_${i}`, name: "", subtext: "", badge: "", logoUrl: "" }),
        arrayFields: {
          name: { type: "text", label: "Name" },
          subtext: { type: "text", label: "Small text" },
          badge: { type: "text", label: "Badge" },
          logoUrl: imageField("Logo (optional)"),
        },
      } as Field;
    case "capabilities":
      return {
        type: "array",
        label: spec.label,
        max: 8,
        getItemSummary: (item: { title?: string }, i?: number) => item?.title || `Column ${(i ?? 0) + 1}`,
        defaultItemProps: (i: number) => ({ id: `cap_${Date.now().toString(36)}_${i}`, tag: `0${i + 1}`, title: "", description: "" }),
        arrayFields: {
          tag: { type: "text", label: "Number / tag" },
          title: { type: "text", label: "Title" },
          description: { type: "textarea", label: "Description" },
        },
      } as Field;
    case "projectCards":
      return {
        type: "custom",
        label: spec.label,
        render: ({ value, onChange }) => (
          <div data-builder-project-cards="">
            <FieldLabel label={spec.label} el="div">
              <ProjectCardsEditor value={value} onChange={(cards) => onChange(cards)} />
            </FieldLabel>
          </div>
        ),
      };
    case "cards": {
      const arrayFields: Record<string, Field> = {};
      if (spec.tagLabel) arrayFields.tag = { type: "text", label: spec.tagLabel };
      arrayFields.title = { type: "text", label: "Title" };
      arrayFields.description = { type: "textarea", label: "Text" };
      if (spec.bullets) arrayFields.bullets = linesField("Bullet points (one per line — empty = standard list)");
      return {
        type: "array",
        label: spec.label,
        max: 12,
        getItemSummary: (item: { title?: string }, i?: number) => item?.title || `Card ${(i ?? 0) + 1}`,
        defaultItemProps: (i: number) => ({
          id: `card_${Date.now().toString(36)}_${i}`,
          tag: `0${i + 1}`,
          title: "",
          description: "",
        }),
        arrayFields,
      } as Field;
    }
    case "socialLinks":
      return {
        type: "array",
        label: spec.label,
        max: 8,
        getItemSummary: (item: { platform?: string }, i?: number) =>
          SOCIAL_PLATFORMS.find((p) => p.id === item?.platform)?.label || `Icon ${(i ?? 0) + 1}`,
        defaultItemProps: (i: number) => ({ id: `social_${Date.now().toString(36)}_${i}`, platform: "facebook", url: "" }),
        arrayFields: {
          platform: {
            type: "select",
            label: "Network",
            options: SOCIAL_PLATFORMS.map((p) => ({ value: p.id, label: p.label })),
          },
          url: { type: "text", label: "Link (https://…)" },
        },
      } as Field;
    case "items":
      return itemsField(spec);
    case "note":
      return noteField(spec);
  }
}

/** Phase 41: the item list of a content block (only the fields its design uses). */
function itemsField(spec: Extract<BuilderFieldSpec, { kind: "items" }>): Field {
  // Fields appear in the order the design lists them.
  const arrayFields: Record<string, Field> = {};
  const ph = (spec.itemPlaceholders ?? {}) as Record<string, string | undefined>;
  for (const [key, label] of Object.entries(spec.itemFields) as [string, string][]) {
    if (key === "icon") {
      arrayFields.icon = {
        type: "select",
        label,
        options: [{ value: "", label: "No icon" }, ...BLOCK_ICONS.map((icon) => ({ value: icon, label: BLOCK_ICON_LABELS[icon] }))],
      };
    } else if (key === "text") {
      arrayFields.text = { type: "textarea", label, placeholder: ph.text };
    } else if (key === "imageUrl") {
      arrayFields.imageUrl = imageField(label);
    } else if (key === "href") {
      arrayFields.href = linkField(label, ph.href);
    } else {
      arrayFields[key] = { type: "text", label, placeholder: ph[key] };
    }
  }
  return {
    type: "array",
    label: spec.label,
    max: spec.max,
    // Phase 47: the stats suffix (stored in `tag`) shows with its number ("48h · Average reply time").
    getItemSummary: (item: { title?: string; value?: string; tag?: string }, i?: number) =>
      [spec.itemFields.value && item?.value ? `${item.value}${item.tag ?? ""}` : "", item?.title].filter(Boolean).join(" · ") ||
      `${spec.itemName} ${(i ?? 0) + 1}`,
    // Phase 47: a new item starts empty — no "New card" text that could reach the live site.
    defaultItemProps: (i: number) => ({
      id: `item_${Date.now().toString(36)}_${i}`,
      title: "",
      text: "",
      value: "",
      tag: "",
      imageUrl: "",
      href: "",
      icon: "",
    }),
    arrayFields,
  } as Field;
}
