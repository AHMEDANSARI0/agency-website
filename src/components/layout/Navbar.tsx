"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import "@/styles/mt-nav-drawers.css";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  ChevronDown,
  Grid2X2,
  Menu,
  Search,
  SunMoon,
  X,
} from "lucide-react";
import type { BrandAssetConfig } from "@/types/brand";
import type { NavItem, SiteSettings } from "@/types/content";
import { BrandMark } from "@/components/ui/BrandMark";
import { useTheme } from "@/features/themes/ThemeProvider";
import {
  buildNavbarCssVariables,
  resolveNavbarStyleSettings,
  resolveNavbarBarHeightPx,
} from "@/features/admin/navbar-style-defaults";
import { hasConfiguredContactEmail } from "@/lib/placeholders";
import { NavbarSearchDialog, type QuickJumpEntry } from "./NavbarSearchDialog";
import { useNavbarDrawers } from "./useNavbarDrawers";

interface NavbarProps {
  brand: BrandAssetConfig;
  settings: SiteSettings;
}

const DEFAULT_FALLBACK_LINKS: NavItem[] = [
  { id: "nav-about", label: "Pages", href: "/about", isVisible: true, order: 1 },
  {
    id: "nav-services",
    label: "Services",
    href: "/services",
    isVisible: true,
    order: 2,
  },
  {
    id: "nav-solutions",
    label: "Solutions",
    href: "/solutions",
    isVisible: true,
    order: 3,
  },
  { id: "nav-blog", label: "Blog", href: "/blog", isVisible: true, order: 4 },
  {
    id: "nav-contact",
    label: "Contacts",
    href: "/contact",
    isVisible: true,
    order: 5,
  },
];

const CornerMark = () => (
  <svg viewBox="0 0 6 6" className="mt-corner-mark" aria-hidden="true">
    <path d="M6 0.6V6H0.6L6 0.6Z" fill="currentColor" />
  </svg>
);

