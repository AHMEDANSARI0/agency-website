export type ThemeMode = "light" | "dark" | "system";
export type ResolvedThemeMode = "light" | "dark";

export interface SemanticColorTokens {
  primary: string;
  primaryHover: string;
  primaryActive: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  accent: string;
  accentSubtle: string;
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  heading: string;
  body: string;
  muted: string;
  border: string;
  borderStrong: string;
  link: string;
  linkHover: string;
  linkActive: string;
  success: string;
  warning: string;
  error: string;
}

export interface ComponentStateTokens {
  primaryButtonBg?: string;
  /* Phase 25 — Shopify-style global button settings (Admin → Theme → Buttons).
     Every public button is Primary (filled) or Secondary (outline). */
  primaryButtonText?: string;
  primaryButtonHoverBg?: string;
  primaryButtonHoverText?: string;
  secondaryButtonBg?: string;
  secondaryButtonText?: string;
  secondaryButtonBorder?: string;
  secondaryButtonHoverBg?: string;
  secondaryButtonHoverText?: string;
  secondaryButtonHoverBorder?: string;
  /** Phase 28: when not false, button fills are nudged darker/lighter (same hue) so
      their text keeps WCAG AA contrast (4.5:1). Admin → Theme → Buttons. */
  buttonContrastGuard?: boolean;
  /** Phase 38.2: when not false, every text button gets the hero "Discover" arrow
      hover (› slides out, label nudges left, › fades in at the end).
      Admin → Theme → Buttons. */
  buttonArrowHover?: boolean;
  navbarBg: string;
  navbarBorder: string;
  navbarText?: string;
  footerBg: string;
  footerText: string;
  cardBg: string;
  cardBorder: string;
  borderSecondary?: string;
  tertiaryBg?: string;
  glassBg?: string;
  glassBorder?: string;
  electricAccent?: string;
  cyanAccent?: string;
  cyanSubtle?: string;
  glowOpacity?: number;
  inputBg: string;
  inputBorder: string;
  inputFocusRing: string;
  dropdownBg: string;
  modalBg: string;
  modalOverlay: string;
  badgeBg: string;
  badgeText: string;
  buttonDisabledBg: string;
  buttonDisabledText: string;
  gradientFrom: string;
  gradientVia: string;
  gradientTo: string;
  gradientAngleDeg: number;
  gradientIntensity: number; // 0 to 100
  shadowCard: string;
  shadowElevated: string;
}

export interface ThemeTokenSet {
  colors: SemanticColorTokens;
  components: ComponentStateTokens;
}

export interface ComponentTokenOverrides {
  navbarBg?: string;
  footerBg?: string;
  cardBg?: string;
  badgeBg?: string;
  primaryButtonBg?: string;
}

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  isBuiltIn: boolean;
  light: ThemeTokenSet;
  dark: ThemeTokenSet;
  overrides?: {
    light?: ComponentTokenOverrides;
    dark?: ComponentTokenOverrides;
  };
  designSystem?: ThemeDesignTokens;
  defaultMode?: ThemeMode;
  version?: string;
  isArchivedOriginal?: boolean;
  isLocked?: boolean;
  sourcePresetId?: string;
  archivedAt?: string;
}

export type TypographyScalePreset = "architectural" | "editorial" | "technical";
export type PageTitleSizePreset = "compact" | "referenceMobile" | "medium" | "referenceTablet" | "referenceDesktop";
export type BodyFontSizePreset = "sm" | "md" | "lg" | "xl";
export type BodyFontChoice = "sans" | "system" | "manrope";
export type HeadingFontChoice = "preset" | "display" | "sans" | "system" | "sora";
export type HeadingWeightPreset = "400" | "500" | "600";
export type BodyLineHeightPreset = "compact" | "relaxed" | "editorial";
export type LetterSpacingPreset = "tight" | "normal" | "editorial";
export type ButtonShapeStyle = "pill" | "rounded" | "sharp";
export type RadiusDensityPreset = "compact" | "balanced" | "generous";
export type SpacingDensityPreset = "compact" | "comfortable" | "spacious";
export type MotionIntensityPreset = "full" | "subtle" | "minimal";
/** Phase 20: how headings animate in on scroll (site-wide, incl. the new home). */
export type HeadingAnimationStyle = "wave" | "rise" | "fade" | "none";
export type HeadingAnimationSpeed = "slow" | "normal" | "fast";

