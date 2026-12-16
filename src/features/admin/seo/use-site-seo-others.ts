"use client";

import { useEffect, useState } from "react";

export interface SiteSeoEntry {
  path: string;
  title: string;
  description: string;
}

let cached: Promise<SiteSeoEntry[]> | null = null;

/** Strips the " | Brand" suffix the site template adds, so editor titles compare 1:1. */
export function stripTemplateSuffix(title: string): string {
  return title.replace(/\s+[|–—]\s+[^|–—]{1,60}$/, "").trim();
}

/**
 * Phase 44 (C6) — titles / descriptions of every public page (from the SEO
 * inspector) for the duplicate checks in the editors. Loaded once per Admin
 * page; roles without SEO access simply get an empty list (no warning).
 */
export function useSiteSeoOthers(): SiteSeoEntry[] {
  const [entries, setEntries] = useState<SiteSeoEntry[]>([]);
  useEffect(() => {
    let alive = true;
    cached ??= fetch("/api/admin/seo/inspector", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { routes: [] }))
      .then((json: { routes?: { routePath: string; resolvedTitle: string; resolvedDescription: string }[] }) =>
        (json.routes ?? []).map((r) => ({ path: r.routePath, title: stripTemplateSuffix(r.resolvedTitle || ""), description: r.resolvedDescription || "" }))
      )
      .catch(() => {
        cached = null;
        return [];
      });
    void cached.then((list) => alive && setEntries(list));
    return () => {
      alive = false;
    };
  }, []);
  return entries;
}