export function Navbar({ brand, settings }: NavbarProps) {
  const pathname = usePathname() || "/";
  // Canonical Montolab pill header is permanently locked on all public & 404 routes
  const referenceHeader = !pathname.startsWith("/admin");
  const { resolvedMode, setMode } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuSearch, setMenuSearch] = useState("");
  const [collapsedSearchMenus, setCollapsedSearchMenus] = useState<string[]>(
    []
  );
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
    window.addEventListener("montolab:ve-navbar-update", onPreviewUpdate);
    return () =>
      window.removeEventListener("montolab:ve-navbar-update", onPreviewUpdate);
  }, []);

  const liveSettings = previewSettings
    ? { ...settings, ...previewSettings }
    : settings;
  const configuredNavigation =
    previewSettings?.navigation ?? settings.navigation;

  useEffect(() => {
    setMobileOpen(false);
    setContactOpen(false);
    setSearchOpen(false);
    setOpenMenu(null);
    setMenuSearch("");
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenu(null);
        setMobileOpen(false);
        setContactOpen(false);
        setSearchOpen(false);
      }
    };
    const onOutsideClick = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        !headerRef.current?.contains(target) &&
        !drawerRef.current?.contains(target)
      ) {
        setOpenMenu(null);
        setMobileOpen(false);
        setContactOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onOutsideClick);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onOutsideClick);
    };
  }, []);

  const { scrolled } = useNavbarDrawers({
    mobileOpen,
    contactOpen,
    drawerRef,
    setMobileOpen,
    setContactOpen,
    setOpenMenu,
  });
  const navbarStyle = resolveNavbarStyleSettings(liveSettings.navbarStyle);
  const centeredMode = referenceHeader;

  const configuredLinks = configuredNavigation
    .filter(
      (item) =>
        item.isVisible &&
        item.href.trim() !== "/" &&
        item.href.trim() !== "/work" &&
        item.href.trim() !== liveSettings.primaryCtaHref.trim()
    )
    .sort((a, b) => a.order - b.order);

  const baseLinks = configuredLinks.length
    ? configuredLinks
    : DEFAULT_FALLBACK_LINKS;

  const homeNavItem: NavItem | null =
    centeredMode && navbarStyle.showHomePill !== false
      ? {
          id: "nav-home-pill",
          label: navbarStyle.homeLinkLabel?.trim() || "Home",
          href: "/",
          isVisible: true,
          order: 0,
        }
      : null;

  const allDesktopLinks = homeNavItem ? [homeNavItem, ...baseLinks] : baseLinks;
  const splitPoint = Math.ceil(allDesktopLinks.length / 2);
  const leftLinks = allDesktopLinks.slice(0, splitPoint);
  const rightLinks = allDesktopLinks.slice(splitPoint);

  const primaryCtaHref =
    liveSettings.primaryCtaHref?.trim() || "/contact?intent=call";
  const primaryCtaLabel =
    liveSettings.primaryCtaLabel?.trim() || "Get in touch";

  const navBarHeightPx = resolveNavbarBarHeightPx(navbarStyle, centeredMode);

  useEffect(() => {
    // The site shell already carries the server-rendered value (first paint is
    // final, no layout shift). Re-apply it on the same element so live
    // visual-editor height changes still reach the home hero.
    const target =
      headerRef.current?.closest<HTMLElement>(".mt-site-shell") ??
      document.documentElement;
    const previous = target.style.getPropertyValue("--mt-home-nav-height");
    target.style.setProperty("--mt-home-nav-height", `${navBarHeightPx}px`);
    return () => {
      if (previous) target.style.setProperty("--mt-home-nav-height", previous);
      else target.style.removeProperty("--mt-home-nav-height");
    };
  }, [navBarHeightPx]);

  const navbarCssVariables = buildNavbarCssVariables(navbarStyle, centeredMode);

  const isLinkActive = (href: string) => {
    const clean = href.split("?")[0]?.split("#")[0] || "/";
    return clean === "/"
      ? pathname === "/"
      : pathname === clean || pathname.startsWith(`${clean}/`);
  };

  const getChildren = (item: NavItem) => {
    if (Array.isArray(item.children) && item.children.length > 0) {
      return [...item.children]
        .filter(
          (entry) =>
            entry.isVisible && entry.href.trim() && entry.href !== item.href
        )
        .sort((a, b) => a.order - b.order);
    }
    const base = item.href.split(/[?#]/)[0]?.replace(/\/$/, "");
    const entries =
      base === "/services"
        ? liveSettings.footerLinks.services
        : base === "/about"
        ? liveSettings.footerLinks.company
        : [];
    return [...entries]
      .filter(
        (entry) =>
          entry.isVisible && entry.href.trim() && entry.href !== item.href
      )
      .sort((a, b) => a.order - b.order);
  };

  const quickJumpEntries = useMemo<QuickJumpEntry[]>(() => {
    const customSubEntries = baseLinks.flatMap((nav) =>
      Array.isArray(nav.children)
        ? nav.children
            .filter((c) => c.isVisible && c.href.trim())
            .map((c) => ({
              id: `${nav.id}-${c.id}`,
              label: c.label,
              href: c.href,
              group: nav.label,
            }))
        : []
    );
    return [
      {
        id: "home",
        label: navbarStyle.homeLinkLabel?.trim() || "Home",
        href: "/",
        group: "Navigation",
      },
      ...baseLinks.map((i) => ({
        id: i.id,
        label: i.label,
        href: i.href,
        group: "Navigation",
      })),
      ...customSubEntries,
      ...liveSettings.footerLinks.services
        .filter((i) => i.isVisible)
        .map((i) => ({
          id: i.id,
          label: i.label,
          href: i.href,
          group: "Services",
        })),
      ...liveSettings.footerLinks.company
        .filter((i) => i.isVisible)
        .map((i) => ({
          id: i.id,
          label: i.label,
          href: i.href,
          group: "Company",
        })),
    ];
  }, [
    baseLinks,
    liveSettings.footerLinks.company,
    liveSettings.footerLinks.services,
    navbarStyle.homeLinkLabel,
  ]);

  const renderDesktopNavItem = (item: NavItem) => {
    const children = getChildren(item);
    const expanded = openMenu === item.id;
    const directActive = isLinkActive(item.href);
    const groupActive =
      directActive || children.some((child) => isLinkActive(child.href));
    const showCorner = children.length > 0 || item.id === "nav-home-pill";
    return (
      <div
        key={item.id}
        className="of-nav-group relative"
        onMouseEnter={() => children.length && setOpenMenu(item.id)}
        onMouseLeave={() => setOpenMenu(null)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setOpenMenu(null);
          }
        }}
      >
        <div
          data-active={groupActive ? "true" : undefined}
          className="of-nav-item flex items-center"
        >
          <Link
            href={item.href}
            aria-current={directActive ? "page" : undefined}
            className="of-nav-label"
          >
            <span>{item.label}</span>
            {centeredMode && showCorner && children.length === 0 && (
              <CornerMark />
            )}
          </Link>
          {children.length > 0 && (
            <button
              type="button"
              className="of-nav-chevron"
              aria-label={`${item.label} submenu`}
              aria-expanded={expanded}
              aria-controls={`dropdown-${item.id}`}
              onClick={() => setOpenMenu(expanded ? null : item.id)}
            >
              {centeredMode ? (
                <CornerMark />
              ) : (
                <ChevronDown
                  className={`h-3 w-3 transition-transform ${
                    expanded ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              )}
            </button>
          )}
        </div>
        {children.length > 0 && expanded && (
          <div className="of-dropdown-wrap" id={`dropdown-${item.id}`}>
            <div className="of-dropdown">
              {children.map((child) => (
                <Link
                  key={child.id}
                  href={child.href}
                  className="of-dropdown-link"
                  onClick={() => setOpenMenu(null)}
                >
                  {child.label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const query = menuSearch.trim().toLocaleLowerCase();
  const mobileSourceLinks = homeNavItem
    ? [homeNavItem, ...baseLinks]
    : baseLinks;
  const mobileLinks = mobileSourceLinks.filter(
    (item) =>
      !query ||
      item.label.toLocaleLowerCase().includes(query) ||
      getChildren(item).some((child) =>
        child.label.toLocaleLowerCase().includes(query)
      )
  );
  const closeDrawer = () => {
    setMobileOpen(false);
    setContactOpen(false);
    setOpenMenu(null);
    setMenuSearch("");
  };
  const portalStyle = {
    ...navbarCssVariables,
    width: "100%",
    maxWidth: "none",
  } as React.CSSProperties;

  const contactDrawerHeading =
    navbarStyle.contactDrawerHeading?.trim() || "Contact";
  const contactDrawerSummary =
    navbarStyle.contactDrawerSummary?.trim() || liveSettings.positioning;

  return (
    <>
      <header
        ref={headerRef}
        data-ve-global-element="header"
        data-scrolled={scrolled ? "true" : "false"}
        style={navbarCssVariables}
        className={`of-floating-header ${
          referenceHeader ? "mt-reference-header" : ""
        } ${centeredMode ? "mt-centered-bar" : ""} ${
          pathname === "/" ? "of-floating-header-home" : ""
        } sticky z-40 mx-auto`}
      >
        <div className="of-floating-bar">
          <div className="mt-header-left flex items-center gap-3">
            <button
              type="button"
              className="of-nav-control mt-contact-open"
              aria-label="Open contact panel"
              aria-expanded={contactOpen}
              aria-controls="desktop-contact-drawer"
              onClick={() => {
                setMobileOpen(false);
                setOpenMenu(null);
                setContactOpen(true);
              }}
            >
              <Grid2X2 className="h-[19px] w-[19px]" aria-hidden="true" />
            </button>
            {navbarStyle.showSearchButton !== false && (
              <button
                type="button"
                className="of-nav-control mt-search-open"
                aria-label="Quick navigation search"
                onClick={() => {
                  setOpenMenu(null);
                  setSearchOpen(true);
                }}
              >
                <Search className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
            )}
            <div className={centeredMode ? "xl:hidden" : "shrink-0"}>
              <BrandMark
                brand={brand}
                size={navbarStyle.brandMarkSize}
                tone={referenceHeader ? "light" : "auto"}
                variant={
                  centeredMode && navbarStyle.logoMode !== "full"
                    ? "symbol"
                    : "default"
                }
              />
            </div>
          </div>
          <nav
            aria-label="Primary navigation"
            className="mt-center-nav hidden min-w-0 items-center justify-center lg:flex"
          >
            {centeredMode ? (
              <>
                <div className="mt-nav-wing mt-nav-wing-left">
                  {leftLinks.map(renderDesktopNavItem)}
                </div>
                <div className="mt-center-logo shrink-0 px-4 xl:px-5">
                  <BrandMark
                    brand={brand}
                    size={navbarStyle.brandMarkSize}
                    tone="light"
                    variant={
                      navbarStyle.logoMode === "full" ? "default" : "symbol"
                    }
                  />
                </div>
                <div className="mt-nav-wing mt-nav-wing-right">
                  {rightLinks.map(renderDesktopNavItem)}
                </div>
              </>
            ) : (
              baseLinks.map(renderDesktopNavItem)
            )}
          </nav>
          <div className="mt-header-right flex shrink-0 items-center justify-end gap-2">
            <Link href={primaryCtaHref} className="of-nav-cta hidden sm:inline-flex">
              <span>
                {centeredMode &&
                primaryCtaLabel === "Book a free workflow review"
                  ? "Get in touch"
                  : primaryCtaLabel}
              </span>
              {!centeredMode && (
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </Link>
            {!centeredMode && (
              <button
                type="button"
                className="of-nav-control"
                aria-label="Switch color theme"
                onClick={() =>
                  setMode(resolvedMode === "dark" ? "light" : "dark")
                }
              >
                <SunMoon className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className="of-nav-control mt-mobile-open lg:hidden"
              aria-label={
                mobileOpen ? "Close navigation menu" : "Open navigation menu"
              }
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation-drawer"
              onClick={() => {
                setMobileOpen(!mobileOpen);
                setOpenMenu(null);
              }}
            >
              {mobileOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>
      </header>
      <NavbarSearchDialog
        open={searchOpen}
        entries={quickJumpEntries}
        onClose={() => setSearchOpen(false)}
      />
      {(mobileOpen || contactOpen) &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="of-floating-header mt-drawer-root"
            style={portalStyle}
          >
            <button
              type="button"
              className="mt-drawer-backdrop"
              aria-label={
                mobileOpen ? "Close navigation" : "Close contact panel"
              }
              tabIndex={-1}
              onClick={closeDrawer}
            />
            {mobileOpen ? (
              <aside
                ref={drawerRef}
                id="mobile-navigation-drawer"
                role="dialog"
                aria-modal="true"
                aria-labelledby="mobile-drawer-title"
                tabIndex={-1}
                data-lenis-prevent
                className="mt-drawer mt-drawer-mobile"
              >
                <div className="mt-drawer-top">
                  <h2 id="mobile-drawer-title" className="mt-drawer-title">
                    Navigation
                  </h2>
                  <button
                    type="button"
                    data-drawer-close
                    className="mt-drawer-close"
                    aria-label="Close navigation"
                    onClick={closeDrawer}
                  >
                    <X aria-hidden="true" />
                  </button>
                </div>
                <label htmlFor="mt-menu-search" className="mt-drawer-label">
                  Filter navigation
                </label>
                <input
                  id="mt-menu-search"
                  type="search"
                  value={menuSearch}
                  onChange={(event) => {
                    setMenuSearch(event.target.value);
                    setCollapsedSearchMenus([]);
                    setOpenMenu(null);
                  }}
                  placeholder="Find a menu item"
                  className="mt-drawer-search"
                />
                <nav aria-label="Mobile navigation">
                  {mobileLinks.length === 0 && (
                    <p className="mt-drawer-empty">
                      No matching menu items.
                    </p>
                  )}
                  {mobileLinks.map((item) => {
                    const allChildren = getChildren(item);
                    const children =
                      !query || item.label.toLocaleLowerCase().includes(query)
                        ? allChildren
                        : allChildren.filter((child) =>
                            child.label.toLocaleLowerCase().includes(query)
                          );
                    const autoExpand =
                      Boolean(query) &&
                      !item.label.toLocaleLowerCase().includes(query) &&
                      children.length > 0;
                    const expanded = autoExpand
                      ? !collapsedSearchMenus.includes(item.id)
                      : openMenu === item.id;
                    return (
                      <div key={item.id} className="mt-drawer-item">
                        <div className="flex items-center">
                          <Link
                            href={item.href}
                            aria-current={
                              isLinkActive(item.href) ? "page" : undefined
                            }
                            className="of-mobile-link flex-1"
                            onClick={closeDrawer}
                          >
                            {item.label}
                          </Link>
                          {children.length > 0 && (
                            <button
                              type="button"
                              className="mt-submenu-toggle"
                              aria-label={`${item.label} submenu`}
                              aria-expanded={expanded}
                              aria-controls={`mobile-dropdown-${item.id}`}
                              onClick={() =>
                                autoExpand
                                  ? setCollapsedSearchMenus((current) =>
                                      expanded
                                        ? [...current, item.id]
                                        : current.filter((id) => id !== item.id)
                                    )
                                  : setOpenMenu(expanded ? null : item.id)
                              }
                            >
                              <ChevronDown
                                className={`h-4 w-4 transition-transform ${
                                  expanded ? "rotate-180" : ""
                                }`}
                                aria-hidden="true"
                              />
                            </button>
                          )}
                        </div>
                        {children.length > 0 && expanded && (
                          <div
                            id={`mobile-dropdown-${item.id}`}
                            className="mt-drawer-submenu"
                          >
                            {children.map((child) => (
                              <Link
                                key={child.id}
                                href={child.href}
                                className="of-mobile-link block text-sm"
                                onClick={closeDrawer}
                              >
                                {child.label}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </nav>
                <div className="mt-drawer-contact">
                  <p className="mt-drawer-label">{contactDrawerHeading}</p>
                  {hasConfiguredContactEmail(liveSettings.contactEmail) ? (
                    <a href={`mailto:${liveSettings.contactEmail}`}>
                      {liveSettings.contactEmail}
                    </a>
                  ) : (
                    <Link href="/contact" onClick={closeDrawer}>
                      Send an enquiry
                    </Link>
                  )}
                  {liveSettings.supportHours && (
                    <p>{liveSettings.supportHours}</p>
                  )}
                  <Link
                    href={primaryCtaHref}
                    className="mt-drawer-cta"
                    onClick={closeDrawer}
                  >
                    {primaryCtaLabel}
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </aside>
            ) : (
              <aside
                ref={drawerRef}
                id="desktop-contact-drawer"
                role="dialog"
                aria-modal="true"
                aria-labelledby="contact-drawer-title"
                tabIndex={-1}
                data-lenis-prevent
                className="mt-drawer mt-drawer-contact-panel"
              >
                <div className="mt-drawer-top">
                  <h2 id="contact-drawer-title" className="mt-drawer-title">
                    {contactDrawerHeading}
                  </h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-drawer-close
                      className="mt-drawer-close"
                      aria-label="Close contact panel"
                      onClick={closeDrawer}
                    >
                      <X aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <BrandMark
                  brand={brand}
                  tone="inverse"
                  size={navbarStyle.brandMarkSize}
                />
                <p className="mt-contact-positioning">
                  {contactDrawerSummary}
                </p>
                <div className="mt-drawer-contact">
                  {hasConfiguredContactEmail(liveSettings.contactEmail) ? (
                    <a href={`mailto:${liveSettings.contactEmail}`}>
                      {liveSettings.contactEmail}
                    </a>
                  ) : (
                    <Link href="/contact" onClick={closeDrawer}>
                      Send an enquiry
                    </Link>
                  )}
                  {liveSettings.supportHours && (
                    <p>{liveSettings.supportHours}</p>
                  )}
                  <Link
                    href={primaryCtaHref}
                    className="mt-drawer-cta"
                    onClick={closeDrawer}
                  >
                    {primaryCtaLabel}
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </aside>
            )}
          </div>,
          document.body
        )}
    </>
  );
}
