import type React from "react";
import {
  AlertTriangle,
  CreditCard,
  LayoutTemplate,
  Link2,
  PanelBottom,
  Settings2,
} from "lucide-react";
import type { NotFoundPageConfig } from "@/types/content";

/** Store settings sections, preview viewports and 404 defaults. */
export type SiteSettingsSection =
  | "business"
  | "navbar"
  | "navigation"
  | "footer"
  | "pricing"
  | "notfound";
export type PreviewViewport = "desktop" | "mobile";

export const settingsSections: Array<{
  id: SiteSettingsSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "business", label: "Business details", icon: LayoutTemplate },
  { id: "navbar", label: "Header design", icon: Settings2 },
  { id: "navigation", label: "Menu & dropdowns", icon: Link2 },
  { id: "footer", label: "Footer & subscribe", icon: PanelBottom },
  { id: "pricing", label: "Pricing", icon: CreditCard },
  { id: "notfound", label: "404 page", icon: AlertTriangle },
];

export const DEFAULT_NOT_FOUND: Required<NotFoundPageConfig> = {
  badge: "/ 404 — route not found /",
  heading: "Oops! This neural route doesn't exist or has moved.",
  description:
    "The link you followed may be outdated, renamed, or mistyped. Jump back to the Montolab homepage or explore our core workflow systems below.",
  primaryCtaLabel: "Back to Homepage",
  primaryCtaHref: "/",
  secondaryCtaLabel: "Explore Services",
  secondaryCtaHref: "/services",
};

/** Shared input class for store settings fields. */
export const SETTINGS_FIELD_CLASS =
  "mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink-heading";
