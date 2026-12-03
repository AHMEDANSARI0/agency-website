"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Clock, Search } from "lucide-react";
import type { BlogPost } from "@/types/content";
import { SoaleCard } from "@/components/ui/soale";

const PAGE_SIZE = 6;

export function BlogFilterList({ posts }: { posts: BlogPost[] }) {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [page, setPage] = useState(1);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(posts.map((p) => p.category)));
    return ["All", ...unique];
  }, [posts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((post) => {
      const matchesCat =
        selectedCategory === "All" || post.category === selectedCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [posts, query, selectedCategory]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const delta = e.key === "ArrowRight" ? 1 : -1;
    const nextIdx = (idx + delta + categories.length) % categories.length;
    const nextCat = categories[nextIdx];
    if (nextCat) {
      setSelectedCategory(nextCat);
      setPage(1);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div>
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
        <div
          role="tablist"
          aria-label="Filter articles by category"
          className="neuros-filter-pills"
        >
          {categories.map((cat, idx) => {
            const active = cat === selectedCategory;
            return (
              <button
                key={cat}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                tabIndex={active ? 0 : -1}
                onClick={() => {
                  setSelectedCategory(cat);
                  setPage(1);
                }}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                aria-selected={active}
                data-active={active ? "true" : "false"}
                className="soale-work-tab text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--of-ring-focus)]"
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-80">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            aria-label="Search insights articles"
            placeholder="Search guides & topics…"
            className="w-full rounded-full border border-[var(--of-border-input)] bg-white py-2.5 pl-10 pr-4 text-sm text-ink-heading placeholder:text-ink-muted focus:border-[#e84c54] focus:outline-none"
          />
        </div>
      </div>

      {paginated.length === 0 ? (
        <SoaleCard
          motionId="components-sections-BlogFilterList.tsx:1"
          className="soale-filter-enter mt-10 rounded-[26px] p-10 text-center"
        >
          <p className="text-sm font-semibold text-ink-heading">
            No articles matched your filter.
          </p>
          <p className="mt-1.5 text-xs text-ink-muted">
            Try clearing your search query or choosing another category.
          </p>
        </SoaleCard>
      ) : (
        <div className="mt-10 grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
          {paginated.map((post, idx) => {
            const parsedDate = post.publishedAt
              ? new Date(post.publishedAt)
              : null;
            const validDate =
              parsedDate && !Number.isNaN(parsedDate.getTime())
                ? parsedDate
                : null;
            const dayLabel = validDate
              ? String(validDate.getUTCDate()).padStart(2, "0")
              : `0${idx + 1}`;
            const monthYearLabel = validDate
              ? validDate.toLocaleDateString("en-US", {
                  month: "short",
                  year: "numeric",
                  timeZone: "UTC",
                })
              : "Guide";

            return (
              <SoaleCard
                motionId={
                  "components-sections-BlogFilterList.tsx:2:" + String(post.id)
                }
                key={`${selectedCategory}-${safePage}-${post.id}`}
                as="article"
                interactive
                staggerIndex={idx}
                className="neuros-blog-index-card soale-filter-enter group flex flex-col justify-between rounded-[26px] p-6 sm:p-7"
              >
                <div>
                  <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
                    <div>
                      <span className="block font-heading text-3xl font-medium leading-none tracking-[-0.04em] text-ink-heading">
                        {dayLabel}
                      </span>
                      <span className="mt-1 block font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                        {monthYearLabel}
                      </span>
                    </div>
                    <span className="rounded-full border border-line bg-[#f0f1f4] px-3 py-1 font-mono text-[11px] font-medium text-ink-heading">
                      / {post.category} /
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {post.readingTimeMinutes} min read
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      {post.authorName}
                    </span>
                  </div>

                  <h2 className="neuros-blog-index-title mt-4 font-heading text-xl font-medium leading-snug tracking-[-0.025em] text-ink-heading transition-colors">
                    <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                  </h2>

                  <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-body">
                    {post.excerpt}
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
                  <Link
                    href={`/blog/${post.slug}`}
                    className="inline-flex items-center gap-2 text-xs font-semibold text-ink-heading transition-colors group-hover:text-[#e84c54]"
                  >
                    <span>/ Read article /</span>
                  </Link>
                  <Link
                    href={`/blog/${post.slug}`}
                    aria-label={`Read ${post.title}`}
                    className="neuros-blog-index-circle grid h-10 w-10 place-items-center rounded-full border border-line-strong bg-surface text-ink-heading transition-all"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </div>
              </SoaleCard>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-10 flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="min-h-[44px] rounded-full border border-line-strong bg-surface-card px-5 py-2 text-xs font-semibold text-ink-heading transition-colors hover:bg-surface-muted disabled:opacity-40"
          >
            Previous
          </button>
          <span className="font-mono text-xs text-ink-muted">
            Page {safePage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="min-h-[44px] rounded-full border border-line-strong bg-surface-card px-5 py-2 text-xs font-semibold text-ink-heading transition-colors hover:bg-surface-muted disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
