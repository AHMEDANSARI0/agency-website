import React from "react";
import Link from "next/link";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="neuros-breadcrumbs">
      <ol className="flex flex-wrap items-center gap-2 text-xs font-medium text-ink-muted">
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
              className="inline-flex items-center gap-2"
            >
              <span
                aria-hidden="true"
                className="neuros-breadcrumb-slash text-ink-muted"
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
                <span aria-current="page" className="font-semibold text-ink-heading">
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
