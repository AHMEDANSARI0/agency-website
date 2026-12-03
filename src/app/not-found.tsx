import React from "react";
import Link from "next/link";
import "@/styles/neuros-inner-pages.css";
import { ArrowUpRight } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { SoaleArrowButton, SoaleCard, SoaleEyebrow } from "@/components/ui/soale";
import { NeurosWaveText } from "@/components/animations/NeurosWaveText";
import { MotionRuntime } from "@/components/animations/MotionRuntime";
import { ScrollCardChoreography } from "@/components/animations/ScrollCardChoreography";
import {
  getCachedBrandAssets,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";

const RECOVERY_LINKS = [
  {
    tag: "/ 01 · services /",
    title: "AI & Workflow Systems",
    description:
      "Inspect our 8 deterministic workflow architectures, CRM pipelines, and policy-bounded AI systems.",
    href: "/services",
  },
  {
    tag: "/ 02 · blueprints /",
    title: "Published Case Studies",
    description:
      "Review real workflow specifications, before-and-after pipelines, and verified client architectures.",
    href: "/case-studies",
  },
  {
    tag: "/ 03 · live lab /",
    title: "Interactive Automation Demos",
    description:
      "Test lead triage, onboarding validation, and support routing sandboxes directly in your browser.",
    href: "/demos",
  },
  {
    tag: "/ 04 · direct review /",
    title: "Book a 25-Minute Review",
    description:
      "Share one operational bottleneck and receive a candid architecture recommendation.",
    href: "/contact?intent=call",
  },
] as const;

export default async function NotFoundPage() {
  const [settings, brand] = await Promise.all([
    getCachedSiteSettings(),
    getCachedBrandAssets(),
  ]);

  const nf = settings.notFoundConfig;
  const badge = nf?.badge?.trim() || "/ 404 — route not found /";
  const heading =
    nf?.heading?.trim() ||
    "Oops! This neural route doesn't exist or has moved.";
  const description =
    nf?.description?.trim() ||
    "The link you followed may be outdated, renamed, or mistyped. Jump back to the Montolab homepage or explore our core workflow systems below.";
  const primaryLabel = nf?.primaryCtaLabel?.trim() || "Back to Homepage";
  const primaryHref = nf?.primaryCtaHref?.trim() || "/";
  const secondaryLabel = nf?.secondaryCtaLabel?.trim() || "Explore Services";
  const secondaryHref = nf?.secondaryCtaHref?.trim() || "/services";

  return (
    <div
      className="neuros-site-shell neuros-light-surface flex min-h-screen flex-col"
      data-neuros-palette="default"
    >
      <Navbar settings={settings} brand={brand} />

      <main id="main-content" className="flex-1">
        <section className="neuros-inner-header-shell neuros-light-surface px-3 pb-6 pt-28 sm:px-6 sm:pb-8 sm:pt-32 lg:pt-36">
          <div className="neuros-404-hero neuros-dark-surface flex min-h-[25rem] flex-col justify-between pt-10 sm:min-h-[29rem] sm:pt-14">
            <span aria-hidden="true" className="neuros-inner-watermark">
              404 Error
            </span>

            <Container className="relative z-10 pb-8 sm:pb-12">
              <div className="grid items-center gap-8 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <div className="mb-4">
                    <SoaleEyebrow>{badge}</SoaleEyebrow>
                  </div>
                  <h1
                    data-reveal="heading"
                    className="soale-h1 neuros-inner-title text-white"
                  >
                    <NeurosWaveText text={heading} />
                  </h1>
                  <p className="soale-lead mt-4 max-w-2xl text-white/80">
                    {description}
                  </p>
                  <div className="mt-8 flex flex-wrap items-center gap-3.5">
                    <SoaleArrowButton href={primaryHref} variant="surface">
                      {primaryLabel}
                    </SoaleArrowButton>
                    <SoaleArrowButton href={secondaryHref} variant="outline">
                      {secondaryLabel}
                    </SoaleArrowButton>
                  </div>
                </div>

                <div className="flex items-center justify-start lg:col-span-5 lg:justify-end lg:pr-8">
                  <div className="rounded-[24px] border border-white/12 bg-black/30 px-7 py-6 backdrop-blur-sm">
                    <p
                      aria-hidden="true"
                      className="neuros-404-stroke-numeral"
                    >
                      404
                    </p>
                    <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.16em] text-white/70">
                      / status · endpoint unavailable /
                    </p>
                  </div>
                </div>
              </div>
            </Container>

            <div className="neuros-breadcrumb-row">
              <div className="neuros-breadcrumb-dock neuros-light-surface">
                <Breadcrumbs items={[{ label: "404 Not Found" }]} />
              </div>
            </div>
          </div>
        </section>

        <section className="bg-canvas py-12 sm:py-16">
          <Container>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {RECOVERY_LINKS.map((item, idx) => (
                <SoaleCard
                  key={item.href}
                  interactive
                  reveal
                  staggerIndex={idx}
                  className="group flex flex-col justify-between p-6"
                >
                  <div>
                    <p className="font-mono text-xs text-[#e84c54]">
                      {item.tag}
                    </p>
                    <h2 className="mt-3 font-heading text-lg font-semibold tracking-[-0.02em] text-ink-heading transition-colors group-hover:text-[#e84c54]">
                      <Link href={item.href}>{item.title}</Link>
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-ink-body">
                      {item.description}
                    </p>
                  </div>
                  <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
                    <Link
                      href={item.href}
                      className="text-xs font-semibold text-ink-heading group-hover:text-[#e84c54]"
                    >
                      Open destination
                    </Link>
                    <Link
                      href={item.href}
                      aria-label={`Open ${item.title}`}
                      className="grid h-9 w-9 place-items-center rounded-full border border-line-strong text-ink-heading transition-all group-hover:border-transparent group-hover:bg-[#18181b] group-hover:text-white"
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  </div>
                </SoaleCard>
              ))}
            </div>
          </Container>
        </section>
      </main>

      <Footer settings={settings} brand={brand} />
      <MotionRuntime />
      <ScrollCardChoreography />
    </div>
  );
}
