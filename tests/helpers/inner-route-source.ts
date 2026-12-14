import fs from "node:fs";
import path from "node:path";

/**
 * Phase 37 — the built-in inner routes are thin: the page markup lives in
 * src/features/inner-pages/views/<slug>.tsx (shared with the page builder)
 * and the wrapper in InnerPageView.tsx. Source-reading tests read all three.
 */
export function readRouteSource(file: string): string {
  const abs = path.isAbsolute(file) ? file : path.join(process.cwd(), file);
  const src = fs.readFileSync(abs, "utf8");
  const m = /src[\\/]app[\\/]\(website\)[\\/]([a-z-]+)[\\/]page\.tsx$/.exec(abs);
  if (!m) return src;
  const view = path.join(process.cwd(), "src/features/inner-pages/views", `${m[1]}.tsx`);
  if (!fs.existsSync(view)) return src;
  const wrapper = path.join(process.cwd(), "src/features/inner-pages/InnerPageView.tsx");
  return [src, fs.readFileSync(view, "utf8"), fs.readFileSync(wrapper, "utf8")].join("\n");
}
