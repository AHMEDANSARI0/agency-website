import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import {
  getCachedPageBySlug,
  getCachedPublishedBlogPosts,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { resolveBlogSidebarContent } from "@/features/pages/inner-page-extras";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { MtArrowButton } from "@/components/ui/mt";
import { BlogFilterList } from "@/components/sections/BlogFilterList";
import { PageConversionBanner } from "@/components/sections/PageConversionBanner";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("blog");
}

export default async function BlogIndexPage() {
  const [posts, settings, pageDoc] = await Promise.all([
    getCachedPublishedBlogPosts(),
    getCachedSiteSettings(),
    getCachedPageBySlug("blog"),
  ]);
  const sidebar = resolveBlogSidebarContent(pageDoc);

  return (
    <div className="mt-secondary-inner mt-blog-page mt-light-surface bg-canvas text-ink-body">
      <PageHeader
        variant="image"
        pageSlug="blog"
        breadcrumbs={[{ label: "Insights" }]}
        badge="Engineering Insights & Playbooks"
        title="Practical Guides on Reliable Business Automation"
        description="Straightforward operational advice for service business owners, consultants, and agency leaders — written without AI hype."
        actions={
          <MtArrowButton href="/feed.xml" variant="outline" size="sm">
            Subscribe via RSS
          </MtArrowButton>
        }
      />

      <section className="py-16 sm:py-24">
        <Container>
          <BlogFilterList posts={posts} sidebar={sidebar} />
        </Container>
      </section>

      <PageConversionBanner
        pageSlug="blog"
        eyebrow="Put It Into Practice"
        title="Want help implementing one of these playbooks in your firm?"
        description="Tell us about your current tools and workflow bottleneck. We will map out a clean, deterministic implementation plan."
        primaryLabel={settings.primaryCtaLabel}
        primaryHref={settings.primaryCtaHref}
      />
    </div>
  );
}
