import { randomBytes } from "node:crypto";
import type { SafeUser } from "@/types/auth";
import type {
  PublishedThemeRender,
  ThemeConfiguration,
  ThemeMode,
  ThemePreset,
} from "@/types/theme";
import {
  evaluateThemeContrast,
  sanitizeDesignSystemTokens,
  sanitizeTokenSet,
} from "@/features/themes/color-utils";
import {
  BUILT_IN_THEME_PRESETS,
  MONTOLAB_CLASSIC_LIGHT_DARK,
  MONTOLAB_CLASSIC_LIGHT_LIGHT,
  MONTOLAB_INSPIRED_PRESET_ID,
  ORIGINAL_AGENCY_ARCHIVED_PRESET_ID,
  createArchivedOriginalThemeSnapshot,
} from "@/features/themes/presets";
import {
  sanitizeOverrides,
  type PutThemePayload,
  type ThemeActionPayload,
} from "@/features/themes/admin-theme-schemas";
import { revalidateAllPublicContent } from "@/lib/cache/public-cache";
import { db } from "@/lib/database";
import { sanitizePlainText } from "@/lib/validation/common";

export interface ThemeServiceResult {
  status: number;
  body: Record<string, unknown>;
}

function capturePublicRender(config: ThemeConfiguration): PublishedThemeRender {
  const activePreset = [
    ...BUILT_IN_THEME_PRESETS,
    ...config.customPresets,
  ].find((preset) => preset.id === config.activePresetId);
  return {
    defaultMode: config.defaultMode,
    designSystem: sanitizeDesignSystemTokens(
      config.designSystem ?? activePreset?.designSystem
    ),
    activePreset: activePreset ? structuredClone(activePreset) : undefined,
  };
}

/** Persist draft metadata separately from frozen public rendering metadata. */
function themeSaver(current: ThemeConfiguration) {
  const frozen = current.publishedRender ?? capturePublicRender(current);
  return (next: ThemeConfiguration) => {
    const publishing = next.published !== current.published;
    let publishedRender = frozen;
    if (publishing) {
      const candidate = capturePublicRender(next);
      publishedRender = {
        ...candidate,
        designSystem: next.published.designSystem
          ? sanitizeDesignSystemTokens(next.published.designSystem)
          : frozen.designSystem,
        defaultMode: next.published.defaultMode ?? frozen.defaultMode,
      };
    }
    const previousPublished =
      publishing &&
      next.previousPublished &&
      next.previousPublished !== current.previousPublished
        ? {
            ...next.previousPublished,
            designSystem: frozen.designSystem,
            defaultMode: frozen.defaultMode,
          }
        : next.previousPublished;
    return db.saveThemeConfig({ ...next, previousPublished, publishedRender });
  };
}

export async function getAdminThemePayload() {
  const themeConfig = await db.getThemeConfig();
  const warnings = [
    ...evaluateThemeContrast("light", themeConfig.draft.light),
    ...evaluateThemeContrast("dark", themeConfig.draft.dark),
  ];
  return {
    themeConfig,
    builtInPresets: BUILT_IN_THEME_PRESETS,
    warnings,
  };
}

