"use client";

import { useEffect } from "react";

/**
 * The admin is always light (Shopify-admin style), whatever colour mode the
 * storefront visitor theme uses. Tailwind `dark:` variants key off the <html>
 * element, so pin it to light while an admin screen is mounted and restore
 * the visitor's mode afterwards. Preview iframes are separate documents and
 * keep the real storefront mode.
 */
export function AdminLightMode() {
  useEffect(() => {
    const root = document.documentElement;
    const previousTheme = root.getAttribute("data-theme");
    const hadDarkClass = root.classList.contains("dark");
    const enforce = () => {
      if (root.getAttribute("data-theme") !== "light") {
        root.setAttribute("data-theme", "light");
      }
      if (root.classList.contains("dark")) root.classList.remove("dark");
    };
    enforce();
    const observer = new MutationObserver(enforce);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme", "class"] });
    return () => {
      observer.disconnect();
      if (previousTheme) root.setAttribute("data-theme", previousTheme);
      root.classList.toggle("dark", hadDarkClass);
    };
  }, []);
  return null;
}
