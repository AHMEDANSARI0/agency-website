import type { Metadata, Viewport } from "next";
import { resolveShareImage, shareImageMetadata } from "@/lib/og/share-image";
import { preload } from "react-dom";
// Self-hosted fonts (Phase 6): identical Google Fonts binaries served from /fonts,
// so `next build` never depends on fonts.googleapis.com.
import "@/styles/fonts.css";
import "@/styles/globals.css";
// Phase 25: global button system (Admin → Theme → Buttons). Unlayered and
// imported after globals.css so one setting styles every button.
import "@/styles/mt-buttons.css";
import {
  getCachedBrandAssets,
  getCachedSiteSettings,
  getCachedThemeConfig,
} from "@/lib/cache/public-cache";
import { ThemeStyleTag } from "@/features/themes/ThemeStyleTag";
import { ThemeProvider } from "@/features/themes/ThemeProvider";
import { getCanonicalSiteUrl } from "@/features/seo/json-ld";
import { FONT_PRELOAD_OPTIONS } from "@/lib/fonts/self-hosted-fonts";
import { themeHeadingPreloadHref } from "@/lib/fonts/theme-fonts";
import { resolveHomeVariant } from "@/features/home-neural/neural-blocks";
import { verificationMetadata } from "@/lib/seo/search-console";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FBF8FF" },
    { media: "(prefers-color-scheme: dark)", color: "#07030D" },
  ],
  colorScheme: "dark light",
};

export async function generateMetadata(): Promise<Metadata> {
  const [settings, brand] = await Promise.all([
    getCachedSiteSettings(),
    getCachedBrandAssets(),
  ]);
  const baseUrl = getCanonicalSiteUrl();
  const verification = verificationMetadata(settings);
  const fullTitle = `${settings.companyName} — ${settings.positioning}`;
  // Phase 32: same image chain as every page (Brand "My own image" or the home card).
  const share = shareImageMetadata(
    resolveShareImage({ key: "home", brand, baseUrl, versionSeed: `${settings.tagline}|${settings.positioning}` }),
    brand.altText || settings.companyName
  );
  const fullDescription = `${settings.tagline} Practical lead management, AI customer support, and workflow automation for service businesses.`;

  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: fullTitle,
      template: `%s | ${settings.companyName}`,
    },
    description: fullDescription,
    alternates: {
      types: {
        "application/rss+xml": `${baseUrl}/feed.xml`,
      },
    },
    manifest: "/site.webmanifest",
    icons: {
      icon: brand.faviconUrl
        ? [{ url: brand.faviconUrl }]
        : [
            { url: "/favicon.ico", sizes: "any" },
            { url: "/favicon.svg", type: "image/svg+xml" },
            { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
            { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
          ],
      apple: [
        { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      ],
    },
    openGraph: {
      type: "website",
      locale: "en_US",
      siteName: settings.companyName,
      title: fullTitle,
      description: settings.tagline,
      images: share.openGraph,
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description: settings.tagline,
      images: share.twitter,
    },
    // Phase 44 (C4): optional Google / Bing verification meta tags (Admin → SEO → Search Console).
    ...(verification ? { verification } : {}),
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [themeConfig, settings] = await Promise.all([getCachedThemeConfig(), getCachedSiteSettings()]);
  // Phase 38: preload ONE font — the heading font the theme really uses — so it
  // never competes with the hero image; the body font comes from the CSS. With the
  // new (Neural) home active, "/" draws everything in Sora + Manrope and preloads
  // Sora itself (NeuralHome), so nothing is preloaded here (no wasted download).
  const headingFontHref =
    resolveHomeVariant(settings) === "neural" ? null : themeHeadingPreloadHref(themeConfig);
  if (headingFontHref) preload(headingFontHref, FONT_PRELOAD_OPTIONS);

  const publicDefaultMode = themeConfig.publishedRender?.defaultMode ?? themeConfig.defaultMode;
  const initialDataTheme =
    publicDefaultMode === "dark" ? "dark" : "light";

  return (
    <html
      lang="en"
      data-theme={initialDataTheme}
      className={initialDataTheme === "dark" ? "dark" : undefined}
      suppressHydrationWarning
    >
      <head>
        <ThemeStyleTag themeConfig={themeConfig} />
        <script
          id="of-motion-init"
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var d=document.documentElement;if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches){delete d.dataset.motion;return;}var s=getComputedStyle(d).getPropertyValue("--mt-motion-scale").trim();if(s!==""&&Number(s)<=0){delete d.dataset.motion;return;}d.dataset.motion="ready";try{if(location.pathname==="/"&&sessionStorage.getItem("of_hero_seen")!=="1"){d.dataset.ofIntro="play";setTimeout(function(){delete d.dataset.ofIntro;},1300);}}catch(e){}setTimeout(function(){if(!d.dataset.motionRuntime)delete d.dataset.motion;},5000);}catch(e){}})();`,
          }}
        />
      </head>
      <body className="of-theme-body font-sans antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium text-primary-foreground focus:shadow-elevated"
        >
          Skip to main content
        </a>
        <ThemeProvider defaultMode={publicDefaultMode}>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
