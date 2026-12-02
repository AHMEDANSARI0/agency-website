import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import "@/styles/neuros-inner-pages.css";
import { Container } from "@/components/ui/Container";

export default function NotFoundPage() {
  return (
    <main
      id="main-content"
      className="neuros-light-surface flex min-h-[82vh] items-center bg-canvas py-20 text-ink-body"
    >
      <Container className="max-w-2xl">
        <div className="rounded-[25px] border border-line bg-surface-card p-8 text-center sm:p-14">
          <div aria-hidden="true" className="mx-auto mb-4 flex justify-center">
            <svg viewBox="0 0 220 82" className="h-16 w-auto sm:h-20">
              <text
                x="110"
                y="68"
                textAnchor="middle"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                className="font-heading text-[68px] font-semibold text-ink-heading"
              >
                404
              </text>
            </svg>
          </div>
          <p className="font-mono text-xs font-medium uppercase tracking-[0.12em] text-ink-muted">
            / page not found /
          </p>
          <h1 className="mt-3 font-heading text-2xl font-normal tracking-[-0.03em] text-ink-heading sm:text-4xl">
            We couldn’t find that page.
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-muted sm:text-base">
            The link may be outdated or the address may have moved. Use one of
            the links below to get back on track.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1F1F1F] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:opacity-90"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Home</span>
            </Link>
            <Link
              href="/services"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line-strong bg-surface px-5 py-2.5 text-sm font-semibold text-ink-heading transition-colors hover:bg-surface-muted"
            >
              <span>Browse Services</span>
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line-strong bg-surface px-5 py-2.5 text-sm font-semibold text-ink-heading transition-colors hover:bg-surface-muted"
            >
              <span>Contact Us</span>
              <ArrowUpRight className="h-4 w-4 text-ink-heading" />
            </Link>
          </div>
        </div>
      </Container>
    </main>
  );
}
