import { z } from "@/lib/validation/zod";
import type { ComponentTokenOverrides } from "@/types/theme";
import { isValidCssColor } from "@/features/themes/color-utils";

export const MAX_THEME_PAYLOAD_BYTES = 64 * 1024;

export function sanitizeOverrides(
  raw?: ComponentTokenOverrides
): ComponentTokenOverrides {
  if (!raw || typeof raw !== "object") return {};
  const keys: Array<keyof ComponentTokenOverrides> = [
    "primaryButtonBg",
    "navbarBg",
    "footerBg",
    "cardBg",
    "badgeBg",
  ];
  const clean: ComponentTokenOverrides = {};
  for (const k of keys) {
    const val = raw[k];
    if (isValidCssColor(val)) {
      clean[k] = val.trim();
    }
  }
  return clean;
}

export const designSystemSchema = z
  .object({
    typography: z.enum(["architectural", "editorial", "technical"]).optional(),
    buttonStyle: z.enum(["pill", "rounded", "sharp"]).optional(),
    borderRadius: z.enum(["compact", "balanced", "generous"]).optional(),
    spacing: z.enum(["compact", "comfortable", "spacious"]).optional(),
    animationIntensity: z.enum(["full", "subtle", "minimal"]).optional(),
    headingAnimation: z.enum(["wave", "rise", "fade", "none"]).optional(),
    headingAnimationSpeed: z.enum(["slow", "normal", "fast"]).optional(),
    bodyFont: z.enum(["sans", "system", "manrope"]).optional(),
    bodySizeMobile: z.enum(["sm", "md", "lg", "xl"]).optional(),
    bodySizeTablet: z.enum(["sm", "md", "lg", "xl"]).optional(),
    bodySizeDesktop: z.enum(["sm", "md", "lg", "xl"]).optional(),
    pageTitleSizeMobile: z
      .enum([
        "compact",
        "referenceMobile",
        "medium",
        "referenceTablet",
        "referenceDesktop",
      ])
      .optional(),
    pageTitleSizeTablet: z
      .enum([
        "compact",
        "referenceMobile",
        "medium",
        "referenceTablet",
        "referenceDesktop",
      ])
      .optional(),
    pageTitleSizeDesktop: z
      .enum([
        "compact",
        "referenceMobile",
        "medium",
        "referenceTablet",
        "referenceDesktop",
      ])
      .optional(),
    heroTitleSizeMobile: z
      .enum([
        "compact",
        "referenceMobile",
        "medium",
        "referenceTablet",
        "referenceDesktop",
      ])
      .optional(),
    heroTitleSizeTablet: z
      .enum([
        "compact",
        "referenceMobile",
        "medium",
        "referenceTablet",
        "referenceDesktop",
      ])
      .optional(),
    heroTitleSizeDesktop: z
      .enum([
        "compact",
        "referenceMobile",
        "medium",
        "referenceTablet",
        "referenceDesktop",
      ])
      .optional(),
    headingFont: z
      .enum(["preset", "display", "sans", "system", "sora"])
      .optional(),
    headingWeight: z.enum(["400", "500", "600"]).optional(),
    bodyLineHeight: z.enum(["compact", "relaxed", "editorial"]).optional(),
    letterSpacing: z.enum(["tight", "normal", "editorial"]).optional(),
  })
  .strict();

export const putThemeSchema = z.object({
  defaultMode: z.enum(["light", "dark", "system"]),
  activePresetId: z.string().min(1).max(80),
  designSystem: designSystemSchema.optional(),
  light: z.record(z.string(), z.unknown()),
  dark: z.record(z.string(), z.unknown()),
  overrides: z
    .object({
      light: z.record(z.string(), z.string()).optional(),
      dark: z.record(z.string(), z.string()).optional(),
    })
    .optional(),
  publish: z.boolean().optional(),
});

export const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("rollback") }),
  z.object({
    action: z.literal("restore_archived_theme"),
    publish: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("apply_preset"),
    presetId: z.string().min(1).max(80),
    publish: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("reset_preset_defaults"),
    presetId: z.string().min(1).max(80).optional(),
    publish: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("save_custom_preset"),
    name: z.string().trim().min(2).max(60),
    description: z.string().trim().max(180).optional(),
  }),
  z.object({
    action: z.literal("duplicate_preset"),
    presetId: z.string().min(1).max(80),
    name: z.string().trim().min(2).max(60).optional(),
    activate: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("rename_preset"),
    presetId: z.string().min(1).max(80),
    name: z.string().trim().min(2).max(60),
    description: z.string().trim().max(180).optional(),
  }),
  z.object({
    action: z.literal("delete_custom_preset"),
    presetId: z.string().min(1).max(80),
  }),
  z.object({
    action: z.literal("restore_version"),
    versionId: z.string().min(1).max(80),
    publish: z.boolean().optional(),
  }),
]);

export type PutThemePayload = z.infer<typeof putThemeSchema>;
export type ThemeActionPayload = z.infer<typeof actionSchema>;
