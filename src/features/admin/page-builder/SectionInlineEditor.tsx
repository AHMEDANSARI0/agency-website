import React from "react";
import type { PageSectionBlock } from "@/types/content";
import { InnerPageBannerControls } from "@/features/admin/InnerPageBannerControls";
import { InnerPageExtrasControls } from "@/features/admin/page-builder/InnerPageExtrasControls";
import { PageLabelsControls } from "@/features/admin/page-builder/PageLabelsControls";
import { SITE_LINKS_LIST_ID } from "@/features/admin/pages/SiteLinksDatalist";

interface SectionInlineEditorProps {
  section: PageSectionBlock;
  idx: number;
  selectedSlug: string;
  updateSectionField: (index: number, patch: Partial<PageSectionBlock>) => void;
}

/** Expanded section editor: headline, lead, CTA, banner controls, markdown. */
export function SectionInlineEditor({
  section,
  idx,
  selectedSlug,
  updateSectionField,
}: SectionInlineEditorProps) {
  return (
    <div className="space-y-3 border-t border-line-subtle px-3 py-3">
      <div>
        <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
          Headline
        </label>
        <input
          value={section.title}
          onChange={(e) =>
            updateSectionField(idx, {
              title: e.target.value,
            })
          }
          className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading focus:border-primary/50 focus:outline-none"
        />
      </div>

      <div>
        <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
          Subheadline / Lead Copy
        </label>
        <textarea
          rows={2}
          value={section.subtitle ?? ""}
          onChange={(e) =>
            updateSectionField(idx, {
              subtitle: e.target.value,
            })
          }
          placeholder="Supporting description..."
          className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-body focus:border-primary/50 focus:outline-none"
        />
      </div>

      {(section.type === "hero" ||
        section.type === "cta_banner" ||
        section.type === "rich_text") && (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              CTA Label
            </label>
            <input
              value={(section.config?.ctaLabel as string) ?? ""}
              onChange={(e) =>
                updateSectionField(idx, {
                  config: {
                    ...section.config,
                    ctaLabel: e.target.value,
                  },
                })
              }
              placeholder="Get started"
              className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              CTA Link
            </label>
            <input
              value={(section.config?.ctaHref as string) ?? ""}
              onChange={(e) =>
                updateSectionField(idx, {
                  config: {
                    ...section.config,
                    ctaHref: e.target.value,
                  },
                })
              }
              list={SITE_LINKS_LIST_ID} placeholder="/contact"
              className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
            />
          </div>
        </div>
      )}

      {section.type === "hero" && (
          <InnerPageBannerControls pageSlug={selectedSlug}
            config={section.config}
            onChange={(nextConfig) =>
              updateSectionField(idx, {
                config: nextConfig,
              })
            }
          />
        )}

      {section.type === "hero" &&
        ["contact", "faq", "blog"].includes(selectedSlug) && (
          <InnerPageExtrasControls
            pageSlug={selectedSlug}
            config={section.config}
            onChange={(patch) =>
              updateSectionField(idx, {
                config: { ...section.config, ...patch },
              })
            }
          />
        )}

      {section.type === "hero" && (
        <PageLabelsControls
          pageSlug={selectedSlug}
          config={section.config}
          onChange={(patch) =>
            updateSectionField(idx, {
              config: { ...section.config, ...patch },
            })
          }
        />
      )}

      {section.type === "rich_text" && (
        <div>
          <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            Editorial Markdown
          </label>
          <textarea
            rows={4}
            value={
              (section.config?.markdown as string) ?? ""
            }
            onChange={(e) =>
              updateSectionField(idx, {
                config: {
                  ...section.config,
                  markdown: e.target.value,
                },
              })
            }
            className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-2 font-mono text-xs text-ink-heading"
          />
        </div>
      )}
    </div>
  );
}
