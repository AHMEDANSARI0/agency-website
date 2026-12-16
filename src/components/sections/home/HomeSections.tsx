import React from "react";
import Link from "next/link";
import type { BlogPost } from "@/types/content";
import { WaveText } from "@/components/animations/WaveText";
import "@/styles/home-sections.css";
import { HomeGradientOutlinePill } from "@/components/sections/home/HomeShared";

/**
 * "Latest articles" island used by pages built in Admin → Pages.
 * Phase 45: the Classic home sections (partner strip, about split, feature
 * banner) that lived here were removed with the Classic home.
 */
export function HomeBlogSection({
  posts,
  badgeLabel,
  title,
  ctaLabel,
  ctaHref,
}: {
  posts: BlogPost[];
  badgeLabel: string;
  title: string;
  ctaLabel: string;
  ctaHref: string;
}) {
  if (!posts.length) return null;
  return (
    <div className="mt-blog-home-island relative overflow-hidden">
      <svg
        aria-hidden="true"
        viewBox="0 0 420 680"
        fill="none"
        className="mt-blog-left-waves pointer-events-none"
      >
        {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130].map(
          (o) => (
            <path
              key={o}
              d={`M ${-95 + o * 0.32} ${55 + o * 0.95} C ${175 - o * 0.45} ${145 + o * 0.72}, ${235 - o * 0.52} ${365 + o * 0.35}, ${-75 + o * 0.24} ${565 + o * 0.8}`}
              stroke="rgba(25, 27, 34, 0.14)"
              strokeWidth="1.05"
            />
          )
        )}
      </svg>

      <div className="mt-blog-home-inner">
        <div className="mb-10">
          <p className="mt-slash-eyebrow">{badgeLabel}</p>
          <h2 data-reveal="heading" className="mt-editorial-h2 max-w-2xl">
            <WaveText text={title} />
          </h2>
        </div>

        <div className="mt-blog-rows">
          {posts.slice(0, 3).map((post, idx) => {
            const d = post.publishedAt
              ? new Date(post.publishedAt)
              : new Date(post.updatedAt);
            const validDate = !Number.isNaN(d.getTime());
            const day = validDate
              ? String(d.getUTCDate()).padStart(2, "0")
              : "01";
            const monthYear = validDate
              ? d.toLocaleDateString("en-US", {
                  month: "short",
                  year: "numeric",
                  timeZone: "UTC",
                })
              : "2026";
            return (
              <article
                key={post.id}
                data-reveal="card"
                style={{ "--d": idx } as React.CSSProperties}
                className="mt-blog-row-item mt-blog-row"
              >
                <div className="mt-blog-date-col">
                  <span className="mt-blog-day">{day}</span>
                  <span className="mt-blog-month">{monthYear}</span>
                </div>

                <div className="mt-blog-body-col">
                  <h3 className="mt-blog-row-title">
                    <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                  </h3>
                  <p className="mt-blog-row-excerpt">{post.excerpt}</p>
                  <div className="mt-blog-row-meta">
                    <span>/ {post.category} /</span>
                    <span>{post.authorName}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-10 sm:pl-[132px]">
          <HomeGradientOutlinePill href={ctaHref} label={ctaLabel} />
        </div>
      </div>
    </div>
  );
}
