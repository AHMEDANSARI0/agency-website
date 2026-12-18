import type postgres from "postgres";
import type { BrandAssetConfig } from "@/types/brand";
import type { SiteSettings } from "@/types/content";
import type { ThemeConfiguration } from "@/types/theme";
import { normalizeCardMotion, type CardMotionConfig } from "@/features/card-motion/config";
import { normalizeStoredThemeConfig } from "@/features/themes/presets";
import { createInitialSeedSnapshot } from "../seed-data";
import {
  readLocalSnapshot,
  writeLocalSnapshot,
} from "../local-snapshot";
import {
  dedupeInFlight,
  invalidatePgKvBundle,
  loadPostgresKvBundle,
  runWithDbFallback,
} from "../runtime";

export const configRepository = {
  async getSiteSettings(): Promise<SiteSettings> {
    return dedupeInFlight("site_settings", () =>
      runWithDbFallback(
        async (sql) => {
          const kv = await loadPostgresKvBundle(sql);
          if (kv.siteSettings) return kv.siteSettings;
          const fallback = createInitialSeedSnapshot().siteSettings;
          await sql`
            INSERT INTO kv_configs (key, payload, updated_at)
            VALUES ('site_settings', ${sql.json(fallback as unknown as postgres.JSONValue)}, NOW())
            ON CONFLICT (key) DO NOTHING
          `.catch(() => undefined);
          invalidatePgKvBundle();
          return fallback;
        },
        () => readLocalSnapshot().siteSettings
      )
    );
  },

  async saveSiteSettings(settings: SiteSettings): Promise<SiteSettings> {
    const next = { ...settings, updatedAt: new Date().toISOString() };
    invalidatePgKvBundle();
    return runWithDbFallback(
      async (sql) => {
        await sql`
          INSERT INTO kv_configs (key, payload, updated_at)
          VALUES ('site_settings', ${sql.json(next as unknown as postgres.JSONValue)}, NOW())
          ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
        `;
        invalidatePgKvBundle();
        return next;
      },
      () => {
        const snap = readLocalSnapshot();
        snap.siteSettings = next;
        writeLocalSnapshot(snap);
        return next;
      }
    );
  },

  async getSiteSettingsDraft(): Promise<SiteSettings> {
    return dedupeInFlight("site_settings_draft", () =>
      runWithDbFallback(
        async (sql) => {
          const kv = await loadPostgresKvBundle(sql);
          if (kv.siteSettingsDraft) return kv.siteSettingsDraft;
          if (kv.siteSettings) return kv.siteSettings;
          return createInitialSeedSnapshot().siteSettings;
        },
        () => {
          const snapshot = readLocalSnapshot();
          return snapshot.siteSettingsDraft ?? snapshot.siteSettings;
        }
      )
    );
  },

  async saveSiteSettingsDraft(settings: SiteSettings): Promise<SiteSettings> {
    const next = { ...settings, updatedAt: new Date().toISOString() };
    invalidatePgKvBundle();
    return runWithDbFallback(
      async (sql) => {
        await sql`
          INSERT INTO kv_configs (key, payload, updated_at)
          VALUES ('site_settings_draft', ${sql.json(next as unknown as postgres.JSONValue)}, NOW())
          ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
        `;
        invalidatePgKvBundle();
        return next;
      },
      () => {
        const snapshot = readLocalSnapshot();
        snapshot.siteSettingsDraft = next;
        writeLocalSnapshot(snapshot);
        return next;
      }
    );
  },

  async getCardMotion(): Promise<CardMotionConfig> {
    return runWithDbFallback(async sql => {
      const rows = await sql<{payload: unknown}[]>`SELECT payload FROM kv_configs WHERE key = 'card_motion' LIMIT 1`;
      return normalizeCardMotion(rows[0]?.payload);
    }, () => normalizeCardMotion(readLocalSnapshot().cardMotion));
  },

  async getCardMotionDraft(): Promise<CardMotionConfig> {
    return runWithDbFallback(
      async (sql) => {
        const bundle = await loadPostgresKvBundle(sql);
        return bundle.cardMotionDraft ?? bundle.cardMotion ?? normalizeCardMotion(undefined);
      },
      () => {
        const snapshot = readLocalSnapshot();
        return normalizeCardMotion(
          snapshot.cardMotionDraft ?? snapshot.cardMotion
        );
      }
    );
  },

  async saveCardMotion(config: CardMotionConfig, expectedRevision: string): Promise<boolean> {
    return runWithDbFallback(async sql => {
      // Atomic compare-and-swap on a dedicated key, never overwrites site or theme settings.
      const rows = await sql<{payload: unknown}[]>`
        INSERT INTO kv_configs (key,payload,updated_at)
        SELECT 'card_motion', ${sql.json(config as unknown as postgres.JSONValue)}, NOW()
        WHERE ${expectedRevision} = '' OR EXISTS (SELECT 1 FROM kv_configs WHERE key='card_motion')
        ON CONFLICT (key) DO UPDATE SET payload=EXCLUDED.payload, updated_at=NOW()
        WHERE COALESCE(kv_configs.payload->>'revision','')=${expectedRevision}
        RETURNING payload
      `;
      return rows.length > 0;
    }, () => {
      const snap = readLocalSnapshot();
      if ((snap.cardMotion?.revision || "") !== expectedRevision) return false;
      snap.cardMotion = config;
      writeLocalSnapshot(snap);
      return true;
    });
  },

  async saveCardMotionDraft(
    config: CardMotionConfig,
    expectedRevision: string
  ): Promise<boolean> {
    invalidatePgKvBundle();
    return runWithDbFallback(
      async (sql) => {
        const rows = await sql<{ payload: unknown }[]>`
          INSERT INTO kv_configs (key, payload, updated_at)
          SELECT 'card_motion_draft', ${sql.json(config as unknown as postgres.JSONValue)}, NOW()
          WHERE COALESCE(
            (SELECT payload->>'revision' FROM kv_configs WHERE key = 'card_motion_draft'),
            (SELECT payload->>'revision' FROM kv_configs WHERE key = 'card_motion'),
            ''
          ) = ${expectedRevision}
          ON CONFLICT (key) DO UPDATE
          SET payload = EXCLUDED.payload, updated_at = NOW()
          WHERE COALESCE(kv_configs.payload->>'revision', '') = ${expectedRevision}
          RETURNING payload
        `;
        invalidatePgKvBundle();
        return rows.length > 0;
      },
      () => {
        const snapshot = readLocalSnapshot();
        const currentRevision =
          snapshot.cardMotionDraft?.revision ??
          snapshot.cardMotion?.revision ??
          "";
        if (currentRevision !== expectedRevision) return false;
        snapshot.cardMotionDraft = config;
        writeLocalSnapshot(snapshot);
        return true;
      }
    );
  },

  async getThemeConfig(): Promise<ThemeConfiguration> {
    return dedupeInFlight("theme_config", () =>
      runWithDbFallback(
        async (sql) => {
          const kv = await loadPostgresKvBundle(sql);
          if (!kv.themeConfig) {
            const fallback = createInitialSeedSnapshot().themeConfig;
            await sql`
              INSERT INTO kv_configs (key, payload, updated_at)
              VALUES ('theme_config', ${sql.json(fallback as unknown as postgres.JSONValue)}, NOW())
              ON CONFLICT (key) DO NOTHING
            `.catch(() => undefined);
            invalidatePgKvBundle();
            return fallback;
          }
          const { config, upgraded } = normalizeStoredThemeConfig(kv.themeConfig);
          if (kv.themeConfigUpgraded || upgraded) {
            await sql`
              INSERT INTO kv_configs (key, payload, updated_at)
              VALUES ('theme_config', ${sql.json(config as unknown as postgres.JSONValue)}, NOW())
              ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
            `.catch(() => undefined);
            invalidatePgKvBundle();
          }
          return config;
        },
        () => normalizeStoredThemeConfig(readLocalSnapshot().themeConfig).config
      )
    );
  },

  async saveThemeConfig(
    config: ThemeConfiguration
  ): Promise<ThemeConfiguration> {
    const next = { ...config, updatedAt: new Date().toISOString() };
    invalidatePgKvBundle();
    return runWithDbFallback(
      async (sql) => {
        await sql`
          INSERT INTO kv_configs (key, payload, updated_at)
          VALUES ('theme_config', ${sql.json(next as unknown as postgres.JSONValue)}, NOW())
          ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
        `;
        invalidatePgKvBundle();
        return next;
      },
      () => {
        const snap = readLocalSnapshot();
        snap.themeConfig = next;
        writeLocalSnapshot(snap);
        return next;
      }
    );
  },

  async getBrandAssets(): Promise<BrandAssetConfig> {
    return dedupeInFlight("brand_assets", () =>
      runWithDbFallback(
        async (sql) => {
          const kv = await loadPostgresKvBundle(sql);
          if (kv.brandAssets) return kv.brandAssets;
          const fallback = createInitialSeedSnapshot().brandAssets;
          await sql`
            INSERT INTO kv_configs (key, payload, updated_at)
            VALUES ('brand_assets', ${sql.json(fallback as unknown as postgres.JSONValue)}, NOW())
            ON CONFLICT (key) DO NOTHING
          `.catch(() => undefined);
          invalidatePgKvBundle();
          return fallback;
        },
        () => readLocalSnapshot().brandAssets
      )
    );
  },

  async saveBrandAssets(assets: BrandAssetConfig): Promise<BrandAssetConfig> {
    const next = { ...assets, updatedAt: new Date().toISOString() };
    invalidatePgKvBundle();
    return runWithDbFallback(
      async (sql) => {
        await sql`
          INSERT INTO kv_configs (key, payload, updated_at)
          VALUES ('brand_assets', ${sql.json(next as unknown as postgres.JSONValue)}, NOW())
          ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
        `;
        invalidatePgKvBundle();
        return next;
      },
      () => {
        const snap = readLocalSnapshot();
        snap.brandAssets = next;
        writeLocalSnapshot(snap);
        return next;
      }
    );
  },

  async getBrandAssetsDraft(): Promise<BrandAssetConfig> {
    return dedupeInFlight("brand_assets_draft", () =>
      runWithDbFallback(
        async (sql) => {
          const bundle = await loadPostgresKvBundle(sql);
          if (bundle.brandAssetsDraft) return bundle.brandAssetsDraft;
          if (bundle.brandAssets) return bundle.brandAssets;
          return createInitialSeedSnapshot().brandAssets;
        },
        () => {
          const snapshot = readLocalSnapshot();
          return snapshot.brandAssetsDraft ?? snapshot.brandAssets;
        }
      )
    );
  },

  async saveBrandAssetsDraft(
    assets: BrandAssetConfig
  ): Promise<BrandAssetConfig> {
    const next = { ...assets, updatedAt: new Date().toISOString() };
    invalidatePgKvBundle();
    return runWithDbFallback(
      async (sql) => {
        await sql`
          INSERT INTO kv_configs (key, payload, updated_at)
          VALUES ('brand_assets_draft', ${sql.json(next as unknown as postgres.JSONValue)}, NOW())
          ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
        `;
        invalidatePgKvBundle();
        return next;
      },
      () => {
        const snapshot = readLocalSnapshot();
        snapshot.brandAssetsDraft = next;
        writeLocalSnapshot(snapshot);
        return next;
      }
    );
  },

  /**
   * Phase 44 — small admin-only records in kv_configs (never public, never part
   * of the settings bundle): the indexing checklist and the weekly sitemap monitor.
   */
  async getAdminKvRecord<T>(key: AdminKvKey): Promise<T | null> {
    assertAdminKvKey(key);
    return runWithDbFallback(
      async (sql) => {
        const rows = await sql<{ payload: unknown }[]>`SELECT payload FROM kv_configs WHERE key = ${key} LIMIT 1`;
        return (rows[0]?.payload as T | undefined) ?? null;
      },
      () => ((readLocalSnapshot().adminKv?.[key] as T | undefined) ?? null)
    );
  },

  async saveAdminKvRecord<T>(key: AdminKvKey, payload: T): Promise<T> {
    assertAdminKvKey(key);
    return runWithDbFallback(
      async (sql) => {
        await sql`
          INSERT INTO kv_configs (key, payload, updated_at)
          VALUES (${key}, ${sql.json(payload as unknown as postgres.JSONValue)}, NOW())
          ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
        `;
        return payload;
      },
      () => {
        const snapshot = readLocalSnapshot();
        snapshot.adminKv = { ...(snapshot.adminKv ?? {}), [key]: payload };
        writeLocalSnapshot(snapshot);
        return payload;
      }
    );
  },
};

/** The only kv keys the admin record helpers may touch. */
// Phase 47: + the self-test probe and the rolling Admin API failure log.
export const ADMIN_KV_KEYS = ["seo_indexing_checklist", "sitemap_monitor", "self_test_probe", "admin_api_failures"] as const;
export type AdminKvKey = (typeof ADMIN_KV_KEYS)[number];
function assertAdminKvKey(key: string): asserts key is AdminKvKey {
  if (!(ADMIN_KV_KEYS as readonly string[]).includes(key)) throw new Error(`Unknown admin kv key: ${key}`);
}
