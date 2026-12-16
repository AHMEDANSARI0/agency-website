import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import {
  getCachedPageBySlug,
  getCachedPublishedBlogPosts,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { InnerPageView } from "@/features/inner-pages/InnerPageView";
import { renderBlogPage } from "@/features/inner-pages/views/blog";

export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("blog");
}

export default async function BlogIndexPage() {
  const [posts, settings, pageDoc] = await Promise.all([
    getCachedPublishedBlogPosts(),
    getCachedSiteSettings(),
    getCachedPageBySlug("blog"),
  ]);

  return (
    <InnerPageView
      path="/blog"
      render={renderBlogPage}
      settings={settings}
      pageDoc={pageDoc}
      data={{ blogPosts: posts }}
    />
  );
}
