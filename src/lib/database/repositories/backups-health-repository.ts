import { createHash, randomBytes } from "node:crypto";
import type postgres from "postgres";
import type {
  AuditLogEntry,
  DatabaseBackupSummary,
  UserRecord,
} from "@/types/auth";
import type { BrandAssetConfig } from "@/types/brand";
import type {
  BlogPost,
  CaseStudyItem,
  FaqItem,
  LeadRecord,
  MediaAsset,
  PageDocument,
  RedirectRule,
  ServiceCategoryPillar,
  ServiceItem,
  SiteSettings,
  TeamMember,
  TestimonialItem,
} from "@/types/content";
import type { ThemeConfiguration } from "@/types/theme";
import { normalizeCardMotion, type CardMotionConfig } from "@/features/card-motion/config";
import { isProductionEnvironment, type DatabaseFailureCode } from "@/lib/env";
import {
  CURRENT_SEED_VERSION,
  type MontolabDatabaseSnapshot,
  type StoredDatabaseBackup,
} from "../seed-data";
import {
  mergeByKey,
  readLocalSnapshot,
  writeLocalSnapshot,
} from "../local-snapshot";
import {
  REQUIRED_ADMIN_LOGIN_LOCKOUT_COLUMNS,
  REQUIRED_MIGRATIONS,
  REQUIRED_POSTGRES_TABLES,
  REQUIRED_RATE_LIMIT_COLUMNS,
  REQUIRED_USER_COLUMNS,
  classifyDatabaseError,
  getPostgresClient,
  invalidatePgKvBundle,
  invalidatePgPublicCatalog,
  isPlaceholderDatabaseUrl,
  normalizePgIsoTimestamp,
  normalizePgNullableIsoTimestamp,
  recentDbErrors,
  recordSanitizedDbError,
  runWithDbFallback,
  withHardDbTimeout,
  withPgConcurrencySlot,
  type DatabaseErrorEvent,
  type DatabaseHealthVerification,
} from "../runtime";

interface OpsSelfContext {
  getSiteSettings(): Promise<SiteSettings>;
  getSiteSettingsDraft(): Promise<SiteSettings>;
  getThemeConfig(): Promise<ThemeConfiguration>;
  getCardMotion(): Promise<CardMotionConfig>;
  getCardMotionDraft(): Promise<CardMotionConfig>;
  getBrandAssets(): Promise<BrandAssetConfig>;
  getBrandAssetsDraft(): Promise<BrandAssetConfig>;
  getServicePillars(): Promise<ServiceCategoryPillar[]>;
  listServices(onlyPublished?: boolean): Promise<ServiceItem[]>;
  listCaseStudies(onlyPublished?: boolean): Promise<CaseStudyItem[]>;
  listBlogPosts(onlyPublished?: boolean): Promise<BlogPost[]>;
  listFaqs(onlyPublished?: boolean): Promise<FaqItem[]>;
  listTestimonials(onlyPublicVerified?: boolean): Promise<TestimonialItem[]>;
  listTeamMembers(onlyPublished?: boolean): Promise<TeamMember[]>;
  listPages(): Promise<PageDocument[]>;
  listLeads(): Promise<LeadRecord[]>;
  listMediaAssets(): Promise<MediaAsset[]>;
  listRedirects(): Promise<RedirectRule[]>;
  listAuditLogs(limit?: number): Promise<AuditLogEntry[]>;
  exportSnapshot(options?: { redactPasswordHashes?: boolean }): Promise<{
    exportedAt: string;
    checksumSha256: string;
    recordCounts: Record<string, number>;
    data: Omit<MontolabDatabaseSnapshot, "databaseBackups">;
  }>;
  createBackup(input: { label: string; createdBy: string }): Promise<DatabaseBackupSummary>;
}

function defineOpsRepository<T extends Record<string, unknown>>(
  methods: T & ThisType<T & OpsSelfContext>
): T {
  return methods;
}

