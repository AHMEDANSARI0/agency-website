"use client";

import React from "react";

/** `list` id shared by every link field in the editor (header, footer, buttons). */
export const SITE_LINKS_LIST_ID = "mt-site-links";

interface SiteLinksDatalistProps {
  links: { href: string; label: string }[];
}

/**
 * Suggestions for link fields: every page of the site (built-in and the ones
 * you created). Any other path or https:// URL can still be typed.
 */
export function SiteLinksDatalist({ links }: SiteLinksDatalistProps) {
  const seen = new Set<string>();
  return (
    <datalist id={SITE_LINKS_LIST_ID} data-testid="site-links-datalist">
      {links
        .filter((link) => (seen.has(link.href) ? false : (seen.add(link.href), true)))
        .map((link) => (
          <option key={link.href} value={link.href} label={link.label} />
        ))}
    </datalist>
  );
}
