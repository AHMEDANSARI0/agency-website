import React from "react";
import type { SiteSettings } from "@/types/content";
import type { OwnerValues } from "@/lib/owner-config";
import { OwnerValuesForm } from "@/features/admin/OwnerValuesForm";
import { SETTINGS_FIELD_CLASS as fieldClass } from "@/features/admin/site-settings/site-settings-config";

interface BusinessSettingsPanelProps {
  initialOwnerValues: OwnerValues;
  settings: SiteSettings;
  setSettings: (next: SiteSettings) => void;
  saveAll: (publish: boolean) => Promise<void>;
}

/** "Business details": owner identity values + company, contact and CTA fields. */
export function BusinessSettingsPanel({
  initialOwnerValues,
  settings,
  setSettings,
  saveAll,
}: BusinessSettingsPanelProps) {
  return (
    <>
      <OwnerValuesForm initial={initialOwnerValues} />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void saveAll(false);
        }}
        className="space-y-4"
      >
        <button
          type="submit"
          aria-hidden="true"
          tabIndex={-1}
          className="sr-only"
        >
          Save draft
        </button>
        <section className="space-y-4 rounded-lg border border-line p-4">
          <div>
            <h3 className="text-sm font-semibold text-ink-heading">
              Company &amp; founder details
            </h3>
            <p className="mt-1 text-xs text-ink-muted">
              Public brand name, positioning, founder attribution, and
              regions served across Header, Footer &amp; Inner Pages.
            </p>
          </div>
          <label className="block text-xs font-medium text-ink-muted">
            Company name
            <input
              value={settings.companyName}
              onChange={(event) =>
                setSettings({
                  ...settings,
                  companyName: event.target.value,
                })
              }
              className={fieldClass}
            />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Founder / Principal name
            <input
              value={settings.founderName}
              onChange={(event) =>
                setSettings({
                  ...settings,
                  founderName: event.target.value,
                })
              }
              className={fieldClass}
            />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Positioning line
            <input
              value={settings.positioning}
              onChange={(event) =>
                setSettings({
                  ...settings,
                  positioning: event.target.value,
                })
              }
              className={fieldClass}
            />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Primary tagline
            <input
              value={settings.tagline}
              onChange={(event) =>
                setSettings({
                  ...settings,
                  tagline: event.target.value,
                })
              }
              className={fieldClass}
            />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Target regions (comma-separated, shown in Footer &amp; About)
            <input
              value={(settings.targetMarkets || []).join(", ")}
              onChange={(event) =>
                setSettings({
                  ...settings,
                  targetMarkets: event.target.value
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              placeholder="Leave empty to show no location (worldwide)"
              className={fieldClass}
            />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Contact email
            <input
              inputMode="email"
              value={settings.contactEmail}
              onChange={(event) =>
                setSettings({
                  ...settings,
                  contactEmail: event.target.value,
                })
              }
              className={fieldClass}
            />
            {settings.contactEmail.includes("{{") && (
              <span className="mt-1 block text-[11px] text-ink-muted">
                Replace the placeholder with your business inbox
                before launch.
              </span>
            )}
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Support hours
            <input
              value={settings.supportHours}
              onChange={(event) =>
                setSettings({
                  ...settings,
                  supportHours: event.target.value,
                })
              }
              className={fieldClass}
            />
          </label>
        </section>

        <section className="space-y-4 rounded-lg border border-line p-4">
          <div>
            <h3 className="text-sm font-semibold text-ink-heading">
              Site-wide CTA buttons
            </h3>
            <p className="mt-1 text-xs text-ink-muted">
              Controls the Navbar &ldquo;Get in touch&rdquo; pill,
              Footer CTAs, and default Inner Page action buttons.
            </p>
          </div>
          {(
            [
              ["Primary button label", "primaryCtaLabel"],
              ["Primary button link", "primaryCtaHref"],
              ["Secondary button label", "secondaryCtaLabel"],
              ["Secondary button link", "secondaryCtaHref"],
              ["Booking link", "bookingUrl"],
            ] as const
          ).map(([label, key]) => (
            <label
              key={key}
              className="block text-xs font-medium text-ink-muted"
            >
              {label}
              <input
                value={settings[key]}
                onChange={(event) =>
                  setSettings({
                    ...settings,
                    [key]: event.target.value,
                  })
                }
                className={fieldClass}
              />
            </label>
          ))}
        </section>
      </form>
    </>
  );
}
