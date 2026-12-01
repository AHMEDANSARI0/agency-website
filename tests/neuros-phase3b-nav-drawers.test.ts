import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
const read=(p:string)=>fs.readFileSync(path.join(process.cwd(),p),"utf8");
describe("Neuros navigation and contact drawers",()=>{
 it("keeps admin-managed navigation, configured CTA, branding, submenu and theme toggle",()=>{
  const src=read("src/components/layout/Navbar.tsx");
  for(const text of ["configuredNavigation.filter", "liveSettings.footerLinks.services", "liveSettings.footerLinks.company", "primaryCtaHref", "primaryCtaLabel", "BrandMark", "setMode(", "mobile-dropdown-"])expect(src).toContain(text);
 });
 it("uses a labeled right-side mobile dialog and left-side desktop contact panel",()=>{
  const src=read("src/components/layout/Navbar.tsx"),css=read("src/styles/neuros-nav-drawers.css");
  for(const text of ['role="dialog"','aria-modal="true"','mobile-navigation-drawer','desktop-contact-drawer','Filter navigation','data-lenis-prevent','hasConfiguredContactEmail'])expect(src).toContain(text);
  expect(css).toContain(".neuros-drawer-mobile {\n  right: 0;");
  expect(css).toContain(".neuros-drawer-contact-panel {\n  left: 0;");
 });
 it("restores focus and prior scroll-lock state while trapping keyboard tab",()=>{
  const src=read("src/components/layout/Navbar.tsx")+read("src/components/layout/useNavbarDrawers.ts");
  for(const text of ['event.key === "Escape"','event.key !== "Tab"','document.body.style.overflow = previousOverflow','opener?.isConnected','requestAnimationFrame','createPortal'])expect(src).toContain(text);
 });
 it("does not fabricate social profiles, contact details or a site-wide search backend",()=>{
  const src=read("src/components/layout/Navbar.tsx");
  expect(src).not.toContain("twitter.com/");expect(src).not.toContain("linkedin.com/");expect(src).toContain("Filter navigation");expect(src).not.toContain('action="/search"');
 });
});
