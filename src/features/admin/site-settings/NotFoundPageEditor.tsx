import React from "react";
import type { NotFoundPageConfig, SiteSettings } from "@/types/content";
import {
  DEFAULT_NOT_FOUND,
  SETTINGS_FIELD_CLASS as fieldClass,
} from "@/features/admin/site-settings/site-settings-config";

interface NotFoundPageEditorProps {
  settings: SiteSettings;
  setSettings: (next: SiteSettings) => void;
}

/** "404 page": badge, headline, message and recovery buttons of the custom 404. */
export function NotFoundPageEditor({
  settings,
  setSettings,
}: NotFoundPageEditorProps) {
  function patchNotFound(patch: Partial<NotFoundPageConfig>) {
    setSettings({
      ...settings,
      notFoundConfig: {
        ...DEFAULT_NOT_FOUND,
        ...settings.notFoundConfig,
        ...patch,
      },
    });
  }

  const nf = { ...DEFAULT_NOT_FOUND, ...settings.notFoundConfig };

  return (
    <section className="space-y-4 rounded-lg border border-line p-4">
      <div>
        <h3 className="text-sm font-semibold text-ink-heading">
          Custom Montolab 404 Page Studio
        </h3>
        <p className="mt-1 text-xs text-ink-muted">
          Customize the headline, badge, message, and recovery
          buttons displayed when visitors open a broken or missing
          URL.
        </p>
      </div>

      <label className="block text-xs font-medium text-ink-muted">
        404 Eyebrow Badge
        <input
          value={nf.badge}
          onChange={(e) =>
            patchNotFound({ badge: e.target.value })
          }
          className={fieldClass}
        />
      </label>

      <label className="block text-xs font-medium text-ink-muted">
        404 Wave Headline
        <input
          value={nf.heading}
          onChange={(e) =>
            patchNotFound({ heading: e.target.value })
          }
          className={fieldClass}
        />
      </label>

      <label className="block text-xs font-medium text-ink-muted">
        404 Description
        <textarea
          rows={3}
          value={nf.description}
          onChange={(e) =>
            patchNotFound({ description: e.target.value })
          }
          className={fieldClass}
        />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-medium text-ink-muted">
          Primary Button Label
          <input
            value={nf.primaryCtaLabel}
            onChange={(e) =>
              patchNotFound({ primaryCtaLabel: e.target.value })
            }
            className={fieldClass}
          />
        </label>
        <label className="block text-xs font-medium text-ink-muted">
          Primary Button Link
          <input
            value={nf.primaryCtaHref}
            onChange={(e) =>
              patchNotFound({ primaryCtaHref: e.target.value })
            }
            className={fieldClass}
          />
        </label>
        <label className="block text-xs font-medium text-ink-muted">
          Secondary Button Label
          <input
            value={nf.secondaryCtaLabel}
            onChange={(e) =>
              patchNotFound({ secondaryCtaLabel: e.target.value })
            }
            className={fieldClass}
          />
        </label>
        <label className="block text-xs font-medium text-ink-muted">
          Secondary Button Link
          <input
            value={nf.secondaryCtaHref}
            onChange={(e) =>
              patchNotFound({ secondaryCtaHref: e.target.value })
            }
            className={fieldClass}
          />
        </label>
      </div>
    </section>
  );
}
