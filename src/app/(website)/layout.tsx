import React from "react";
import "@/styles/neuros-inner-pages.css";
import {
  getCachedBrandAssets,
  getCachedSiteSettings,
  getCachedThemeConfig,
} from "@/lib/cache/public-cache";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { MotionRuntime } from "@/components/animations/MotionRuntime";
import { db } from "@/lib/database";
import { CardMotionRuntime } from "@/components/animations/CardMotionRuntime";
import { ScrollCardChoreography } from "@/components/animations/ScrollCardChoreography";
import { ScrollProgressBar } from "@/components/animations/ScrollProgressBar";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import { AnalyticsConsentManager } from "@/components/analytics/AnalyticsConsentManager";
import { ClientErrorMonitor } from "@/components/analytics/ClientErrorMonitor";
import { WebVitalsReporter } from "@/components/analytics/WebVitalsReporter";
import { VisualEditorCanvasBridge } from "@/components/visual-editor/VisualEditorCanvasBridge";
import { buildOrganizationAndWebsiteJsonLd } from "@/features/seo/json-ld";

export default async function WebsiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [brand, settings, themeConfig, cardMotion] = await Promise.all([
    getCachedBrandAssets(),
    getCachedSiteSettings(),
    getCachedThemeConfig(),
    db.getCardMotion(),
  ]);

  const orgJsonLd = buildOrganizationAndWebsiteJsonLd(settings, brand);
  const paletteMode =
    !themeConfig?.updatedBy || themeConfig.updatedBy === "system"
      ? "default"
      : "custom";

  return (
    <div
      data-neuros-palette={paletteMode}
      className="neuros-site-shell neuros-light-surface flex min-h-screen flex-col bg-canvas text-ink-body"
    >
      <JsonLdScript data={orgJsonLd} />
      <ScrollProgressBar />
      <MotionRuntime />
      <CardMotionRuntime settings={cardMotion} />
      <ScrollCardChoreography />
      <VisualEditorCanvasBridge />
      <ClientErrorMonitor />
      <WebVitalsReporter />
      <Navbar brand={brand} settings={settings} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer brand={brand} settings={settings} />
      <AnalyticsConsentManager
        enabled={settings.analytics.enabled}
        ga4MeasurementId={settings.analytics.ga4MeasurementId}
        requireCookieConsent={settings.analytics.requireCookieConsent}
      />
    </div>
  );
}
