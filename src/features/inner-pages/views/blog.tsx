import { resolveBlogSidebarContent } from "@/features/pages/inner-page-extras";
import { resolvePageLabels } from "@/features/pages/page-labels";
import { Container } from "@/components/ui/Container";
import { MtArrowButton } from "@/components/ui/mt";
import { BlogFilterList } from "@/components/sections/BlogFilterList";
import type { InnerPageContext, InnerPageParts } from "@/features/inner-pages/inner-page-types";

/**
 * Phase 37 — the Blog page (moved from app/(website)/blog/page.tsx):
 * header, page content and closing banner. Rendered by the public route
 * through <InnerPageView> and by the page builder canvas.
 */

export function renderBlogPage({ settings, pageDoc, data }: InnerPageContext): InnerPageParts {
  const posts = data.blogPosts ?? [];
  const sidebar = resolveBlogSidebarContent(pageDoc);
  const labels = resolvePageLabels(pageDoc, "blog");

  return {
    className: "mt-secondary-inner mt-blog-page mt-light-surface bg-canvas text-ink-body",
    header: {
      variant: "image",
      pageSlug: "blog",
      breadcrumbs: [{ label: labels.blogBreadcrumbLabel }],
      badge: "Engineering Insights & Playbooks",
      title: "Practical Guides on Reliable Business Automation",
      description: "Straightforward operational advice for service business owners, consultants, and agency leaders — written without AI hype.",
      actions: (
        <MtArrowButton href="/feed.xml" variant="outline" size="sm">
          {labels.blogRssLabel}
        </MtArrowButton>
      ),
    },
    body: (
      <>
        <section className="py-16 sm:py-24">
          <Container>
            <BlogFilterList posts={posts} sidebar={sidebar} labels={labels} />
          </Container>
        </section>
      </>
    ),
    banner: {
      pageSlug: "blog",
      eyebrow: "Put It Into Practice",
      title: "Want help implementing one of these playbooks in your firm?",
      description: "Tell us about your current tools and workflow bottleneck. We will map out a clean, deterministic implementation plan.",
      primaryLabel: settings.primaryCtaLabel,
      primaryHref: settings.primaryCtaHref,
    },
  };
}
