"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import "@/styles/neuros-nav-drawers.css";
import { usePathname } from "next/navigation";
import { ArrowUpRight, ChevronDown, Grid2X2, Menu, SunMoon, X } from "lucide-react";
import type { BrandAssetConfig } from "@/types/brand";
import type { SiteSettings } from "@/types/content";
import { BrandMark } from "@/components/ui/BrandMark";
import { useTheme } from "@/features/themes/ThemeProvider";
import { resolveNavbarStyleSettings } from "@/features/admin/navbar-style-defaults";
import { hasConfiguredContactEmail } from "@/lib/placeholders";
import { useNavbarDrawers } from "./useNavbarDrawers";

interface NavbarProps { brand: BrandAssetConfig; settings: SiteSettings }

const DEFAULT_FALLBACK_LINKS = [
  { id: "nav-services", label: "Services", href: "/services" },
  { id: "nav-solutions", label: "Solutions", href: "/solutions" },
  { id: "nav-cases", label: "Case Studies", href: "/case-studies" },
  { id: "nav-pricing", label: "Pricing", href: "/pricing" },
  { id: "nav-demos", label: "Live Demos", href: "/demos" },
  { id: "nav-about", label: "About", href: "/about" },
];

export function Navbar({ brand, settings }: NavbarProps) {
  const pathname = usePathname();
  const { resolvedMode, setMode } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [menuSearch, setMenuSearch] = useState("");
  const [collapsedSearchMenus, setCollapsedSearchMenus] = useState<string[]>([]);
  const drawerRef = useRef<HTMLElement>(null);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [previewSettings, setPreviewSettings] =
    useState<Partial<SiteSettings> | null>(null);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onPreviewUpdate = (event: Event) => {
      const detail = (event as CustomEvent<Partial<SiteSettings>>).detail;
      if (detail && typeof detail === "object") setPreviewSettings(detail);
    };
    window.addEventListener("omniflow:ve-navbar-update", onPreviewUpdate);
    return () =>
      window.removeEventListener("omniflow:ve-navbar-update", onPreviewUpdate);
  }, []);

  const liveSettings = previewSettings ? { ...settings, ...previewSettings } : settings;
  const configuredNavigation = previewSettings?.navigation ?? settings.navigation;
  useEffect(() => { setMobileOpen(false); setContactOpen(false); setOpenMenu(null); setMenuSearch(""); }, [pathname]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setOpenMenu(null); setMobileOpen(false); setContactOpen(false); }
    };
    const onOutsideClick = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!headerRef.current?.contains(target) && !drawerRef.current?.contains(target)) {
        setOpenMenu(null); setMobileOpen(false); setContactOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onOutsideClick);
    return () => { document.removeEventListener("keydown", onKeyDown); document.removeEventListener("pointerdown", onOutsideClick); };
  }, []);

  useNavbarDrawers({ mobileOpen, contactOpen, drawerRef, setMobileOpen, setContactOpen, setOpenMenu });

  // Top-level links remain completely controlled by Admin Settings > Navigation.
  const configuredLinks = configuredNavigation.filter((item) =>
    item.isVisible && item.href.trim() !== "/" && item.href.trim() !== "/work" &&
    item.href.trim() !== liveSettings.primaryCtaHref.split("?")[0]
  ).sort((a, b) => a.order - b.order);
  const visibleLinks = configuredLinks.length ? configuredLinks : DEFAULT_FALLBACK_LINKS;
  const primaryCtaHref = liveSettings.primaryCtaHref?.trim() || "/contact?intent=call";
  const primaryCtaLabel = liveSettings.primaryCtaLabel?.trim() || "Book a Free Review";
  const navbarStyle = resolveNavbarStyleSettings(liveSettings.navbarStyle);
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--of-home-nav-height", `${navbarStyle.barHeight}px`);
    return () => {
      root.style.removeProperty("--of-home-nav-height");
    };
  }, [navbarStyle.barHeight]);

  const navbarCssVariables = {
    top: "0px",
    width: `calc(100% - ${navbarStyle.sideInset * 2}px)`,
    maxWidth: `${navbarStyle.maxWidth}px`,
    "--nav-bar-height": `${navbarStyle.barHeight}px`,
    "--nav-bar-padding-x": `${navbarStyle.barPaddingX}px`,
    "--nav-bar-radius": `${navbarStyle.barRadius}px`,
    "--nav-border-width": `${navbarStyle.borderWidth}px`,
    "--nav-blur": `${navbarStyle.backdropBlur}px`,
    "--nav-bar-shadow-blur": `${navbarStyle.barShadowBlur}px`,
    "--nav-bar-shadow-opacity": `${navbarStyle.barShadowOpacity}%`,
    "--nav-group-gap": `${navbarStyle.groupGap}px`,
    "--nav-gap": `${navbarStyle.navGap}px`,
    "--nav-link-font-size": `${navbarStyle.linkFontSize}px`,
    "--nav-link-font-weight": navbarStyle.linkFontWeight,
    "--nav-link-padding-x": `${navbarStyle.linkPaddingX}px`,
    "--nav-link-padding-y": `${navbarStyle.linkPaddingY}px`,
    "--nav-link-radius": `${navbarStyle.linkRadius}px`,
    "--nav-button-font-size": `${navbarStyle.buttonFontSize}px`,
    "--nav-button-font-weight": navbarStyle.buttonFontWeight,
    "--nav-button-padding-x": `${navbarStyle.buttonPaddingX}px`,
    "--nav-button-padding-y": `${navbarStyle.buttonPaddingY}px`,
    "--nav-button-radius": `${navbarStyle.buttonRadius}px`,
    "--nav-button-icon-gap": `${navbarStyle.buttonIconGap}px`,
    "--nav-control-size": `${navbarStyle.controlSize}px`,
    "--nav-dropdown-width": `${navbarStyle.dropdownWidth}px`,
    "--nav-dropdown-radius": `${navbarStyle.dropdownRadius}px`,
    "--nav-dropdown-padding": `${navbarStyle.dropdownPadding}px`,
    "--nav-mobile-padding": `${navbarStyle.mobileDrawerPadding}px`,
    "--nav-hover-lift": `-${navbarStyle.hoverLift}px`,
    "--nav-transition-duration": `${navbarStyle.transitionDuration}ms`,
    "--nav-shadow-opacity": `${navbarStyle.shadowOpacity}%`,
    "--nav-accent-start": navbarStyle.accentStart,
    "--nav-accent-end": navbarStyle.accentEnd,
    "--nav-dark-background": navbarStyle.darkBackground,
    "--nav-dark-background-opacity": `${navbarStyle.darkBackgroundOpacity}%`,
    "--nav-dark-panel": navbarStyle.darkPanel,
    "--nav-dark-text": navbarStyle.darkText,
    "--nav-dark-muted-text": navbarStyle.darkMutedText,
    "--nav-dark-border": navbarStyle.darkBorder,
    "--nav-dark-border-opacity": `${navbarStyle.darkBorderOpacity}%`,
    "--nav-dark-hover-background": navbarStyle.darkHoverBackground,
    "--nav-dark-hover-text": navbarStyle.darkHoverText,
    "--nav-dark-button-background": navbarStyle.darkButtonBackground,
    "--nav-dark-button-background-opacity": `${navbarStyle.darkButtonBackgroundOpacity}%`,
    "--nav-dark-button-text": navbarStyle.darkButtonText,
    "--nav-dark-button-border": navbarStyle.darkButtonBorder,
    "--nav-dark-button-border-opacity": `${navbarStyle.darkButtonBorderOpacity}%`,
    "--nav-dark-button-hover-background": navbarStyle.darkButtonHoverBackground,
    "--nav-dark-button-hover-text": navbarStyle.darkButtonHoverText,
    "--nav-light-background": navbarStyle.lightBackground,
    "--nav-light-background-opacity": `${navbarStyle.lightBackgroundOpacity}%`,
    "--nav-light-panel": navbarStyle.lightPanel,
    "--nav-light-text": navbarStyle.lightText,
    "--nav-light-muted-text": navbarStyle.lightMutedText,
    "--nav-light-border": navbarStyle.lightBorder,
    "--nav-light-border-opacity": `${navbarStyle.lightBorderOpacity}%`,
    "--nav-light-hover-background": navbarStyle.lightHoverBackground,
    "--nav-light-hover-text": navbarStyle.lightHoverText,
    "--nav-light-button-background": navbarStyle.lightButtonBackground,
    "--nav-light-button-background-opacity": `${navbarStyle.lightButtonBackgroundOpacity}%`,
    "--nav-light-button-text": navbarStyle.lightButtonText,
    "--nav-light-button-border": navbarStyle.lightButtonBorder,
    "--nav-light-button-border-opacity": `${navbarStyle.lightButtonBorderOpacity}%`,
    "--nav-light-button-hover-background": navbarStyle.lightButtonHoverBackground,
    "--nav-light-button-hover-text": navbarStyle.lightButtonHoverText,
  } as React.CSSProperties;
  const isLinkActive = (href: string) => {
    const clean = href.split("?")[0]?.split("#")[0] || "/";
    return clean === "/" ? pathname === "/" : pathname === clean || pathname.startsWith(`${clean}/`);
  };
  // Dropdown contents are existing, admin-managed footer links rather than
  // hardcoded destinations. Only show a chevron when a group has visible items.
  const getChildren = (href: string) => {
    const base = href.split(/[?#]/)[0]?.replace(/\/$/, "");
    const entries = base === "/services" ? liveSettings.footerLinks.services : base === "/about" ? liveSettings.footerLinks.company : [];
    return [...entries].filter((entry) => entry.isVisible && entry.href.trim() && entry.href !== href)
      .sort((a, b) => a.order - b.order);
  };

  const query = menuSearch.trim().toLocaleLowerCase();
  const mobileLinks = visibleLinks.filter((item) =>
    !query || item.label.toLocaleLowerCase().includes(query) || getChildren(item.href).some((child) => child.label.toLocaleLowerCase().includes(query))
  );
  const closeDrawer = () => { setMobileOpen(false); setContactOpen(false); setOpenMenu(null); setMenuSearch(""); };
  const portalStyle = { ...navbarCssVariables, width: "100%", maxWidth: "none" } as React.CSSProperties;

  return (
    <>
    <header ref={headerRef} data-ve-global-element="header" style={navbarCssVariables} className={`of-floating-header ${pathname === "/" ? "of-floating-header-home" : ""} sticky z-40 mx-auto`}>
      <div className="of-floating-bar flex items-center justify-between">
        <button type="button" className="of-nav-control neuros-contact-open" aria-label="Open contact panel" aria-expanded={contactOpen} aria-controls="desktop-contact-drawer" onClick={() => { setMobileOpen(false); setOpenMenu(null); setContactOpen(true); }}><Grid2X2 className="h-4 w-4" aria-hidden="true" /></button>
        <div className="shrink-0"><BrandMark brand={brand} size={navbarStyle.brandMarkSize} tone={pathname === "/" ? "light" : "auto"} /></div>
        <nav aria-label="Primary navigation" className="hidden min-w-0 items-center justify-center gap-0.5 xl:flex">
          {visibleLinks.map((item) => {
            const children = getChildren(item.href);
            const expanded = openMenu === item.id;
            return (
              <div key={item.id} className="of-nav-group relative" onMouseEnter={() => children.length && setOpenMenu(item.id)} onMouseLeave={() => setOpenMenu(null)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpenMenu(null); }}>
                <div className="of-nav-item flex items-center">
                  <Link href={item.href} aria-current={isLinkActive(item.href) ? "page" : undefined} className="of-nav-label">{item.label}</Link>
                  {children.length > 0 && <button type="button" className="of-nav-chevron" aria-label={`${item.label} submenu`} aria-expanded={expanded} aria-controls={`dropdown-${item.id}`} onClick={() => setOpenMenu(expanded ? null : item.id)}><ChevronDown className={`h-3 w-3 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden="true" /></button>}
                </div>
                {children.length > 0 && expanded && <div className="of-dropdown-wrap" id={`dropdown-${item.id}`}><div className="of-dropdown">{children.map((child) => <Link key={child.id} href={child.href} className="of-dropdown-link" onClick={() => setOpenMenu(null)}>{child.label}</Link>)}</div></div>}
              </div>
            );
          })}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <Link href={primaryCtaHref} className="of-nav-cta hidden sm:inline-flex"><span>{primaryCtaLabel}</span><ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
          <button type="button" className="of-nav-control" aria-label="Switch color theme" title="Switch light or dark theme" onClick={() => setMode(resolvedMode === "dark" ? "light" : "dark")}><SunMoon className="h-4 w-4" aria-hidden="true" /></button>
          <button type="button" className="of-nav-control neuros-mobile-open xl:hidden" aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={mobileOpen} aria-controls="mobile-navigation-drawer" onClick={() => { setMobileOpen(!mobileOpen); setOpenMenu(null); }}>{mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
        </div>
      </div>
    </header>
    {(mobileOpen || contactOpen) && typeof document !== "undefined" && createPortal(
      <div className="of-floating-header neuros-drawer-root" style={portalStyle}>
        <button type="button" className="neuros-drawer-backdrop" aria-label={mobileOpen ? "Close navigation" : "Close contact panel"} tabIndex={-1} onClick={closeDrawer} />
        {mobileOpen ? (
          <aside ref={drawerRef} id="mobile-navigation-drawer" role="dialog" aria-modal="true" aria-labelledby="mobile-drawer-title" tabIndex={-1} data-lenis-prevent className="neuros-drawer neuros-drawer-mobile">
            <div className="neuros-drawer-top">
              <h2 id="mobile-drawer-title" className="neuros-drawer-title">Navigation</h2>
              <button type="button" data-drawer-close className="neuros-drawer-close" aria-label="Close navigation" onClick={closeDrawer}><X aria-hidden="true" /></button>
            </div>
            <label htmlFor="neuros-menu-search" className="neuros-drawer-label">Filter navigation</label>
            <input id="neuros-menu-search" type="search" value={menuSearch} onChange={(event) => { setMenuSearch(event.target.value); setCollapsedSearchMenus([]); setOpenMenu(null); }} placeholder="Find a menu item" className="neuros-drawer-search" />
            <nav aria-label="Mobile navigation">
              {mobileLinks.length === 0 && <p className="neuros-drawer-empty">No matching menu items.</p>}
              {mobileLinks.map((item) => {
                const allChildren = getChildren(item.href);
                const children = !query || item.label.toLocaleLowerCase().includes(query) ? allChildren : allChildren.filter((child) => child.label.toLocaleLowerCase().includes(query));
                const autoExpand = Boolean(query) && !item.label.toLocaleLowerCase().includes(query) && children.length > 0;
                const expanded = autoExpand ? !collapsedSearchMenus.includes(item.id) : openMenu === item.id;
                return <div key={item.id} className="neuros-drawer-item">
                  <div className="flex items-center"><Link href={item.href} aria-current={isLinkActive(item.href) ? "page" : undefined} className="of-mobile-link flex-1" onClick={closeDrawer}>{item.label}</Link>
                    {children.length > 0 && <button type="button" className="neuros-submenu-toggle" aria-label={`${item.label} submenu`} aria-expanded={expanded} aria-controls={`mobile-dropdown-${item.id}`} onClick={() => autoExpand ? setCollapsedSearchMenus((current) => expanded ? [...current, item.id] : current.filter((id) => id !== item.id)) : setOpenMenu(expanded ? null : item.id)}><ChevronDown className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden="true" /></button>}
                  </div>
                  {children.length > 0 && expanded && <div id={`mobile-dropdown-${item.id}`} className="neuros-drawer-submenu">{children.map((child) => <Link key={child.id} href={child.href} className="of-mobile-link block text-sm" onClick={closeDrawer}>{child.label}</Link>)}</div>}
                </div>;
              })}
            </nav>
            <div className="neuros-drawer-contact">
              <p className="neuros-drawer-label">Contact</p>
              {hasConfiguredContactEmail(liveSettings.contactEmail) ? <a href={`mailto:${liveSettings.contactEmail}`}>{liveSettings.contactEmail}</a> : <Link href="/contact" onClick={closeDrawer}>Send an enquiry</Link>}
              {liveSettings.supportHours && <p>{liveSettings.supportHours}</p>}
              <Link href={primaryCtaHref} className="neuros-drawer-cta" onClick={closeDrawer}>{primaryCtaLabel}<ArrowUpRight className="h-4 w-4" aria-hidden="true" /></Link>
            </div>
          </aside>
        ) : (
          <aside ref={drawerRef} id="desktop-contact-drawer" role="dialog" aria-modal="true" aria-labelledby="contact-drawer-title" tabIndex={-1} data-lenis-prevent className="neuros-drawer neuros-drawer-contact-panel">
            <div className="neuros-drawer-top">
              <h2 id="contact-drawer-title" className="neuros-drawer-title">Contact</h2>
              <button type="button" data-drawer-close className="neuros-drawer-close" aria-label="Close contact panel" onClick={closeDrawer}><X aria-hidden="true" /></button>
            </div>
            <BrandMark brand={brand} tone="inverse" size={navbarStyle.brandMarkSize} />
            <p className="neuros-contact-positioning">{liveSettings.positioning}</p>
            <div className="neuros-drawer-contact">
              {hasConfiguredContactEmail(liveSettings.contactEmail) ? <a href={`mailto:${liveSettings.contactEmail}`}>{liveSettings.contactEmail}</a> : <Link href="/contact" onClick={closeDrawer}>Send an enquiry</Link>}
              {liveSettings.supportHours && <p>{liveSettings.supportHours}</p>}
              <Link href={primaryCtaHref} className="neuros-drawer-cta" onClick={closeDrawer}>{primaryCtaLabel}<ArrowUpRight className="h-4 w-4" aria-hidden="true" /></Link>
            </div>
          </aside>
        )}
      </div>, document.body
    )}
    </>
  );
}