export interface ThemeDesignTokens {
  typography: TypographyScalePreset;
  buttonStyle: ButtonShapeStyle;
  borderRadius: RadiusDensityPreset;
  spacing: SpacingDensityPreset;
  animationIntensity: MotionIntensityPreset;
  bodyFont?: BodyFontChoice;
  bodySizeMobile?: BodyFontSizePreset;
  bodySizeTablet?: BodyFontSizePreset;
  bodySizeDesktop?: BodyFontSizePreset;
  pageTitleSizeMobile?: PageTitleSizePreset;
  pageTitleSizeTablet?: PageTitleSizePreset;
  pageTitleSizeDesktop?: PageTitleSizePreset;
  heroTitleSizeMobile?: PageTitleSizePreset;
  heroTitleSizeTablet?: PageTitleSizePreset;
  heroTitleSizeDesktop?: PageTitleSizePreset;
  headingFont?: HeadingFontChoice;
  headingWeight?: HeadingWeightPreset;
  bodyLineHeight?: BodyLineHeightPreset;
  letterSpacing?: LetterSpacingPreset;
  headingAnimation?: HeadingAnimationStyle;
  headingAnimationSpeed?: HeadingAnimationSpeed;
}

export interface ThemeBundleState {
  light: ThemeTokenSet;
  dark: ThemeTokenSet;
  overrides?: {
    light?: ComponentTokenOverrides;
    dark?: ComponentTokenOverrides;
  };
  designSystem?: ThemeDesignTokens;
  defaultMode?: ThemeMode;
}

export interface ArchivedThemeSnapshot {
  id: string;
  name: string;
  description: string;
  version: string;
  sourcePresetId: string;
  defaultMode: ThemeMode;
  designSystem: ThemeDesignTokens;
  light: ThemeTokenSet;
  dark: ThemeTokenSet;
  overrides: {
    light?: ComponentTokenOverrides;
    dark?: ComponentTokenOverrides;
  };
  archivedAt: string;
}

export interface ThemeVersionEntry {
  versionId: string;
  presetId: string;
  label: string;
  savedAt: string;
  savedBy?: string;
  defaultMode: ThemeMode;
  designSystem?: ThemeDesignTokens;
  snapshot: ThemeBundleState;
}

/** Frozen public rendering metadata; absent on legacy records until the first theme save. */
export interface PublishedThemeRender {
  defaultMode: ThemeMode;
  designSystem?: ThemeDesignTokens;
  activePreset?: ThemePreset;
}

export interface ThemeConfiguration {
  publishedRender?: PublishedThemeRender;
  activePresetId: string;
  defaultMode: ThemeMode;
  designSystem?: ThemeDesignTokens;
  published: ThemeBundleState;
  draft: ThemeBundleState;
  previousPublished?: ThemeBundleState | null;
  savedPresetStates?: Record<string, ThemeBundleState>;
  archivedOriginalTheme?: ArchivedThemeSnapshot;
  versionHistory?: ThemeVersionEntry[];
  customPresets: ThemePreset[];
  updatedAt: string;
  updatedBy?: string;
  /** Phase 25: themes saved before generation 25 are retired once (light default). */
  themeGeneration?: number;
}

export interface ContrastWarning {
  mode: ResolvedThemeMode;
  pairLabel: string;
  foreground: string;
  background: string;
  ratio: number;
  minimumRequired: number;
}
