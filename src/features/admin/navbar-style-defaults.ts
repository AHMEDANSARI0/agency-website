import type React from "react";
import type { NavbarStyleSettings } from "@/types/content";

export const DEFAULT_NAVBAR_STYLE_SETTINGS: NavbarStyleSettings = {
  topOffset: 0,
  sideInset: 24,
  maxWidth: 1400,
  barHeight: 56,
  barPaddingX: 18,
  barRadius: 22,
  borderWidth: 1,
  backdropBlur: 20,
  barShadowBlur: 32,
  barShadowOpacity: 14,
  groupGap: 12,
  navGap: 2,
  brandMarkSize: "sm",
  linkFontSize: 13,
  linkFontWeight: "500",
  linkPaddingX: 10,
  linkPaddingY: 9,
  linkRadius: 999,
  buttonFontSize: 12,
  buttonFontWeight: "600",
  buttonPaddingX: 15,
  buttonPaddingY: 9,
  buttonRadius: 999,
  buttonIconGap: 6,
  controlSize: 36,
  dropdownWidth: 230,
  dropdownRadius: 16,
  dropdownPadding: 6,
  mobileDrawerPadding: 12,
  hoverLift: 2,
  transitionDuration: 180,
  shadowOpacity: 18,
  accentStart: "#A855F7",
  accentEnd: "#FB923C",
  darkBackground: "#0C0915",
  darkBackgroundOpacity: 84,
  darkPanel: "#150F22",
  darkText: "#F4F1FA",
  darkMutedText: "#DDD6E8",
  darkBorder: "#EBE2FA",
  darkBorderOpacity: 18,
  darkHoverBackground: "#1B1329",
  darkHoverText: "#F4F1FA",
  darkButtonBackground: "#0C0915",
  darkButtonBackgroundOpacity: 0,
  darkButtonText: "#F4F1FA",
  darkButtonBorder: "#EBE2FA",
  darkButtonBorderOpacity: 18,
  darkButtonHoverBackground: "#1B1329",
  darkButtonHoverText: "#F4F1FA",
  lightBackground: "#FFFFFF",
  lightBackgroundOpacity: 88,
  lightPanel: "#FFFFFF",
  lightText: "#21152D",
  lightMutedText: "#40334D",
  lightBorder: "#352843",
  lightBorderOpacity: 20,
  lightHoverBackground: "#F8F3FB",
  lightHoverText: "#21152D",
  lightButtonBackground: "#FFFFFF",
  lightButtonBackgroundOpacity: 0,
  lightButtonText: "#21152D",
  lightButtonBorder: "#352843",
  lightButtonBorderOpacity: 20,
  lightButtonHoverBackground: "#F8F3FB",
  lightButtonHoverText: "#21152D",
  headerLayout: "centered_pill",
  logoMode: "full",
  showHomePill: true,
  homeLinkLabel: "Home",
  showSearchButton: true,
  showContactPanelButton: false,
};

export function resolveNavbarStyleSettings(
  settings?: Partial<NavbarStyleSettings> | null
): NavbarStyleSettings {
  const rawLayout = (settings as { headerLayout?: string } | null | undefined)?.headerLayout;
  const normalizedLayout: NavbarStyleSettings["headerLayout"] =
    rawLayout === "classic" ? "classic" : "centered_pill";
  return {
    ...DEFAULT_NAVBAR_STYLE_SETTINGS,
    ...settings,
    headerLayout: rawLayout ? normalizedLayout : DEFAULT_NAVBAR_STYLE_SETTINGS.headerLayout,
  };
}

/**
 * Rendered height of the navbar bar in px. Shared by the server-rendered site
 * shell (so the home hero gets its final padding in the first paint — no CLS)
 * and the client Navbar (live visual-editor updates).
 */
export function resolveNavbarBarHeightPx(
  navbarStyle: NavbarStyleSettings,
  centeredMode: boolean
): number {
  return centeredMode ? Math.max(navbarStyle.barHeight, 84) : navbarStyle.barHeight;
}

export function buildNavbarCssVariables(
  navbarStyle: NavbarStyleSettings,
  centeredMode: boolean
): React.CSSProperties {
  return {
    top: centeredMode ? "12px" : "0px",
    width: centeredMode
      ? "calc(100% - 28px)"
      : `calc(100% - ${navbarStyle.sideInset * 2}px)`,
    maxWidth: centeredMode ? "1840px" : `${navbarStyle.maxWidth}px`,
    "--nav-bar-height": `${resolveNavbarBarHeightPx(navbarStyle, centeredMode)}px`,
    "--nav-bar-padding-x": `${centeredMode ? Math.max(navbarStyle.barPaddingX, 28) : navbarStyle.barPaddingX}px`,
    "--nav-bar-radius": `${centeredMode ? 24 : navbarStyle.barRadius}px`,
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
}
