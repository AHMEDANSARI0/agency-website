import React from "react";
import type { PageSectionBlock } from "@/types/content";
import { InnerPageBannerControls } from "@/features/admin/InnerPageBannerControls";
import { InnerPageExtrasControls } from "@/features/admin/page-builder/InnerPageExtrasControls";
import { PageLabelsControls } from "@/features/admin/page-builder/PageLabelsControls";
import { HomeSectionControls } from "@/features/admin/page-builder/HomeSectionControls";
import { resolveHeroPreviewText } from "@/features/home/home-section-props";
import { SITE_LINKS_LIST_ID } from "@/features/admin/pages/SiteLinksDatalist";

interface SectionInlineEditorProps {
  section: PageSectionBlock;
  idx: number;
  selectedSlug: string;
  updateSectionField: (index: number, patch: Partial<PageSectionBlock>) => void;
}

/** Expanded section editor: headline, lead, CTA, banner/home controls, markdown. */
export function SectionInlineEditor({
  section,
  idx,
  selectedSlug,
  updateSectionField,
}: SectionInlineEditorProps) {
  // The home hero maps old seed copy to the current defaults on the site, so
  // show exactly what visitors see (not the stale stored text).
  const shown =
    selectedSlug === "home" && section.type === "hero" ? resolveHeroPreviewText(section) : null;
  return (
    <div className="space-y-3 border-t border-line-subtle px-3 py-3">
      <div>
        <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
          Headline
        </label>
        {shown ? (
          <textarea
            rows={3}
            value={shown.headline}
            onChange={(e) => updateSectionField(idx, { title: e.target.value })}
            className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading focus:border-primary/50 focus:outline-none"
          />
        ) : (
        <input
          value={section.title}
          onChange={(e) =>
            updateSectionField(idx, {
              title: e.target.value,
            })
          }
          className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading focus:border-primary/50 focus:outline-none"
        />
        )}
      </div>

      <div>
        <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
          Subheadline / Lead Copy
        </label>
        <textarea
          rows={2}
          value={shown ? shown.subtitle : section.subtitle ?? ""}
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
              value={
                shown ? shown.ctaLabel : (section.config?.ctaLabel as string) ?? ""
              }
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
              value={
                shown ? shown.ctaHref : (section.config?.ctaHref as string) ?? ""
              }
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

      {section.type === "hero" &&
        selectedSlug !== "home" && (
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

      {selectedSlug === "home" && (
        <HomeSectionControls
          section={section}
          onChangeConfig={(patch) =>
            updateSectionField(idx, {
              config: {
                ...section.config,
                ...patch,
              },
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