export const backupsHealthRepository = defineOpsRepository({
  getRecentErrors(): DatabaseErrorEvent[] {
    return [...recentDbErrors];
  },

  async verifyHealth(): Promise<DatabaseHealthVerification> {
    const startMs = Date.now();
    const strictProd = isProductionEnvironment();
    const rawUrl = process.env.DATABASE_URL?.trim() || "";

    if (isPlaceholderDatabaseUrl(rawUrl)) {
      if (strictProd) {
        return {
          driver: "unconfigured_production",
          connected: false,
          schemaReady: false,
          appliedMigrations: [],
          missingTables: [...REQUIRED_POSTGRES_TABLES],
          missingColumns: [...REQUIRED_USER_COLUMNS],
          latencyMs: Date.now() - startMs,
          backupCount: 0,
          lastBackupAt: null,
          recentErrorCount: recentDbErrors.length,
          errorCode: "DB_MISSING_URL",
          message:
            "DATABASE_URL is not configured. Production requires Supabase PostgreSQL.",
        };
      }

      const snap = readLocalSnapshot();
      const backups = snap.databaseBackups || [];
      return {
        driver: "local_file_fallback",
        connected: true,
        schemaReady: true,
        appliedMigrations: [
          "0001_omniflow_schema",
          "0002_production_upgrade",
          "0003_crm_and_operations",
          "0004_security_and_performance",
        ],
        missingTables: [],
        missingColumns: [],
        latencyMs: Date.now() - startMs,
        backupCount: backups.length,
        lastBackupAt: backups[0]?.createdAt ?? null,
        recentErrorCount: recentDbErrors.length,
        message: "Local development JSON store active.",
      };
    }

    const sql = getPostgresClient();
    if (!sql) {
      return {
        driver: strictProd ? "unconfigured_production" : "local_file_fallback",
        connected: !strictProd,
        schemaReady: !strictProd,
        appliedMigrations: strictProd
          ? []
          : [
              "0001_omniflow_schema",
              "0002_production_upgrade",
              "0003_crm_and_operations",
              "0004_security_and_performance",
              "0005_rate_limit_fixed_window",
              "0006_admin_login_lockouts",
  "0007_montolab_brand_migration",
            ],
        missingTables: strictProd ? [...REQUIRED_POSTGRES_TABLES] : [],
        missingColumns: strictProd ? [...REQUIRED_USER_COLUMNS] : [],
        latencyMs: Date.now() - startMs,
        backupCount: 0,
        lastBackupAt: null,
        recentErrorCount: recentDbErrors.length,
        errorCode: strictProd ? "DB_CONNECTION_FAILED" : undefined,
        message: strictProd
          ? "PostgreSQL client unavailable."
          : "Local fallback active while PostgreSQL host is unreachable.",
      };
    }

    try {
      const verification = await withPgConcurrencySlot(() =>
        withHardDbTimeout(
          (async () => {
            // Phase 34: was 7 sequential queries (7 network round trips, ~1 s against a
            // remote database). Now one schema query + one bookkeeping query. Any result
            // proves connectivity, so the separate SELECT 1 is gone too.
            const [schemaRow] = await sql<
              { tables: string[] | null; columns: { t: string; c: string }[] | null }[]
            >`
              SELECT
                (SELECT json_agg(table_name::text)
                   FROM information_schema.tables
                  WHERE table_schema = 'public') AS tables,
                (SELECT json_agg(json_build_object('t', table_name::text, 'c', column_name::text))
                   FROM information_schema.columns
                  WHERE table_schema = 'public'
                    AND table_name IN ('users', 'rate_limits', 'admin_login_lockouts')) AS columns
            `;
          const presentTables = new Set(schemaRow?.tables ?? []);
          const missingTables = REQUIRED_POSTGRES_TABLES.filter(
            (t) => !presentTables.has(t)
          );
          const columnsOf = (table: string) =>
            new Set((schemaRow?.columns ?? []).filter((r) => r.t === table).map((r) => r.c));

          const presentCols = columnsOf("users");
          const missingColumns = REQUIRED_USER_COLUMNS.filter(
            (c) => !presentCols.has(c)
          );
          const presentRateColumns = columnsOf("rate_limits");
          const missingRateColumns = REQUIRED_RATE_LIMIT_COLUMNS.filter((c) => !presentRateColumns.has(c));
          const presentLoginLockoutColumns = columnsOf("admin_login_lockouts");
          const missingLoginLockoutColumns = REQUIRED_ADMIN_LOGIN_LOCKOUT_COLUMNS.filter(
            (c) => !presentLoginLockoutColumns.has(c)
          );

          const hasMigrationsTable = presentTables.has("schema_migrations");
          const hasBackupsTable = presentTables.has("database_backups");
          let appliedMigrations: string[] = [];
          let backupCount = 0;
          let lastBackupAt: string | null = null;
          if (hasMigrationsTable && hasBackupsTable) {
            const [row] = await sql<
              { versions: string[] | null; cnt: number; latest: string | null }[]
            >`
              SELECT
                (SELECT json_agg(version::text ORDER BY version ASC) FROM schema_migrations) AS versions,
                (SELECT count(*)::int FROM database_backups) AS cnt,
                (SELECT max(created_at)::text FROM database_backups) AS latest
            `;
            appliedMigrations = row?.versions ?? [];
            backupCount = row?.cnt ?? 0;
            lastBackupAt = row?.latest ?? null;
          } else if (hasMigrationsTable) {
            const migRows = await sql<{ version: string }[]>`
              SELECT version FROM schema_migrations ORDER BY version ASC
            `;
            appliedMigrations = migRows.map((m) => m.version);
          } else if (hasBackupsTable) {
            const bRows = await sql<
              { cnt: number; latest: string | null }[]
            >`
              SELECT count(*)::int AS cnt, max(created_at)::text AS latest FROM database_backups
            `;
            backupCount = bRows[0]?.cnt ?? 0;
            lastBackupAt = bRows[0]?.latest ?? null;
          }

          const missingMigrations = REQUIRED_MIGRATIONS.filter((version) => !appliedMigrations.includes(version));
          const schemaReady = missingTables.length === 0 && missingColumns.length === 0 &&
            missingRateColumns.length === 0 && missingLoginLockoutColumns.length === 0 &&
            missingMigrations.length === 0;

          return {
            driver: "supabase_postgres" as const,
            connected: true,
            schemaReady,
            appliedMigrations,
            missingTables,
            missingColumns: [
              ...missingColumns.map((c) => `users.${c}`),
              ...missingRateColumns.map((c) => `rate_limits.${c}`),
              ...missingLoginLockoutColumns.map((c) => `admin_login_lockouts.${c}`),
            ],
            missingMigrations: [...missingMigrations],
            latencyMs: Date.now() - startMs,
            backupCount,
            lastBackupAt,
            recentErrorCount: recentDbErrors.length,
            errorCode: schemaReady
              ? undefined
              : ("DB_SCHEMA_MISSING" as DatabaseFailureCode),
            message: schemaReady
              ? "PostgreSQL connected and all schema migrations verified."
              : `PostgreSQL connected, but schema migration is incomplete (${[
                  ...missingTables,
                  ...missingColumns.map((c) => `users.${c}`),
                  ...missingRateColumns.map((c) => `rate_limits.${c}`),
                  ...missingLoginLockoutColumns.map((c) => `admin_login_lockouts.${c}`),
                  ...missingMigrations.map((v) => `migration:${v}`),
                ].join(", ")}).`,
          };
          })(),
          5_000
        )
      );

      return verification;
    } catch (err) {
      const classified = classifyDatabaseError(err);
      recordSanitizedDbError(classified.code, classified.publicMessage);
      return {
        driver: "supabase_postgres",
        connected: false,
        schemaReady: false,
        appliedMigrations: [],
        missingTables: [],
        missingColumns: [],
        latencyMs: Date.now() - startMs,
        backupCount: 0,
        lastBackupAt: null,
        recentErrorCount: recentDbErrors.length,
        errorCode: classified.code,
        message: classified.publicMessage,
      };
    }
  },

  async exportSnapshot(options?: {
    redactPasswordHashes?: boolean;
  }): Promise<{
    snapshot: Omit<MontolabDatabaseSnapshot, "databaseBackups">;
    checksumSha256: string;
    sizeBytes: number;
  }> {
    const [
      siteSettings,
      siteSettingsDraft,
      themeConfig,
      cardMotion,
      cardMotionDraft,
      brandAssets,
      brandAssetsDraft,
      servicePillars,
      services,
      caseStudies,
      blogPosts,
      faqs,
      testimonials,
      teamMembers,
      pages,
      leads,
      mediaAssets,
      redirects,
      auditLogs,
    ] = await Promise.all([
      this.getSiteSettings(),
      this.getSiteSettingsDraft(),
      this.getThemeConfig(),
      this.getCardMotion(),
      this.getCardMotionDraft(),
      this.getBrandAssets(),
      this.getBrandAssetsDraft(),
      this.getServicePillars(),
      this.listServices(false),
      this.listCaseStudies(false),
      this.listBlogPosts(false),
      this.listFaqs(false),
      this.listTestimonials(false),
      this.listTeamMembers(false),
      this.listPages(),
      this.listLeads(),
      this.listMediaAssets(),
      this.listRedirects(),
      this.listAuditLogs(200),
    ]);

    const rawUsers = await runWithDbFallback<UserRecord[]>(
      async (sql) => {
        const rows = await sql<
          {
            id: string;
            email: string;
            name: string;
            role: UserRecord["role"];
            password_hash: string;
            is_active: boolean;
            must_change_password?: boolean;
            session_version?: number;
            password_changed_at?: string | null;
            created_at: string;
            updated_at: string;
            last_login_at: string | null;
          }[]
        >`SELECT * FROM users ORDER BY created_at ASC`;
        return rows.map((r) => ({
          id: r.id,
          email: r.email,
          name: r.name,
          role: r.role,
          passwordHash: options?.redactPasswordHashes
            ? "[REDACTED]"
            : r.password_hash,
          isActive: r.is_active,
          mustChangePassword: Boolean(r.must_change_password),
          sessionVersion: r.session_version ?? 1,
          passwordChangedAt: normalizePgNullableIsoTimestamp(
            r.password_changed_at
          ),
          recoveryTokenHash: null,
          recoveryExpiresAt: null,
          createdAt: normalizePgIsoTimestamp(r.created_at),
          updatedAt: normalizePgIsoTimestamp(r.updated_at),
          lastLoginAt: normalizePgNullableIsoTimestamp(r.last_login_at),
        }));
      },
      () =>
        readLocalSnapshot().users.map((u) => ({
          ...u,
          passwordHash: options?.redactPasswordHashes
            ? "[REDACTED]"
            : u.passwordHash,
          recoveryTokenHash: null,
          recoveryExpiresAt: null,
        }))
    );

    const snapshot: Omit<MontolabDatabaseSnapshot, "databaseBackups"> = {
      schemaVersion: CURRENT_SEED_VERSION,
      users: rawUsers,
      auditLogs,
      siteSettings,
      siteSettingsDraft,
      themeConfig,
      cardMotion,
      cardMotionDraft,
      brandAssets,
      brandAssetsDraft,
      servicePillars,
      services,
      caseStudies,
      blogPosts,
      faqs,
      testimonials,
      teamMembers,
      pages,
      leads,
      mediaAssets,
      redirects,
    };

    const serialized = JSON.stringify(snapshot);
    const sizeBytes = Buffer.byteLength(serialized, "utf8");
    const checksumSha256 = createHash("sha256")
      .update(serialized, "utf8")
      .digest("hex");

    return { snapshot, checksumSha256, sizeBytes };
  },

  async listBackups(): Promise<DatabaseBackupSummary[]> {
    return runWithDbFallback(
      async (sql) => {
        const rows = await sql<
          {
            id: string;
            label: string;
            created_by: string;
            schema_version: number;
            size_bytes: number;
            checksum_sha256: string;
            created_at: string;
          }[]
        >`
          SELECT id, label, created_by, schema_version, size_bytes, checksum_sha256, created_at
          FROM database_backups
          ORDER BY created_at DESC
          LIMIT 25
        `;
        return rows.map((r) => ({
          id: r.id,
          label: r.label,
          createdBy: r.created_by,
          schemaVersion: r.schema_version,
          sizeBytes: r.size_bytes,
          checksumSha256: r.checksum_sha256,
          createdAt: normalizePgIsoTimestamp(r.created_at),
        }));
      },
      () =>
        (readLocalSnapshot().databaseBackups || []).map(
          ({ snapshot: _unused, ...meta }) => {
            void _unused;
            return meta;
          }
        )
    );
  },

  async createBackup(input: {
    label: string;
    createdBy: string;
  }): Promise<DatabaseBackupSummary> {
    const exported = await this.exportSnapshot({ redactPasswordHashes: false });
    const entry: StoredDatabaseBackup = {
      id: `bkp_${randomBytes(6).toString("hex")}`,
      label: input.label.trim().slice(0, 120) || "Manual Snapshot",
      createdBy: input.createdBy,
      schemaVersion: CURRENT_SEED_VERSION,
      sizeBytes: exported.sizeBytes,
      checksumSha256: exported.checksumSha256,
      createdAt: new Date().toISOString(),
      snapshot: exported.snapshot,
    };

    return runWithDbFallback(
      async (sql) => {
        await sql`
          INSERT INTO database_backups (
            id, label, created_by, schema_version, size_bytes, checksum_sha256, snapshot, created_at
          )
          VALUES (
            ${entry.id},
            ${entry.label},
            ${entry.createdBy},
            ${entry.schemaVersion},
            ${entry.sizeBytes},
            ${entry.checksumSha256},
            ${sql.json(entry.snapshot as unknown as postgres.JSONValue)},
            ${entry.createdAt}
          )
        `;
        const { snapshot: _unused, ...summary } = entry;
        void _unused;
        return summary;
      },
      () => {
        const snap = readLocalSnapshot();
        const existing = snap.databaseBackups || [];
        snap.databaseBackups = [entry, ...existing].slice(0, 20);
        writeLocalSnapshot(snap);
        const { snapshot: _unused, ...summary } = entry;
        void _unused;
        return summary;
      }
    );
  },

  async restoreBackup(
    backupId: string,
    actorEmail: string
  ): Promise<{ restoredId: string; safetyBackupId: string }> {
    // 1. Always capture a pre-restore safety backup first so no records can ever be lost
    const safetyBackup = await this.createBackup({
      label: `Auto Pre-Restore Safety Snapshot (before ${backupId})`,
      createdBy: actorEmail,
    });

    return runWithDbFallback(
      async (sql) => {
        const rows = await sql<
          {
            id: string;
            checksum_sha256: string;
            snapshot: Omit<MontolabDatabaseSnapshot, "databaseBackups">;
          }[]
        >`
          SELECT id, checksum_sha256, snapshot
          FROM database_backups
          WHERE id = ${backupId}
          LIMIT 1
        `;
        const row = rows[0];
        if (!row) {
          throw new Error("Backup snapshot not found.");
        }

        const serialized = JSON.stringify(row.snapshot);
        const computedChecksum = createHash("sha256")
          .update(serialized, "utf8")
          .digest("hex");
        if (computedChecksum !== row.checksum_sha256) {
          throw new Error(
            "Backup integrity check failed (SHA-256 mismatch). Restore aborted safely."
          );
        }

        const data = row.snapshot;
        const restoredMotion = data.cardMotion
          ? {
              ...normalizeCardMotion(data.cardMotion),
              revision: randomBytes(16).toString("hex"),
            }
          : null;
        const motionDraftSource =
          data.cardMotionDraft ?? data.cardMotion;
        const restoredMotionDraft = motionDraftSource
          ? {
              ...normalizeCardMotion(motionDraftSource),
              revision: randomBytes(16).toString("hex"),
            }
          : null;
        invalidatePgKvBundle();
        invalidatePgPublicCatalog();
        // 2. Restore inside a single atomic PostgreSQL transaction (merges safely without dropping active admins or leads)
        await sql.begin(async (txRaw) => {
          const tx = txRaw as unknown as ReturnType<typeof postgres>;
          await tx`
            INSERT INTO kv_configs (key, payload, updated_at)
            VALUES
              ('site_settings', ${tx.json(data.siteSettings as unknown as postgres.JSONValue)}, NOW()),
              ('site_settings_draft', ${tx.json((data.siteSettingsDraft ?? data.siteSettings) as unknown as postgres.JSONValue)}, NOW()),
              ('theme_config', ${tx.json(data.themeConfig as unknown as postgres.JSONValue)}, NOW()),
              ('brand_assets', ${tx.json(data.brandAssets as unknown as postgres.JSONValue)}, NOW()),
              ('brand_assets_draft', ${tx.json((data.brandAssetsDraft ?? data.brandAssets) as unknown as postgres.JSONValue)}, NOW()),
              ('service_pillars', ${tx.json(data.servicePillars as unknown as postgres.JSONValue)}, NOW())
            ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
          `;
          if (restoredMotion) {
            await tx`INSERT INTO kv_configs (key, payload, updated_at)
              VALUES ('card_motion', ${tx.json(restoredMotion as unknown as postgres.JSONValue)}, NOW())
              ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`;
          }
          if (restoredMotionDraft) {
            await tx`INSERT INTO kv_configs (key, payload, updated_at)
              VALUES ('card_motion_draft', ${tx.json(restoredMotionDraft as unknown as postgres.JSONValue)}, NOW())
              ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`;
          }

          for (const page of data.pages || []) {
            await tx`
              INSERT INTO pages (id, slug, title, status, payload, updated_at)
              VALUES (
                ${page.id},
                ${page.slug},
                ${page.title},
                ${page.status},
                ${tx.json(page as unknown as postgres.JSONValue)},
                ${page.updatedAt}
              )
              ON CONFLICT (id) DO UPDATE SET
                slug = EXCLUDED.slug,
                title = EXCLUDED.title,
                status = EXCLUDED.status,
                payload = EXCLUDED.payload,
                updated_at = EXCLUDED.updated_at
            `;
          }

          for (const svc of data.services || []) {
            await tx`
              INSERT INTO services (id, slug, title, category_slug, is_flagship_priority, status, sort_order, payload, updated_at)
              VALUES (
                ${svc.id},
                ${svc.slug},
                ${svc.title},
                ${svc.categorySlug},
                ${svc.isFlagshipPriority},
                ${svc.status},
                ${svc.order},
                ${tx.json(svc as unknown as postgres.JSONValue)},
                ${svc.updatedAt}
              )
              ON CONFLICT (id) DO UPDATE SET
                slug = EXCLUDED.slug,
                title = EXCLUDED.title,
                category_slug = EXCLUDED.category_slug,
                is_flagship_priority = EXCLUDED.is_flagship_priority,
                status = EXCLUDED.status,
                sort_order = EXCLUDED.sort_order,
                payload = EXCLUDED.payload,
                updated_at = EXCLUDED.updated_at
            `;
          }

          for (const cs of data.caseStudies || []) {
            await tx`
              INSERT INTO case_studies (id, slug, title, work_type, status, payload, updated_at)
              VALUES (
                ${cs.id},
                ${cs.slug},
                ${cs.title},
                ${cs.workType},
                ${cs.status},
                ${tx.json(cs as unknown as postgres.JSONValue)},
                ${cs.updatedAt}
              )
              ON CONFLICT (id) DO UPDATE SET
                slug = EXCLUDED.slug,
                title = EXCLUDED.title,
                work_type = EXCLUDED.work_type,
                status = EXCLUDED.status,
                payload = EXCLUDED.payload,
                updated_at = EXCLUDED.updated_at
            `;
          }

          for (const post of data.blogPosts || []) {
            await tx`
              INSERT INTO blog_posts (id, slug, title, category, author_id, status, published_at, payload, updated_at)
              VALUES (
                ${post.id},
                ${post.slug},
                ${post.title},
                ${post.category},
                ${post.authorId},
                ${post.status},
                ${post.publishedAt ?? null},
                ${tx.json(post as unknown as postgres.JSONValue)},
                ${post.updatedAt}
              )
              ON CONFLICT (id) DO UPDATE SET
                slug = EXCLUDED.slug,
                title = EXCLUDED.title,
                category = EXCLUDED.category,
                status = EXCLUDED.status,
                published_at = EXCLUDED.published_at,
                payload = EXCLUDED.payload,
                updated_at = EXCLUDED.updated_at
            `;
          }

          for (const faq of data.faqs || []) {
            await tx`
              INSERT INTO faqs (id, category, sort_order, is_published, question, answer)
              VALUES (${faq.id}, ${faq.category}, ${faq.order}, ${faq.isPublished}, ${faq.question}, ${faq.answer})
              ON CONFLICT (id) DO UPDATE SET
                category = EXCLUDED.category,
                sort_order = EXCLUDED.sort_order,
                is_published = EXCLUDED.is_published,
                question = EXCLUDED.question,
                answer = EXCLUDED.answer
            `;
          }

          for (const rdr of data.redirects || []) {
            await tx`
              INSERT INTO redirects (id, source_path, destination_path, permanent, is_active, created_at)
              VALUES (${rdr.id}, ${rdr.sourcePath}, ${rdr.destinationPath}, ${rdr.permanent}, ${rdr.isActive}, ${rdr.createdAt})
              ON CONFLICT (source_path) DO UPDATE SET
                destination_path = EXCLUDED.destination_path,
                permanent = EXCLUDED.permanent,
                is_active = EXCLUDED.is_active
            `;
          }
        });
        invalidatePgKvBundle();
        invalidatePgPublicCatalog();

        return { restoredId: backupId, safetyBackupId: safetyBackup.id };
      },
      () => {
        const snap = readLocalSnapshot();
        const backups = snap.databaseBackups || [];
        const target = backups.find((b) => b.id === backupId);
        if (!target) {
          throw new Error("Backup snapshot not found.");
        }
        const computedChecksum = createHash("sha256")
          .update(JSON.stringify(target.snapshot), "utf8")
          .digest("hex");
        if (computedChecksum !== target.checksumSha256) {
          throw new Error(
            "Backup integrity check failed (SHA-256 mismatch). Restore aborted safely."
          );
        }

        // Preserve existing users & leads that aren't in the older snapshot so no live leads or staff lockouts occur
        const mergedUsers = mergeByKey(
          snap.users,
          target.snapshot.users || [],
          (u) => u.id
        );
        const mergedLeads = mergeByKey(
          snap.leads,
          target.snapshot.leads || [],
          (l) => l.id
        );

        const nextSnap: MontolabDatabaseSnapshot = {
          ...target.snapshot,
          schemaVersion: CURRENT_SEED_VERSION,
          siteSettingsDraft:
            target.snapshot.siteSettingsDraft ?? target.snapshot.siteSettings,
          cardMotion: target.snapshot.cardMotion
            ? { ...normalizeCardMotion(target.snapshot.cardMotion), revision: randomBytes(16).toString("hex") }
            : snap.cardMotion,
          cardMotionDraft: target.snapshot.cardMotionDraft ?? (
            target.snapshot.cardMotion
              ? { ...normalizeCardMotion(target.snapshot.cardMotion), revision: randomBytes(16).toString("hex") }
              : snap.cardMotionDraft
          ),
          brandAssetsDraft:
            target.snapshot.brandAssetsDraft ??
            target.snapshot.brandAssets ??
            snap.brandAssetsDraft,
          users: mergedUsers,
          leads: mergedLeads,
          auditLogs: snap.auditLogs,
          databaseBackups: backups,
        };
        writeLocalSnapshot(nextSnap);
        return { restoredId: backupId, safetyBackupId: safetyBackup.id };
      }
    );
  },

});