export async function applyAdminThemeUpdate(
  payload: PutThemePayload,
  actor: SafeUser,
  ipAddress: string
): Promise<ThemeServiceResult> {
  const current = await db.getThemeConfig();
  const saveWithFrozenPublic = themeSaver(current);
  const cleanActivePresetId = sanitizePlainText(payload.activePresetId, 80);
  const allPresets: ThemePreset[] = [
    ...BUILT_IN_THEME_PRESETS,
    ...current.customPresets,
  ];
  const matchedPreset = allPresets.find((p) => p.id === cleanActivePresetId);

  const safeLight = sanitizeTokenSet(
    payload.light as Partial<typeof MONTOLAB_CLASSIC_LIGHT_LIGHT>,
    matchedPreset?.light ?? MONTOLAB_CLASSIC_LIGHT_LIGHT
  );
  const safeDark = sanitizeTokenSet(
    payload.dark as Partial<typeof MONTOLAB_CLASSIC_LIGHT_DARK>,
    matchedPreset?.dark ?? MONTOLAB_CLASSIC_LIGHT_DARK
  );
  const safeOverrides = {
    light: sanitizeOverrides(payload.overrides?.light),
    dark: sanitizeOverrides(payload.overrides?.dark),
  };

  const nextDraft = {
    light: safeLight,
    dark: safeDark,
    overrides: safeOverrides,
  };

  const shouldPublish = Boolean(payload.publish);
  const nextDesignSystem = sanitizeDesignSystemTokens(
    payload.designSystem ?? current.designSystem
  );
  const nextDefaultMode = payload.defaultMode as ThemeMode;
  const archivedOriginal = createArchivedOriginalThemeSnapshot(current);

  const isEditingLockedArchive =
    cleanActivePresetId === ORIGINAL_AGENCY_ARCHIVED_PRESET_ID ||
    Boolean(matchedPreset?.isLocked);

  let effectivePresetId = cleanActivePresetId;
  let nextCustomPresets = [...current.customPresets];

  if (isEditingLockedArchive) {
    const forkId = "custom_archived_working_copy";
    effectivePresetId = forkId;
    const forkPreset: ThemePreset = {
      id: forkId,
      name: "Original Agency Theme (Working Copy)",
      description:
        "Customized working copy forked automatically so 'Original Agency Theme — Archived' stays untouched.",
      isBuiltIn: false,
      defaultMode: nextDefaultMode,
      designSystem: structuredClone(nextDesignSystem),
      light: structuredClone(safeLight),
      dark: structuredClone(safeDark),
      overrides: structuredClone(safeOverrides),
    };
    const existingIdx = nextCustomPresets.findIndex((p) => p.id === forkId);
    if (existingIdx >= 0) {
      nextCustomPresets[existingIdx] = forkPreset;
    } else {
      nextCustomPresets = [...nextCustomPresets, forkPreset];
    }
  } else {
    const customIdx = nextCustomPresets.findIndex(
      (p) => p.id === effectivePresetId && !p.isBuiltIn && !p.isLocked
    );
    if (customIdx >= 0) {
      nextCustomPresets[customIdx] = {
        ...nextCustomPresets[customIdx],
        defaultMode: nextDefaultMode,
        designSystem: structuredClone(nextDesignSystem),
        light: structuredClone(safeLight),
        dark: structuredClone(safeDark),
        overrides: structuredClone(safeOverrides),
      };
    }
  }

  const nextBundleWithMeta = {
    ...nextDraft,
    designSystem: structuredClone(nextDesignSystem),
    defaultMode: nextDefaultMode,
  };

  const nextSavedPresetStates = {
    ...(current.savedPresetStates ?? {}),
    [effectivePresetId]: structuredClone(nextBundleWithMeta),
  };
  delete nextSavedPresetStates[ORIGINAL_AGENCY_ARCHIVED_PRESET_ID];

  const activeLabel =
    nextCustomPresets.find((p) => p.id === effectivePresetId)?.name ||
    BUILT_IN_THEME_PRESETS.find((p) => p.id === effectivePresetId)?.name ||
    effectivePresetId;

  const nextVersionHistory = shouldPublish
    ? [
        {
          versionId: `ver_${randomBytes(4).toString("hex")}`,
          presetId: effectivePresetId,
          label: `Published ${activeLabel}`,
          savedAt: new Date().toISOString(),
          savedBy: actor.email,
          defaultMode: nextDefaultMode,
          designSystem: structuredClone(nextDesignSystem),
          snapshot: structuredClone(nextBundleWithMeta),
        },
        ...(current.versionHistory ?? []),
      ].slice(0, 15)
    : current.versionHistory;

  const nextConfig = await saveWithFrozenPublic({
    ...current,
    defaultMode: nextDefaultMode,
    activePresetId: effectivePresetId,
    designSystem: nextDesignSystem,
    draft: nextBundleWithMeta,
    savedPresetStates: nextSavedPresetStates,
    archivedOriginalTheme: archivedOriginal,
    versionHistory: nextVersionHistory,
    customPresets: nextCustomPresets,
    previousPublished: shouldPublish
      ? structuredClone(current.published)
      : current.previousPublished,
    published: shouldPublish
      ? structuredClone(nextBundleWithMeta)
      : current.published,
    updatedBy: actor.email,
  });

  revalidateAllPublicContent();

  await db.recordAuditLog({
    actorId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: shouldPublish ? "theme.published" : "theme.draft_saved",
    entityType: "theme",
    summary: shouldPublish
      ? `Published Light & Dark theme tokens (default mode: ${nextConfig.defaultMode}).`
      : "Saved theme draft tokens.",
    ipAddress,
  });

  const warnings = [
    ...evaluateThemeContrast("light", nextConfig.draft.light),
    ...evaluateThemeContrast("dark", nextConfig.draft.dark),
  ];

  return {
    status: 200,
    body: { ok: true, themeConfig: nextConfig, warnings },
  };
}

