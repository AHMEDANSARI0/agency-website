import React from "react";
import Link from "next/link";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mt-breadcrumbs">
      <ol className="flex min-w-0 flex-wrap items-center gap-2 text-xs font-medium text-ink-muted">
        <li>
          <Link href="/" className="transition-colors hover:text-ink-heading">
            Home
          </Link>
        </li>
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li
              key={`${item.label}-${idx}`}
              className={isLast ? "inline-flex min-w-0 max-w-full items-center gap-2" : "inline-flex items-center gap-2"}
            >
              <span
                aria-hidden="true"
                className="mt-breadcrumb-slash text-ink-muted"
              >
                /
              </span>
              {item.href && !isLast ? (
                <Link
                  href={item.href}
                  className="transition-colors hover:text-ink-heading"
                >
                  {item.label}
                </Link>
              ) : (
                // Phase 39 (A4): a long page title ends in "…" instead of being cut or wrapping the tab.
                <span aria-current="page" title={item.label} className="mt-breadcrumb-current font-semibold text-ink-heading">
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
