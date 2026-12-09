"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import type { BlogPost } from "@/types/content";
import { MtCard } from "@/components/ui/mt";
import { CoverImage } from "@/components/ui/CoverImage";
import {
  resolveBlogSidebarContent,
  type BlogSidebarContent,
} from "@/features/pages/inner-page-extras";
import { resolvePageLabels, type PageLabels } from "@/features/pages/page-labels";
import "@/styles/mt-blog-list.css";

const FALLBACK_COVERS = [
  "/images/mt-systems-core.jpg",
  "/images/mt-ribbon-flow.jpg",
  "/images/mt-workflow-tubes.jpg",
];

type Filter =
  | { kind: "all" }
  | { kind: "category"; value: string }
  | { kind: "tag"; value: string }
  | { kind: "archive"; value: string };

const validDate = (iso: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
};

const archiveKey = (d: Date) =>
  d.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/** Page numbers with ellipsis gaps: 1 … 4 5 6 … 12 */
function pageList(current: number, total: number): (number | "gap")[] {
  if (total <= 6) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("gap");
    out.push(p);
  });
  return out;
}

export function BlogFilterList({
  posts,
  sidebar,
  labels,
}: {
  posts: BlogPost[];
  sidebar?: BlogSidebarContent;
  labels?: PageLabels;
}) {
  const content = sidebar ?? resolveBlogSidebarContent(null);
  const L = labels ?? resolvePageLabels(null, "blog");
  const pageSize = content.postsPerPage;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>({ kind: "all" });
  const [page, setPage] = useState(1);
  const listTopRef = useRef<HTMLDivElement | null>(null);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    posts.forEach((p) => counts.set(p.category, (counts.get(p.category) ?? 0) + 1));
    return [...counts.entries()];
  }, [posts]);

  const tags = useMemo(
    () => Array.from(new Set(posts.flatMap((p) => p.tags))).slice(0, 24),
    [posts]
  );

  const archives = useMemo(() => {
    const keys: string[] = [];
    posts.forEach((p) => {
      const d = validDate(p.publishedAt);
      if (d && !keys.includes(archiveKey(d))) keys.push(archiveKey(d));
    });
    return keys.slice(0, 12);
  }, [posts]);

  const recent = useMemo(
    () =>
      [...posts]
        .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""))
        .slice(0, 3),
    [posts]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((post) => {
      if (filter.kind === "category" && post.category !== filter.value) return false;
      if (filter.kind === "tag" && !post.tags.includes(filter.value)) return false;
      if (filter.kind === "archive") {
        const d = validDate(post.publishedAt);
        if (!d || archiveKey(d) !== filter.value) return false;
      }
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [posts, query, filter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const applyFilter = (next: Filter) => {
    setFilter(next);
    setPage(1);
  };
  const goToPage = (next: number) => {
    setPage(next);
    listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const isActive = (kind: Filter["kind"], value?: string) =>
    filter.kind === kind && (kind === "all" || ("value" in filter && filter.value === value));

  return (
    <div
      ref={listTopRef}
      className={`mt-blog-layout ${content.showSidebar ? "" : "mt-blog-layout--full"}`}
    >
      <div className="mt-blog-main">
        {filter.kind !== "all" && (
          <p className="mt-blog-filter-note">
            {L.blogShowingLabel} <strong>{"value" in filter ? filter.value : ""}</strong>{" "}
            <button type="button" onClick={() => applyFilter({ kind: "all" })}>
              {L.blogClearFilterLabel}
            </button>
          </p>
        )}

        {paginated.length === 0 ? (
          <MtCard
            motionId="components-sections-BlogFilterList.tsx:1"
            className="mt-filter-enter rounded-[26px] p-10 text-center"
          >
            <p className="text-sm font-semibold text-ink-heading">{L.blogEmptyTitle}</p>
            <p className="mt-1.5 text-xs text-ink-muted">
              {L.blogEmptyText}
            </p>
          </MtCard>
        ) : (
          <div className="mt-blog-cards">
            {paginated.map((post, idx) => {
              const date = validDate(post.publishedAt);
              const day = date ? String(date.getUTCDate()).padStart(2, "0") : `0${idx + 1}`;
              const monthYear = date
                ? date.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" })
                : "Guide";
              const cover =
                post.featuredImageUrl || FALLBACK_COVERS[idx % FALLBACK_COVERS.length];
              return (
                <MtCard
                  motionId={"components-sections-BlogFilterList.tsx:2:" + String(post.id)}
                  key={`${safePage}-${post.id}`}
                  as="article"
                  interactive
                  staggerIndex={idx}
                  className="mt-blog-index-card mt-filter-enter group"
                >
                  <Link
                    href={`/blog/${post.slug}`}
                    className="mt-blog-index-media"
                    tabIndex={-1}
                    aria-hidden="true"
                  >
                    <CoverImage
                      src={cover}
                      alt=""
                      sizes="(max-width: 1023px) 92vw, 760px"
                      className="mt-blog-index-img"
                      priority={safePage === 1 && idx === 0}
                    />
                  </Link>
                  <div className="mt-blog-index-body">
                    <span className="mt-blog-index-date">
                      <span>{day}</span> {monthYear} · {post.readingTimeMinutes} {L.blogReadTimeSuffix}
                    </span>
                    <h2 className="mt-blog-index-title">
                      <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                    </h2>
                    <p className="mt-blog-index-excerpt">{post.excerpt}</p>
                    <p className="mt-blog-index-tags">
                      / {[post.category, ...post.tags.slice(0, 3)].join(" / ")} /
                    </p>
                  </div>
                </MtCard>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <nav className="mt-blog-pagination" aria-label="Blog pages">
            {pageList(safePage, totalPages).map((p, i) =>
              p === "gap" ? (
                <span key={`gap-${i}`} className="mt-blog-page-gap" aria-hidden="true">
                  …
                </span>
              ) : (
                <button
                  key={p}
                  type="button"
                  onClick={() => goToPage(p)}
                  aria-current={p === safePage ? "page" : undefined}
                  aria-label={`Page ${p}`}
                  className="mt-blog-page-num"
                >
                  {p}
                </button>
              )
            )}
            {safePage < totalPages && (
              <button type="button" onClick={() => goToPage(safePage + 1)} className="mt-blog-page-next">
                {L.blogNextLabel} <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </nav>
        )}
      </div>

      {content.showSidebar && (
        <aside className="mt-blog-sidebar" aria-label="Blog sidebar">
          {content.showSearch && (
            <div className="mt-blog-search">
              <Search aria-hidden="true" className="mt-blog-search-icon" />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                aria-label="Search insights articles"
                placeholder={L.blogSearchPlaceholder}
              />
            </div>
          )}

          {categories.length > 0 && (
            <div className="mt-blog-widget mt-blog-categories">
              {content.categoriesHeading && (
                <h3 className="mt-blog-widget-title">{content.categoriesHeading}</h3>
              )}
              <ul>
                <li>
                  <button
                    type="button"
                    aria-pressed={isActive("all")}
                    data-active={isActive("all") ? "true" : "false"}
                    onClick={() => applyFilter({ kind: "all" })}
                    className="mt-work-tab mt-blog-cat-btn"
                  >
                    {L.blogAllArticlesLabel} <span>({posts.length})</span>
                  </button>
                </li>
                {categories.map(([cat, count]) => (
                  <li key={cat}>
                    <button
                      type="button"
                      aria-pressed={isActive("category", cat)}
                      data-active={isActive("category", cat) ? "true" : "false"}
                      onClick={() => applyFilter({ kind: "category", value: cat })}
                      className="mt-work-tab mt-blog-cat-btn"
                    >
                      {cat} <span>({count})</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {recent.length > 0 && (
            <div className="mt-blog-widget">
              <h3 className="mt-blog-widget-title">{content.recentHeading}</h3>
              <ul className="mt-blog-recent">
                {recent.map((post, idx) => {
                  const d = validDate(post.publishedAt);
                  return (
                    <li key={post.id}>
                      <Link href={`/blog/${post.slug}`} className="mt-blog-recent-link">
                        <span className="mt-blog-recent-thumb">
                          <CoverImage
                            src={post.featuredImageUrl || FALLBACK_COVERS[idx % FALLBACK_COVERS.length]}
                            alt=""
                            sizes="64px"
                          />
                        </span>
                        <span>
                          {d && (
                            <span className="mt-blog-recent-date">
                              {d.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}
                            </span>
                          )}
                          <span className="mt-blog-recent-title">{post.title}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {archives.length > 0 && (
            <div className="mt-blog-widget">
              <h3 className="mt-blog-widget-title">{content.archiveHeading}</h3>
              <ul className="mt-blog-archive">
                {archives.map((key) => (
                  <li key={key}>
                    <button
                      type="button"
                      aria-pressed={isActive("archive", key)}
                      onClick={() => applyFilter({ kind: "archive", value: key })}
                    >
                      {key}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tags.length > 0 && (
            <div className="mt-blog-widget">
              <h3 className="mt-blog-widget-title">{content.tagsHeading}</h3>
              <ul className="mt-blog-tags">
                {tags.map((tag) => (
                  <li key={tag}>
                    <button
                      type="button"
                      aria-pressed={isActive("tag", tag)}
                      data-active={isActive("tag", tag) ? "true" : "false"}
                      className="mt-button-pill"
                      onClick={() => applyFilter({ kind: "tag", value: tag })}
                    >
                      / {tag} /
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {content.promoTitle && (
            <Link
              href={content.promoHref || "/services"}
              {...(/^https?:\/\//i.test(content.promoHref) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="mt-blog-promo"
            >
              {content.promoImageUrl && (
                <CoverImage src={content.promoImageUrl} alt="" sizes="(max-width: 1023px) 92vw, 320px" />
              )}
              <span className="mt-blog-promo-body">
                <span className="mt-blog-promo-title">{content.promoTitle}</span>
                {content.promoText && <span className="mt-blog-promo-text">{content.promoText}</span>}
                {content.promoLabel && (
                  <span className="mt-blog-promo-label">
                    {content.promoLabel} <ChevronRight className="h-3 w-3" aria-hidden="true" />
                  </span>
                )}
              </span>
            </Link>
          )}
        </aside>
      )}
    </div>
  );
}