export async function executeAdminThemeAction(
  data: ThemeActionPayload,
  actor: SafeUser,
  ipAddress: string
): Promise<ThemeServiceResult> {
  const current = await db.getThemeConfig();
  const saveWithFrozenPublic = themeSaver(current);

  if (data.action === "rollback") {
    if (!current.previousPublished) {
      return {
        status: 400,
        body: {
          error:
            "No previous published theme snapshot is available to roll back.",
        },
      };
    }
    const restored = await saveWithFrozenPublic({
      ...current,
      published: structuredClone(current.previousPublished),
      draft: structuredClone(current.previousPublished),
      defaultMode:
        current.previousPublished.defaultMode ??
        current.publishedRender?.defaultMode ??
        current.defaultMode,
      designSystem:
        current.previousPublished.designSystem ??
        current.publishedRender?.designSystem ??
        current.designSystem,
      previousPublished: null,
      updatedBy: actor.email,
    });

    revalidateAllPublicContent();

    await db.recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "theme.rollback",
      entityType: "theme",
      summary: "Rolled back published theme configuration to previous snapshot.",
      ipAddress,
    });

    return { status: 200, body: { ok: true, themeConfig: restored } };
  }

  if (data.action === "restore_archived_theme") {
    const archived = createArchivedOriginalThemeSnapshot(current);
    const nextSavedPresetStates = { ...(current.savedPresetStates ?? {}) };
    if (
      current.activePresetId &&
      current.activePresetId !== ORIGINAL_AGENCY_ARCHIVED_PRESET_ID
    ) {
      nextSavedPresetStates[current.activePresetId] = structuredClone({
        ...current.draft,
        designSystem: current.designSystem
          ? structuredClone(current.designSystem)
          : undefined,
        defaultMode: current.defaultMode,
      });
    }
    delete nextSavedPresetStates[ORIGINAL_AGENCY_ARCHIVED_PRESET_ID];

    const restoredBundle = {
      light: structuredClone(archived.light),
      dark: structuredClone(archived.dark),
      overrides: structuredClone(archived.overrides ?? {}),
      designSystem: structuredClone(archived.designSystem),
      defaultMode: archived.defaultMode,
    };

    const publishNow = Boolean(data.publish);
    const updated = await saveWithFrozenPublic({
      ...current,
      activePresetId: ORIGINAL_AGENCY_ARCHIVED_PRESET_ID,
      defaultMode: archived.defaultMode,
      designSystem: structuredClone(archived.designSystem),
      draft: restoredBundle,
      savedPresetStates: nextSavedPresetStates,
      archivedOriginalTheme: archived,
      previousPublished: publishNow
        ? structuredClone(current.published)
        : current.previousPublished,
      published: publishNow ? structuredClone(restoredBundle) : current.published,
      updatedBy: actor.email,
    });

    revalidateAllPublicContent();

    await db.recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: publishNow
        ? "theme.archived_original_published"
        : "theme.archived_original_loaded",
      entityType: "theme",
      entityId: ORIGINAL_AGENCY_ARCHIVED_PRESET_ID,
      summary: `${publishNow ? "Restored & published" : "Loaded"} "${archived.name}" (${archived.version}).`,
      ipAddress,
    });

    return { status: 200, body: { ok: true, themeConfig: updated } };
  }

  if (data.action === "apply_preset") {
    const allPresets: ThemePreset[] = [
      ...BUILT_IN_THEME_PRESETS,
      ...current.customPresets,
    ];
    const preset = allPresets.find((p) => p.id === data.presetId);
    if (!preset) {
      return { status: 404, body: { error: "Theme preset not found." } };
    }

    const archived = createArchivedOriginalThemeSnapshot(current);
    const nextSavedPresetStates = { ...(current.savedPresetStates ?? {}) };
    if (
      current.activePresetId &&
      current.activePresetId !== ORIGINAL_AGENCY_ARCHIVED_PRESET_ID
    ) {
      nextSavedPresetStates[current.activePresetId] = structuredClone({
        ...current.draft,
        designSystem: current.designSystem
          ? structuredClone(current.designSystem)
          : undefined,
        defaultMode: current.defaultMode,
      });
    }
    delete nextSavedPresetStates[ORIGINAL_AGENCY_ARCHIVED_PRESET_ID];

    const isArchivedPreset =
      preset.id === ORIGINAL_AGENCY_ARCHIVED_PRESET_ID ||
      Boolean(preset.isArchivedOriginal);
    const rememberedBundle = !isArchivedPreset
      ? nextSavedPresetStates[preset.id]
      : undefined;

    const resolvedDesignSystem = sanitizeDesignSystemTokens(
      isArchivedPreset
        ? archived.designSystem
        : rememberedBundle?.designSystem ??
            preset.designSystem ??
            current.designSystem
    );
    const resolvedDefaultMode: ThemeMode = isArchivedPreset
      ? archived.defaultMode
      : rememberedBundle?.defaultMode ??
        preset.defaultMode ??
        current.defaultMode;

    const nextBundle = isArchivedPreset
      ? {
          light: structuredClone(archived.light),
          dark: structuredClone(archived.dark),
          overrides: structuredClone(archived.overrides ?? {}),
          designSystem: structuredClone(resolvedDesignSystem),
          defaultMode: resolvedDefaultMode,
        }
      : rememberedBundle
        ? structuredClone(rememberedBundle)
        : {
            light: structuredClone(preset.light),
            dark: structuredClone(preset.dark),
            overrides: structuredClone(preset.overrides ?? {}),
            designSystem: structuredClone(resolvedDesignSystem),
            defaultMode: resolvedDefaultMode,
          };

    const publishNow = Boolean(data.publish);
    const updated = await saveWithFrozenPublic({
      ...current,
      activePresetId: preset.id,
      defaultMode: resolvedDefaultMode,
      designSystem: resolvedDesignSystem,
      draft: nextBundle,
      savedPresetStates: nextSavedPresetStates,
      archivedOriginalTheme: archived,
      previousPublished: publishNow
        ? structuredClone(current.published)
        : current.previousPublished,
      published: publishNow ? structuredClone(nextBundle) : current.published,
      updatedBy: actor.email,
    });

    revalidateAllPublicContent();

    await db.recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: publishNow ? "theme.preset_published" : "theme.preset_loaded",
      entityType: "theme",
      entityId: preset.id,
      summary: `${publishNow ? "Published" : "Loaded"} theme preset "${preset.name}".`,
      ipAddress,
    });

    return { status: 200, body: { ok: true, themeConfig: updated } };
  }

  if (data.action === "reset_preset_defaults") {
    const targetPresetId = data.presetId || current.activePresetId;
    const allPresets: ThemePreset[] = [
      ...BUILT_IN_THEME_PRESETS,
      ...current.customPresets,
    ];
    const preset = allPresets.find((p) => p.id === targetPresetId);
    if (!preset) {
      return { status: 404, body: { error: "Theme preset not found." } };
    }

    const factoryDesignSystem = sanitizeDesignSystemTokens(
      preset.designSystem ?? current.designSystem
    );
    const factoryDefaultMode: ThemeMode =
      preset.defaultMode ?? current.defaultMode;

    const factoryBundle = {
      light: structuredClone(preset.light),
      dark: structuredClone(preset.dark),
      overrides: structuredClone(preset.overrides ?? {}),
      designSystem: structuredClone(factoryDesignSystem),
      defaultMode: factoryDefaultMode,
    };

    const nextSavedPresetStates = { ...(current.savedPresetStates ?? {}) };
    delete nextSavedPresetStates[preset.id];

    const publishNow = Boolean(data.publish);
    const updated = await saveWithFrozenPublic({
      ...current,
      activePresetId: preset.id,
      defaultMode: factoryDefaultMode,
      designSystem: factoryDesignSystem,
      draft: factoryBundle,
      savedPresetStates: nextSavedPresetStates,
      previousPublished: publishNow
        ? structuredClone(current.published)
        : current.previousPublished,
      published: publishNow ? structuredClone(factoryBundle) : current.published,
      updatedBy: actor.email,
    });

    revalidateAllPublicContent();

    await db.recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "theme.preset_defaults_restored",
      entityType: "theme",
      entityId: preset.id,
      summary: `Restored factory default Light & Dark tokens for "${preset.name}".`,
      ipAddress,
    });

    return { status: 200, body: { ok: true, themeConfig: updated } };
  }

  if (data.action === "duplicate_preset") {
    const allPresets: ThemePreset[] = [
      ...BUILT_IN_THEME_PRESETS,
      ...current.customPresets,
    ];
    const source = allPresets.find((p) => p.id === data.presetId);
    if (!source) {
      return { status: 404, body: { error: "Source preset not found." } };
    }

    const duplicatedName = data.name
      ? sanitizePlainText(data.name, 60)
      : sanitizePlainText(`${source.name} (Copy)`, 60);

    const isSourceArchived =
      source.id === ORIGINAL_AGENCY_ARCHIVED_PRESET_ID ||
      Boolean(source.isArchivedOriginal);
    const archived = createArchivedOriginalThemeSnapshot(current);

    const remembered =
      !isSourceArchived && current.savedPresetStates?.[source.id]
        ? current.savedPresetStates[source.id]
        : undefined;

    const clonedDesignSystem = sanitizeDesignSystemTokens(
      isSourceArchived
        ? archived.designSystem
        : remembered?.designSystem ??
            source.designSystem ??
            current.designSystem
    );
    const clonedMode: ThemeMode = isSourceArchived
      ? archived.defaultMode
      : remembered?.defaultMode ?? source.defaultMode ?? current.defaultMode;

    const duplicatedPreset: ThemePreset = {
      id: `custom_${randomBytes(6).toString("hex")}`,
      name: duplicatedName,
      description: `Duplicated from "${source.name}" — unlocked custom variant.`,
      isBuiltIn: false,
      isArchivedOriginal: false,
      isLocked: false,
      sourcePresetId: source.id,
      version: "1.0.0-custom",
      defaultMode: clonedMode,
      designSystem: structuredClone(clonedDesignSystem),
      light: structuredClone(
        isSourceArchived ? archived.light : remembered?.light ?? source.light
      ),
      dark: structuredClone(
        isSourceArchived ? archived.dark : remembered?.dark ?? source.dark
      ),
      overrides: structuredClone(
        isSourceArchived
          ? archived.overrides ?? {}
          : remembered?.overrides ?? source.overrides ?? {}
      ),
    };

    const activateNow = data.activate !== false;
    const nextSavedPresetStates = { ...(current.savedPresetStates ?? {}) };
    if (
      activateNow &&
      current.activePresetId &&
      current.activePresetId !== ORIGINAL_AGENCY_ARCHIVED_PRESET_ID
    ) {
      nextSavedPresetStates[current.activePresetId] = structuredClone({
        ...current.draft,
        designSystem: current.designSystem
          ? structuredClone(current.designSystem)
          : undefined,
        defaultMode: current.defaultMode,
      });
    }
    delete nextSavedPresetStates[ORIGINAL_AGENCY_ARCHIVED_PRESET_ID];

    const nextDraft = activateNow
      ? {
          light: structuredClone(duplicatedPreset.light),
          dark: structuredClone(duplicatedPreset.dark),
          overrides: structuredClone(duplicatedPreset.overrides ?? {}),
          designSystem: structuredClone(clonedDesignSystem),
          defaultMode: clonedMode,
        }
      : current.draft;

    const updated = await saveWithFrozenPublic({
      ...current,
      activePresetId: activateNow
        ? duplicatedPreset.id
        : current.activePresetId,
      defaultMode: activateNow ? clonedMode : current.defaultMode,
      designSystem: activateNow ? clonedDesignSystem : current.designSystem,
      draft: nextDraft,
      savedPresetStates: nextSavedPresetStates,
      archivedOriginalTheme: archived,
      customPresets: [...current.customPresets, duplicatedPreset],
      updatedBy: actor.email,
    });

    revalidateAllPublicContent();

    await db.recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "theme.preset_duplicated",
      entityType: "theme",
      entityId: duplicatedPreset.id,
      summary: `Duplicated preset "${source.name}" as "${duplicatedPreset.name}".`,
      ipAddress,
    });

    return {
      status: 200,
      body: { ok: true, themeConfig: updated, preset: duplicatedPreset },
    };
  }

  if (data.action === "rename_preset") {
    const builtInMatch = BUILT_IN_THEME_PRESETS.find(
      (p) => p.id === data.presetId
    );
    if (builtInMatch || data.presetId === ORIGINAL_AGENCY_ARCHIVED_PRESET_ID) {
      return {
        status: 400,
        body: {
          error:
            "Built-in or archived presets cannot be renamed directly. Duplicate the preset first.",
        },
      };
    }

    const customIdx = current.customPresets.findIndex(
      (p) => p.id === data.presetId
    );
    if (customIdx < 0) {
      return { status: 404, body: { error: "Custom preset not found." } };
    }

    const target = current.customPresets[customIdx];
    if (target.isLocked) {
      return {
        status: 400,
        body: { error: "Locked presets cannot be renamed." },
      };
    }

    const cleanName = sanitizePlainText(data.name, 60);
    const cleanDesc =
      typeof data.description === "string"
        ? sanitizePlainText(data.description, 180)
        : target.description;

    const nextCustomPresets = [...current.customPresets];
    nextCustomPresets[customIdx] = {
      ...target,
      name: cleanName,
      description: cleanDesc || target.description,
    };

    const updated = await saveWithFrozenPublic({
      ...current,
      customPresets: nextCustomPresets,
      updatedBy: actor.email,
    });

    revalidateAllPublicContent();

    await db.recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "theme.preset_renamed",
      entityType: "theme",
      entityId: target.id,
      summary: `Renamed custom preset "${target.name}" to "${cleanName}".`,
      ipAddress,
    });

    return {
      status: 200,
      body: {
        ok: true,
        themeConfig: updated,
        preset: nextCustomPresets[customIdx],
      },
    };
  }

  if (data.action === "delete_custom_preset") {
    const builtInMatch = BUILT_IN_THEME_PRESETS.find(
      (p) => p.id === data.presetId
    );
    if (builtInMatch || data.presetId === ORIGINAL_AGENCY_ARCHIVED_PRESET_ID) {
      return {
        status: 400,
        body: { error: "Built-in or archived presets cannot be deleted." },
      };
    }

    const target = current.customPresets.find((p) => p.id === data.presetId);
    if (!target) {
      return { status: 404, body: { error: "Custom preset not found." } };
    }

    const nextCustomPresets = current.customPresets.filter(
      (p) => p.id !== data.presetId
    );
    const nextSavedPresetStates = { ...(current.savedPresetStates ?? {}) };
    delete nextSavedPresetStates[data.presetId];

    let nextActivePresetId = current.activePresetId;
    let nextDraft = current.draft;
    let nextDesignSystem = current.designSystem;
    let nextDefaultMode = current.defaultMode;

    if (current.activePresetId === data.presetId) {
      const fallbackPreset =
        BUILT_IN_THEME_PRESETS.find(
          (p) => p.id === MONTOLAB_INSPIRED_PRESET_ID
        ) ?? BUILT_IN_THEME_PRESETS[0];
      nextActivePresetId = fallbackPreset.id;
      nextDesignSystem = sanitizeDesignSystemTokens(
        fallbackPreset.designSystem
      );
      nextDefaultMode = fallbackPreset.defaultMode ?? "light";
      nextDraft = {
        light: structuredClone(fallbackPreset.light),
        dark: structuredClone(fallbackPreset.dark),
        overrides: structuredClone(fallbackPreset.overrides ?? {}),
        designSystem: structuredClone(nextDesignSystem),
        defaultMode: nextDefaultMode,
      };
    }

    const updated = await saveWithFrozenPublic({
      ...current,
      activePresetId: nextActivePresetId,
      defaultMode: nextDefaultMode,
      designSystem: nextDesignSystem,
      draft: nextDraft,
      savedPresetStates: nextSavedPresetStates,
      customPresets: nextCustomPresets,
      updatedBy: actor.email,
    });

    revalidateAllPublicContent();

    await db.recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "theme.custom_preset_deleted",
      entityType: "theme",
      entityId: target.id,
      summary: `Deleted custom theme preset "${target.name}".`,
      ipAddress,
    });

    return { status: 200, body: { ok: true, themeConfig: updated } };
  }

  if (data.action === "restore_version") {
    const entry = (current.versionHistory ?? []).find(
      (v) => v.versionId === data.versionId
    );
    if (!entry) {
      return {
        status: 404,
        body: { error: "Theme version snapshot not found." },
      };
    }

    const restoredDesignSystem = sanitizeDesignSystemTokens(
      entry.designSystem ?? entry.snapshot.designSystem ?? current.designSystem
    );
    const restoredMode: ThemeMode =
      entry.defaultMode ?? entry.snapshot.defaultMode ?? current.defaultMode;

    const restoredBundle = {
      light: structuredClone(entry.snapshot.light),
      dark: structuredClone(entry.snapshot.dark),
      overrides: structuredClone(entry.snapshot.overrides ?? {}),
      designSystem: structuredClone(restoredDesignSystem),
      defaultMode: restoredMode,
    };

    const publishNow = Boolean(data.publish);
    const updated = await saveWithFrozenPublic({
      ...current,
      activePresetId: entry.presetId || current.activePresetId,
      defaultMode: restoredMode,
      designSystem: restoredDesignSystem,
      draft: restoredBundle,
      previousPublished: publishNow
        ? structuredClone(current.published)
        : current.previousPublished,
      published: publishNow ? structuredClone(restoredBundle) : current.published,
      updatedBy: actor.email,
    });

    revalidateAllPublicContent();

    await db.recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: publishNow ? "theme.version_published" : "theme.version_loaded",
      entityType: "theme",
      entityId: entry.versionId,
      summary: `${publishNow ? "Restored & published" : "Loaded"} theme version "${entry.label}" (${entry.versionId}).`,
      ipAddress,
    });

    return { status: 200, body: { ok: true, themeConfig: updated } };
  }

  // save_custom_preset
  const presetName = sanitizePlainText(data.name, 60);
  const presetDesc = data.description
    ? sanitizePlainText(data.description, 180)
    : "Custom saved Montolab palette.";

  const newPreset: ThemePreset = {
    id: `custom_${randomBytes(6).toString("hex")}`,
    name: presetName,
    description: presetDesc,
    isBuiltIn: false,
    defaultMode: current.defaultMode,
    designSystem: sanitizeDesignSystemTokens(current.designSystem),
    light: structuredClone(current.draft.light),
    dark: structuredClone(current.draft.dark),
    overrides: structuredClone(current.draft.overrides ?? {}),
  };

  const saved = await saveWithFrozenPublic({
    ...current,
    activePresetId: newPreset.id,
    customPresets: [...current.customPresets, newPreset],
    updatedBy: actor.email,
  });

  revalidateAllPublicContent();

  await db.recordAuditLog({
    actorId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "theme.custom_preset_saved",
    entityType: "theme",
    entityId: newPreset.id,
    summary: `Saved custom theme preset "${newPreset.name}".`,
    ipAddress,
  });

  return {
    status: 200,
    body: { ok: true, themeConfig: saved, preset: newPreset },
  };
}
