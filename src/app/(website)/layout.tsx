import React from "react";
import "@/styles/mt-inner-pages.css";
import {
  getCachedBrandAssets,
  getCachedCardMotion,
  getCachedPublishedServices,
  getCachedPublishedTeamMembers,
  getCachedSiteSettings,
  getCachedThemeConfig,
} from "@/lib/cache/public-cache";
import {
  DEFAULT_THEME_PRESET_ID,
  createDefaultThemeConfiguration,
} from "@/features/themes/presets";
import { Navbar } from "@/components/layout/Navbar";
import { toNavbarSettings } from "@/components/layout/navbar-settings";
import { withLivePublicLinks } from "@/lib/site/public-links";
import { Footer } from "@/components/layout/Footer";
import { FooterLivePreview } from "@/components/layout/FooterLivePreview";
import { MotionRuntime } from "@/components/animations/MotionRuntime";
import { CardMotionRuntime } from "@/components/animations/CardMotionRuntime";
import { ScrollCardChoreography } from "@/components/animations/ScrollCardChoreography";
import { ScrollProgressBar } from "@/components/animations/ScrollProgressBar";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import { AnalyticsConsentManager } from "@/components/analytics/AnalyticsConsentManager";
import { ClientErrorMonitor } from "@/components/analytics/ClientErrorMonitor";
import { WebVitalsReporter } from "@/components/analytics/WebVitalsReporter";
import { VisualEditorBridgeLoader } from "@/components/visual-editor/VisualEditorBridgeLoader";
import { buildOrganizationAndWebsiteJsonLd } from "@/features/seo/json-ld";
import { RENDER_STAMP_META_NAME } from "@/lib/cache/render-stamp";
import {
  resolveNavbarBarHeightPx,
  resolveNavbarStyleSettings,
} from "@/features/admin/navbar-style-defaults";

export default async function WebsiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [brand, rawSettings, cardMotion, themeConfig, publishedServices, teamMembers] = await Promise.all([
    getCachedBrandAssets(),
    getCachedSiteSettings(),
    getCachedCardMotion(),
    getCachedThemeConfig(),
    getCachedPublishedServices(),
    getCachedPublishedTeamMembers(),
  ]);
  // Phase 39/40: header / footer never link to an unpublished service or to an
  // empty /team page; an empty footer Services column lists published services.
  const settings = withLivePublicLinks(rawSettings, publishedServices, {
    hasTeam: Array.isArray(teamMembers) && teamMembers.length > 0,
  });

  const defaultTheme = createDefaultThemeConfiguration();
  const isCustomPalette =
    Boolean(themeConfig) &&
    (themeConfig.activePresetId !== DEFAULT_THEME_PRESET_ID ||
      JSON.stringify(themeConfig.published.light.colors) !==
        JSON.stringify(defaultTheme.published.light.colors) ||
      JSON.stringify(themeConfig.published.dark.colors) !==
        JSON.stringify(defaultTheme.published.dark.colors));

  const orgJsonLd = buildOrganizationAndWebsiteJsonLd(settings, brand);
  // Phase 35: when this HTML was rendered (ISR) — lets the Admin confirm a publish is live.
  const renderedAt = String(Date.now());
  // Public routes always use the centered pill header. Rendering the final nav
  // height on the server keeps the home hero from shifting after hydration (CLS).
  const shellStyle = {
    "--mt-home-nav-height": `${resolveNavbarBarHeightPx(
      resolveNavbarStyleSettings(settings.navbarStyle),
      true
    )}px`,
  } as React.CSSProperties;

  return (
    <div
      data-mt-palette={isCustomPalette ? "custom" : "default"}
      style={shellStyle}
      className="mt-site-shell mt-light-surface flex min-h-screen flex-col bg-canvas text-ink-body"
    >
      <meta name={RENDER_STAMP_META_NAME} content={renderedAt} />
      <JsonLdScript data={orgJsonLd} />
      <ScrollProgressBar />
      <MotionRuntime />
      <CardMotionRuntime settings={cardMotion} />
      <ScrollCardChoreography />
      <VisualEditorBridgeLoader />
      <ClientErrorMonitor />
      <WebVitalsReporter />
      <Navbar brand={brand} settings={toNavbarSettings(settings)} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <FooterLivePreview brand={brand}>
        <Footer brand={brand} settings={settings} />
      </FooterLivePreview>
      <AnalyticsConsentManager
        enabled={settings.analytics.enabled}
        ga4MeasurementId={settings.analytics.ga4MeasurementId}
        requireCookieConsent={settings.analytics.requireCookieConsent}
      />
    </div>
  );
}
