"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { ArrowUpRight, Search, X } from "lucide-react";

export interface QuickJumpEntry {
  id: string;
  label: string;
  href: string;
  group: string;
}

interface NavbarSearchDialogProps {
  open: boolean;
  entries: QuickJumpEntry[];
  onClose: () => void;
}

export function NavbarSearchDialog({
  open,
  entries,
  onClose,
}: NavbarSearchDialogProps) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const raf = requestAnimationFrame(() => inputRef.current?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  const q = query.trim().toLowerCase();
  const filtered = entries.filter(
    (item) =>
      !q ||
      item.label.toLowerCase().includes(q) ||
      item.group.toLowerCase().includes(q) ||
      item.href.toLowerCase().includes(q)
  );

  return createPortal(
    <div className="neuros-search-modal-root">
      <button
        type="button"
        aria-label="Close quick navigation"
        className="neuros-search-modal-backdrop"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="neuros-quick-jump-title"
        className="neuros-search-modal-card"
      >
        <div className="neuros-search-modal-head">
          <div className="flex items-center gap-2.5 text-[#171717]">
            <Search className="h-4 w-4 text-[#666]" aria-hidden="true" />
            <h2 id="neuros-quick-jump-title" className="text-sm font-semibold">
              Quick jump
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close quick jump"
            onClick={onClose}
            className="neuros-search-modal-close"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Jump to a page, service, or section..."
          aria-label="Jump to a page, service, or section"
          className="neuros-search-modal-input"
        />

        <div className="neuros-search-modal-results" data-lenis-prevent>
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#666]">
              No matching pages found.
            </p>
          ) : (
            filtered.map((entry) => (
              <Link
                key={`${entry.group}-${entry.id}-${entry.href}`}
                href={entry.href}
                onClick={onClose}
                className="neuros-search-modal-link"
              >
                <div>
                  <span className="block text-sm font-medium text-[#171717]">
                    {entry.label}
                  </span>
                  <span className="block text-xs text-[#6B7280]">
                    {entry.group}
                  </span>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-[#6B7280]"
                  aria-hidden="true"
                />
              </Link>
            ))
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
