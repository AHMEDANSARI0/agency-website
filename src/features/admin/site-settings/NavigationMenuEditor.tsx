import React from "react";
import { Plus } from "lucide-react";
import type { NavItem, SiteSettings } from "@/types/content";
import { resolveNavbarStyleSettings } from "@/features/admin/navbar-style-defaults";
import { resolveFooterConfig } from "@/features/admin/footer-style-defaults";
import { SETTINGS_FIELD_CLASS as fieldClass } from "@/features/admin/site-settings/site-settings-config";
import { addTopLevel } from "@/features/admin/site-settings/navigation-menu-operations";
import { splitHeaderWings } from "@/components/layout/navbar-links";
import { NavigationLinkCard } from "@/features/admin/site-settings/NavigationLinkCard";

interface NavigationMenuEditorProps {
  settings: SiteSettings;
  setSettings: (next: SiteSettings) => void;
}

const REFERENCE_MENU: NavItem[] = [
  { id: "nav-services", label: "Services", href: "/services", isVisible: true, order: 1 },
  { id: "nav-solutions", label: "Solutions", href: "/solutions", isVisible: true, order: 2 },
  { id: "nav-cases", label: "Case Studies", href: "/case-studies", isVisible: true, order: 3 },
  { id: "nav-pricing", label: "Pricing", href: "/pricing", isVisible: true, order: 4 },
  { id: "nav-blog", label: "Blog", href: "/blog", isVisible: true, order: 5 },
  { id: "nav-about", label: "About", href: "/about", isVisible: true, order: 6 },
  { id: "nav-contact", label: "Contact", href: "/contact", isVisible: false, order: 7 },
  { id: "nav-demos", label: "Live Demos", href: "/demos", isVisible: false, order: 8 },
];

/**
 * "Menu & dropdowns": the complete header menu editor — which links exist,
 * their order, which side of the logo they sit on, which dropdown they live
 * in, plus the Home pill, search / grid icons and the "Get in touch" button.
 */
export function NavigationMenuEditor({
  settings,
  setSettings,
}: NavigationMenuEditorProps) {
  const navbarStyle = resolveNavbarStyleSettings(settings.navbarStyle);
  const footer = resolveFooterConfig(settings);
  const setNavigation = (navigation: NavItem[]) =>
    setSettings({ ...settings, navigation });
  const setStyle = (patch: Partial<typeof navbarStyle>) =>
    setSettings({ ...settings, navbarStyle: { ...navbarStyle, ...patch } });

  const homeShown = navbarStyle.showHomePill !== false;
  const previewItems: NavItem[] = [
    ...(homeShown
      ? [{ id: "home", label: navbarStyle.homeLinkLabel || "Home", href: "/", isVisible: true, order: 0 }]
      : []),
    ...settings.navigation
      .filter((item) => item.isVisible)
      .sort((a, b) => a.order - b.order),
  ];
  const wings = splitHeaderWings(previewItems);
  const footerColumnLabel = (href: string) =>
    href.startsWith("/services") ? footer.servicesHeading : footer.companyHeading;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-ink-heading">Header menu</h3>
          <p className="mt-1 text-xs text-ink-muted">
            Add, remove, hide, reorder and nest links. Arrows change the order,
            the eye hides a link, and “Position next to the logo” decides the side.
            Publish to make changes live.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Replace the current menu with the Montolab reference menu?")) {
                setNavigation(REFERENCE_MENU);
              }
            }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-medium text-ink-heading hover:bg-surface-muted"
          >
            Reset to reference menu
          </button>
          <button
            type="button"
            onClick={() => setNavigation(addTopLevel(settings.navigation))}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/15"
          >
            <Plus className="h-3.5 w-3.5" />
            Add link
          </button>
        </div>
      </div>

      <div
        aria-label="Header layout preview"
        className="flex flex-wrap items-center justify-center gap-1.5 rounded-lg border border-line bg-surface p-3 text-[11px] font-semibold uppercase tracking-wide text-ink-heading"
      >
        {wings.left.map((item) => (
          <span key={item.id} className="rounded-full bg-surface-muted px-2.5 py-1">
            {item.label}
          </span>
        ))}
        <span className="rounded-md border border-dashed border-line-strong px-2.5 py-1 normal-case text-ink-muted">
          logo
        </span>
        {wings.right.map((item) => (
          <span key={item.id} className="rounded-full bg-surface-muted px-2.5 py-1">
            {item.label}
          </span>
        ))}
      </div>

      <div className="space-y-3 rounded-lg border border-line bg-surface-muted/30 p-3">
        <p className="text-xs font-semibold text-ink-heading">Fixed header items</p>
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="inline-flex items-center gap-2 text-xs text-ink-body">
            <input
              type="checkbox"
              checked={homeShown}
              onChange={(e) => setStyle({ showHomePill: e.target.checked })}
            />
            Home link
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-ink-body">
            <input
              type="checkbox"
              checked={navbarStyle.showSearchButton !== false}
              onChange={(e) => setStyle({ showSearchButton: e.target.checked })}
            />
            Search icon
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-ink-body">
            <input
              type="checkbox"
              checked={navbarStyle.showContactPanelButton === true}
              onChange={(e) => setStyle({ showContactPanelButton: e.target.checked })}
            />
            Grid icon (contact panel)
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-xs font-medium text-ink-muted">
            Home label
            <input
              value={navbarStyle.homeLinkLabel ?? "Home"}
              maxLength={24}
              onChange={(e) => setStyle({ homeLinkLabel: e.target.value })}
              className={fieldClass}
            />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Button text
            <input
              value={settings.primaryCtaLabel}
              maxLength={60}
              onChange={(e) => setSettings({ ...settings, primaryCtaLabel: e.target.value })}
              className={fieldClass}
            />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Button link
            <input
              value={settings.primaryCtaHref}
              onChange={(e) => setSettings({ ...settings, primaryCtaHref: e.target.value })}
              className={`${fieldClass} font-mono`}
            />
          </label>
        </div>
      </div>

      {settings.navigation.map((item, index) => (
        <NavigationLinkCard
          key={item.id}
          navigation={settings.navigation}
          index={index}
          footerColumnLabel={footerColumnLabel}
          onNavigationChange={setNavigation}
        />
      ))}
    </section>
  );
}
