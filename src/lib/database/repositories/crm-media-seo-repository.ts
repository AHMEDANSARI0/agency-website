import { randomBytes } from "node:crypto";
import type postgres from "postgres";
import type { AuditLogEntry } from "@/types/auth";
import type { BrandAssetConfig } from "@/types/brand";
import type {
  BlogPost,
  CaseStudyItem,
  LeadDashboardMetrics,
  LeadRecord,
  MediaAsset,
  PageDocument,
  RedirectRule,
  ServiceItem,
  TeamMember,
} from "@/types/content";
import {
  computeLeadDashboardMetrics,
  mapPostgresLeadRow,
  normalizeLeadRecord,
  readLocalSnapshot,
  type PostgresLeadRow,
  writeLocalSnapshot,
} from "../local-snapshot";
import {
  dedupeInFlight,
  invalidatePgPublicCatalog,
  loadPostgresPublicCatalogBundle,
  normalizePgIsoTimestamp,
  runWithDbFallback,
} from "../runtime";
import { isPendingIdempotencyClaim } from "@/lib/security/request-guards";

interface CrmSelfContext {
  getBrandAssets(): Promise<BrandAssetConfig>;
  listBlogPosts(onlyPublished?: boolean): Promise<BlogPost[]>;
  listTeamMembers(onlyPublished?: boolean): Promise<TeamMember[]>;
  listPages(): Promise<PageDocument[]>;
  listServices(onlyPublished?: boolean): Promise<ServiceItem[]>;
  listCaseStudies(onlyPublished?: boolean): Promise<CaseStudyItem[]>;
  listLeads(): Promise<LeadRecord[]>;
  getLeadById(id: string): Promise<LeadRecord | null>;
  listMediaAssets(): Promise<MediaAsset[]>;
}

function defineCrmRepository<T extends Record<string, unknown>>(
  methods: T & ThisType<T & CrmSelfContext>
): T {
  return methods;
}

export const crmMediaSeoRepository = defineCrmRepository({
  /** Phase 34: sidebar badge — counts on the database instead of loading every lead. */
  async countNewLeads(): Promise<number> {
    return dedupeInFlight("count_new_leads", () =>
      runWithDbFallback(
        async (sql) => {
          const rows = await sql<{ cnt: number }[]>`
            SELECT count(*)::int AS cnt FROM leads WHERE status = 'New'
          `;
          return Number(rows[0]?.cnt ?? 0);
        },
        () =>
          readLocalSnapshot().leads.map(normalizeLeadRecord).filter((lead) => lead.status === "New").length
      )
    );
  },

  async listLeads(): Promise<LeadRecord[]> {
    return dedupeInFlight("list_leads", () =>
      runWithDbFallback(
        async (sql) => {
          const rows = await sql<PostgresLeadRow[]>`
            SELECT * FROM leads ORDER BY created_at DESC
          `;
          return rows.map(mapPostgresLeadRow);
        },
        () =>
          readLocalSnapshot()
            .leads.map(normalizeLeadRecord)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      )
    );
  },

  async getPersistedIdempotentLeadId(
    fingerprint: string,
    nowIso = new Date().toISOString()
  ): Promise<string | null> {
    const nowMs = Date.parse(nowIso);
    return runWithDbFallback(
      async (sql) => {
        try {
          const rows = await sql<{ lead_id: string }[]>`
            SELECT lead_id
            FROM lead_idempotency_keys
            WHERE fingerprint = ${fingerprint}
              AND expires_at > ${nowIso}
            LIMIT 1
          `;
          const found = rows[0]?.lead_id ?? null;
          // Phase 46: a "pending:" reservation is not a lead yet.
          return found && !isPendingIdempotencyClaim(found) ? found : null;
        } catch (err) {
          const pgCode = (err as { code?: string })?.code;
          if (pgCode === "42P01") return null;
          throw err;
        }
      },
      () => {
        const snap = readLocalSnapshot();
        const store = snap.leadIdempotencyKeys;
        if (!store) return null;
        const entry = store[fingerprint];
        if (!entry) return null;
        if (Date.parse(entry.expiresAt) <= nowMs) {
          delete store[fingerprint];
          writeLocalSnapshot(snap);
          return null;
        }
        return isPendingIdempotencyClaim(entry.leadId) ? null : entry.leadId;
      }
    );
  },

  async savePersistedIdempotentLeadId(
    fingerprint: string,
    leadId: string,
    ttlMs = 15 * 60_000,
    nowMs = Date.now()
  ): Promise<void> {
    const createdAtIso = new Date(nowMs).toISOString();
    const expiresAtIso = new Date(nowMs + ttlMs).toISOString();

    await runWithDbFallback(
      async (sql) => {
        try {
          if (Math.random() < 0.08) {
            await sql`
              DELETE FROM lead_idempotency_keys WHERE expires_at <= ${createdAtIso}
            `;
          }
          await sql`
            INSERT INTO lead_idempotency_keys (fingerprint, lead_id, created_at, expires_at)
            VALUES (${fingerprint}, ${leadId}, ${createdAtIso}, ${expiresAtIso})
            ON CONFLICT (fingerprint) DO NOTHING
          `;
        } catch (err) {
          const pgCode = (err as { code?: string })?.code;
          if (pgCode !== "42P01") throw err;
        }
        return true;
      },
      () => {
        const snap = readLocalSnapshot();
        const store = { ...(snap.leadIdempotencyKeys || {}) };
        for (const [key, entry] of Object.entries(store)) {
          if (Date.parse(entry.expiresAt) <= nowMs) {
            delete store[key];
          }
        }
        if (!store[fingerprint]) {
          store[fingerprint] = {
            leadId,
            createdAt: createdAtIso,
            expiresAt: expiresAtIso,
          };
        }
        snap.leadIdempotencyKeys = store;
        writeLocalSnapshot(snap);
        return true;
      }
    );
  },

  async getLeadDashboardMetrics(): Promise<LeadDashboardMetrics> {
    const leads = await this.listLeads();
    return computeLeadDashboardMetrics(leads);
  },

  async createLead(
    input: Omit<
      LeadRecord,
      | "id"
      | "status"
      | "isDuplicateFlag"
      | "followUpDate"
      | "notes"
      | "statusHistory"
      | "createdAt"
      | "updatedAt"
    > & {
      status?: LeadRecord["status"];
      followUpDate?: string | null;
      notes?: LeadRecord["notes"];
    }
  ): Promise<LeadRecord> {
    const now = new Date().toISOString();
    const normalizedEmail = input.email.trim().toLowerCase();
    const isDuplicateFlag = await runWithDbFallback(
      async (sql) => {
        const rows = await sql<{ exists: boolean }[]>`
          SELECT EXISTS(
            SELECT 1 FROM leads WHERE LOWER(email) = ${normalizedEmail}
          ) AS exists
        `;
        return Boolean(rows[0]?.exists);
      },
      () =>
        readLocalSnapshot().leads.some(
          (l) => l.email.toLowerCase() === normalizedEmail
        )
    );
    const initialStatus = input.status || "New";

    const lead: LeadRecord = normalizeLeadRecord({
      ...input,
      email: normalizedEmail,
      id: `lead_${randomBytes(8).toString("hex")}`,
      status: initialStatus,
      priority: input.priority || "Medium",
      proposalValue:
        typeof input.proposalValue === "number" && Number.isFinite(input.proposalValue)
          ? input.proposalValue
          : null,
      expectedClosingDate: input.expectedClosingDate || null,
      lostReason: input.lostReason || null,
      isDuplicateFlag,
      followUpDate: input.followUpDate ?? null,
      notes: input.notes || [],
      statusHistory: [
        {
          from: null,
          to: initialStatus,
          changedAt: now,
          changedBy:
            input.source === "csv_import" ? "csv_import" : "public_submission",
          note: isDuplicateFlag
            ? "Enquiry received (existing contact email flagged for unified follow-up)."
            : input.source === "csv_import"
              ? "Lead imported via Admin CRM CSV batch."
              : "Initial enquiry received via website.",
        },
      ],
      createdAt: now,
      updatedAt: now,
    });

    return runWithDbFallback(
      async (sql) => {
        try {
          await sql`
            INSERT INTO leads (
              id, name, email, company, website, industry, interested_service,
              business_problem, budget_range, timeline, additional_details,
              privacy_consent, status, priority, proposal_value,
              expected_closing_date, lost_reason, source, is_duplicate_flag,
              follow_up_date, email_notification_status, notes, status_history,
              created_at, updated_at
            ) VALUES (
              ${lead.id}, ${lead.name}, ${lead.email}, ${lead.company},
              ${lead.website ?? null}, ${lead.industry}, ${lead.interestedService},
              ${lead.businessProblem}, ${lead.budgetRange ?? null}, ${lead.timeline ?? null},
              ${lead.additionalDetails ?? null}, ${lead.privacyConsent}, ${lead.status},
              ${lead.priority ?? "Medium"}, ${lead.proposalValue ?? null},
              ${lead.expectedClosingDate ?? null}, ${lead.lostReason ?? null},
              ${lead.source}, ${lead.isDuplicateFlag}, ${lead.followUpDate},
              ${lead.emailNotificationStatus},
              ${sql.json(lead.notes as unknown as postgres.JSONValue)},
              ${sql.json(lead.statusHistory as unknown as postgres.JSONValue)},
              ${lead.createdAt}, ${lead.updatedAt}
            )
          `;
        } catch (err) {
          const pgCode = (err as { code?: string })?.code;
          if (pgCode !== "42703") throw err;
          await sql`
            INSERT INTO leads (
              id, name, email, company, website, industry, interested_service,
              business_problem, budget_range, timeline, additional_details,
              privacy_consent, status, source, is_duplicate_flag, follow_up_date,
              email_notification_status, notes, status_history, created_at, updated_at
            ) VALUES (
              ${lead.id}, ${lead.name}, ${lead.email}, ${lead.company},
              ${lead.website ?? null}, ${lead.industry}, ${lead.interestedService},
              ${lead.businessProblem}, ${lead.budgetRange ?? null}, ${lead.timeline ?? null},
              ${lead.additionalDetails ?? null}, ${lead.privacyConsent}, ${lead.status},
              ${lead.source}, ${lead.isDuplicateFlag}, ${lead.followUpDate},
              ${lead.emailNotificationStatus},
              ${sql.json(lead.notes as unknown as postgres.JSONValue)},
              ${sql.json(lead.statusHistory as unknown as postgres.JSONValue)},
              ${lead.createdAt}, ${lead.updatedAt}
            )
          `;
        }
        return lead;
      },
      () => {
        const snap = readLocalSnapshot();
        snap.leads.unshift(lead);
        writeLocalSnapshot(snap);
        return lead;
      }
    );
  },

  async getLeadById(id: string): Promise<LeadRecord | null> {
    return runWithDbFallback(
      async (sql) => {
        const rows = await sql<PostgresLeadRow[]>`
          SELECT * FROM leads WHERE id = ${id} LIMIT 1
        `;
        return rows[0] ? mapPostgresLeadRow(rows[0]) : null;
      },
      () => {
        const match = readLocalSnapshot().leads.find((l) => l.id === id);
        return match ? normalizeLeadRecord(match) : null;
      }
    );
  },

  async updateLead(
    id: string,
    updater: (current: LeadRecord) => LeadRecord
  ): Promise<LeadRecord | null> {
    const current = await this.getLeadById(id);
    if (!current) return null;

    const updated: LeadRecord = normalizeLeadRecord({
      ...updater(current),
      id: current.id,
      updatedAt: new Date().toISOString(),
    });

    return runWithDbFallback(
      async (sql) => {
        try {
          await sql`
            UPDATE leads
            SET
              status = ${updated.status},
              priority = ${updated.priority ?? "Medium"},
              proposal_value = ${updated.proposalValue ?? null},
              expected_closing_date = ${updated.expectedClosingDate ?? null},
              lost_reason = ${updated.lostReason ?? null},
              is_duplicate_flag = ${updated.isDuplicateFlag},
              follow_up_date = ${updated.followUpDate},
              notes = ${sql.json(updated.notes as unknown as postgres.JSONValue)},
              status_history = ${sql.json(updated.statusHistory as unknown as postgres.JSONValue)},
              updated_at = ${updated.updatedAt}
            WHERE id = ${id}
          `;
        } catch (err) {
          const pgCode = (err as { code?: string })?.code;
          if (pgCode !== "42703") throw err;
          await sql`
            UPDATE leads
            SET
              status = ${updated.status},
              is_duplicate_flag = ${updated.isDuplicateFlag},
              follow_up_date = ${updated.followUpDate},
              notes = ${sql.json(updated.notes as unknown as postgres.JSONValue)},
              status_history = ${sql.json(updated.statusHistory as unknown as postgres.JSONValue)},
              updated_at = ${updated.updatedAt}
            WHERE id = ${id}
          `;
        }
        return updated;
      },
      () => {
        const snap = readLocalSnapshot();
        const index = snap.leads.findIndex((l) => l.id === id);
        if (index === -1) return null;
        snap.leads[index] = updated;
        writeLocalSnapshot(snap);
        return updated;
      }
    );
  },

  async listMediaAssets(): Promise<MediaAsset[]> {
    const assets = await runWithDbFallback(
      async (sql) => {
        const rows = await sql<{ payload: MediaAsset }[]>`
          SELECT payload FROM media_assets ORDER BY created_at DESC
        `;
        return rows.map((r) => r.payload);
      },
      () => readLocalSnapshot().mediaAssets
    );

    if (assets.length === 0) {
      return [];
    }

    const [brand, posts, members, pages, services, caseStudies] =
      await Promise.all([
        this.getBrandAssets(),
        this.listBlogPosts(false),
        this.listTeamMembers(false),
        this.listPages(),
        this.listServices(false),
        this.listCaseStudies(false),
      ]);

    // Pre-serialize structured payloads once instead of O(assets * entities) JSON.stringify calls
    const serializedPages = pages.map((pg) => ({
      label: `Page: /${pg.slug === "home" ? "" : pg.slug}`,
      raw: JSON.stringify(pg),
    }));
    const serializedServices = services.map((s) => ({
      label: `Service: ${s.slug}`,
      raw: JSON.stringify(s),
    }));
    const serializedCaseStudies = caseStudies.map((cs) => ({
      label: `Case Study: ${cs.slug}`,
      raw: JSON.stringify(cs),
    }));

    return assets.map((asset) => {
      const usedIn: string[] = [];
      if (brand.lightLogoUrl === asset.url) usedIn.push("Brand: Light Logo");
      if (brand.darkLogoUrl === asset.url) usedIn.push("Brand: Dark Logo");
      if (brand.symbolUrl === asset.url) usedIn.push("Brand: Symbol");
      if (brand.faviconUrl === asset.url) usedIn.push("Brand: Favicon");
      if (brand.ogImageUrl === asset.url) usedIn.push("Brand: OG Image");

      for (const p of posts) {
        if (
          p.featuredImageUrl === asset.url ||
          p.contentMarkdown.includes(asset.url)
        ) {
          usedIn.push(`Blog: ${p.slug}`);
        }
      }
      for (const m of members) {
        if (m.avatarUrl === asset.url) {
          usedIn.push(`Team: ${m.name}`);
        }
      }
      for (const pg of serializedPages) {
        if (pg.raw.includes(asset.url)) {
          usedIn.push(pg.label);
        }
      }
      for (const s of serializedServices) {
        if (s.raw.includes(asset.url)) {
          usedIn.push(s.label);
        }
      }
      for (const cs of serializedCaseStudies) {
        if (cs.raw.includes(asset.url)) {
          usedIn.push(cs.label);
        }
      }
      return { ...asset, usedIn };
    });
  },

  async saveMediaAsset(asset: MediaAsset): Promise<MediaAsset> {
    return runWithDbFallback(
      async (sql) => {
        await sql`
          INSERT INTO media_assets (id, filename, mime_type, size_bytes, url, storage_provider, category, payload, created_at)
          VALUES (
            ${asset.id},
            ${asset.filename},
            ${asset.mimeType},
            ${asset.sizeBytes},
            ${asset.url},
            ${asset.storageProvider},
            ${asset.category},
            ${sql.json(asset as unknown as postgres.JSONValue)},
            ${asset.createdAt}
          )
        `;
        return asset;
      },
      () => {
        const snap = readLocalSnapshot();
        snap.mediaAssets.unshift(asset);
        writeLocalSnapshot(snap);
        return asset;
      }
    );
  },

  async updateMediaAssetMeta(
    id: string,
    patch: { altText?: string; category?: MediaAsset["category"] }
  ): Promise<MediaAsset | null> {
    const all = await this.listMediaAssets();
    const current = all.find((a) => a.id === id);
    if (!current) return null;

    const updated: MediaAsset = {
      ...current,
      altText: patch.altText !== undefined ? patch.altText : current.altText,
      category:
        patch.category !== undefined ? patch.category : current.category,
    };

    return runWithDbFallback(
      async (sql) => {
        await sql`
          UPDATE media_assets
          SET category = ${updated.category}, payload = ${sql.json(updated as unknown as postgres.JSONValue)}
          WHERE id = ${id}
        `;
        return updated;
      },
      () => {
        const snap = readLocalSnapshot();
        const idx = snap.mediaAssets.findIndex((a) => a.id === id);
        if (idx === -1) return null;
        snap.mediaAssets[idx] = updated;
        writeLocalSnapshot(snap);
        return updated;
      }
    );
  },

  async deleteMediaAsset(id: string): Promise<MediaAsset | null> {
    const all = await this.listMediaAssets();
    const target = all.find((a) => a.id === id);
    if (!target) return null;

    return runWithDbFallback(
      async (sql) => {
        await sql`DELETE FROM media_assets WHERE id = ${id}`;
        return target;
      },
      () => {
        const snap = readLocalSnapshot();
        snap.mediaAssets = snap.mediaAssets.filter((a) => a.id !== id);
        writeLocalSnapshot(snap);
        return target;
      }
    );
  },

  async listRedirects(): Promise<RedirectRule[]> {
    return runWithDbFallback(
      async (sql) => {
        const rows = await sql<
          {
            id: string;
            source_path: string;
            destination_path: string;
            permanent: boolean;
            is_active: boolean;
            created_at: unknown;
          }[]
        >`SELECT * FROM redirects ORDER BY created_at DESC`;
        return rows.map((r) => ({
          id: r.id,
          sourcePath: r.source_path,
          destinationPath: r.destination_path,
          permanent: r.permanent,
          isActive: r.is_active,
          createdAt: normalizePgIsoTimestamp(r.created_at),
        }));
      },
      () => readLocalSnapshot().redirects
    );
  },

  async findActiveRedirect(pathname: string): Promise<RedirectRule | null> {
    const clean = pathname.trim();
    if (!clean || clean === "/") return null;
    // Skip static file / icon / asset extensions so browser /favicon.* requests never query redirects
    if (/\.(?:ico|png|jpg|jpeg|gif|webp|svg|css|js|map|woff2?|ttf|txt|xml)$/i.test(clean)) {
      return null;
    }
    return dedupeInFlight(`redirect_${clean}`, () =>
      runWithDbFallback(
        async (sql) => {
          const catalog = await loadPostgresPublicCatalogBundle(sql);
          const match = catalog.activeRedirects.find(
            (r) =>
              r.isActive &&
              r.sourcePath === clean &&
              r.destinationPath !== clean
          );
          return match ?? null;
        },
        () =>
          readLocalSnapshot().redirects.find(
            (r) =>
              r.isActive &&
              r.sourcePath === clean &&
              r.destinationPath !== clean
          ) ?? null
      )
    );
  },

  async upsertRedirect(rule: RedirectRule): Promise<RedirectRule> {
    invalidatePgPublicCatalog();
    return runWithDbFallback(
      async (sql) => {
        await sql`
          INSERT INTO redirects (id, source_path, destination_path, permanent, is_active, created_at)
          VALUES (
            ${rule.id},
            ${rule.sourcePath},
            ${rule.destinationPath},
            ${rule.permanent},
            ${rule.isActive},
            ${rule.createdAt}
          )
          ON CONFLICT (source_path) DO UPDATE SET
            destination_path = EXCLUDED.destination_path,
            permanent = EXCLUDED.permanent,
            is_active = EXCLUDED.is_active
        `;
        invalidatePgPublicCatalog();
        return rule;
      },
      () => {
        const snap = readLocalSnapshot();
        const idx = snap.redirects.findIndex(
          (r) => r.id === rule.id || r.sourcePath === rule.sourcePath
        );
        if (idx >= 0) {
          snap.redirects[idx] = { ...rule, id: snap.redirects[idx].id };
          writeLocalSnapshot(snap);
          return snap.redirects[idx];
        }
        snap.redirects.unshift(rule);
        writeLocalSnapshot(snap);
        return rule;
      }
    );
  },

  async deleteRedirect(id: string): Promise<boolean> {
    invalidatePgPublicCatalog();
    return runWithDbFallback(
      async (sql) => {
        const res = await sql`DELETE FROM redirects WHERE id = ${id}`;
        invalidatePgPublicCatalog();
        return res.count > 0;
      },
      () => {
        const snap = readLocalSnapshot();
        const before = snap.redirects.length;
        snap.redirects = snap.redirects.filter((r) => r.id !== id);
        if (snap.redirects.length === before) return false;
        writeLocalSnapshot(snap);
        return true;
      }
    );
  },

  async recordAuditLog(
    entry: Omit<AuditLogEntry, "id" | "createdAt">
  ): Promise<AuditLogEntry> {
    const complete: AuditLogEntry = {
      ...entry,
      id: `aud_${randomBytes(8).toString("hex")}`,
      createdAt: new Date().toISOString(),
    };
    return runWithDbFallback(
      async (sql) => {
        await sql`
          INSERT INTO audit_logs (id, actor_id, actor_email, actor_role, action, entity_type, entity_id, summary, ip_address, created_at)
          VALUES (
            ${complete.id},
            ${complete.actorId},
            ${complete.actorEmail},
            ${complete.actorRole},
            ${complete.action},
            ${complete.entityType},
            ${complete.entityId ?? null},
            ${complete.summary},
            ${complete.ipAddress ?? null},
            ${complete.createdAt}
          )
        `;
        return complete;
      },
      () => {
        const snap = readLocalSnapshot();
        snap.auditLogs.unshift(complete);
        snap.auditLogs = snap.auditLogs.slice(0, 500);
        writeLocalSnapshot(snap);
        return complete;
      }
    );
  },

  async listAuditLogs(limit = 50): Promise<AuditLogEntry[]> {
    return dedupeInFlight(`audit_logs_${limit}`, () =>
      runWithDbFallback(
        async (sql) => {
          // Phase 34: integer limit inlined (one round trip instead of two; see inlineSafeIdLiteral).
          const safeLimit = Math.min(10_000, Math.max(1, Math.trunc(Number(limit)) || 50));
          const rows = await sql.unsafe<
            {
              id: string;
              actor_id: string;
              actor_email: string;
              actor_role: AuditLogEntry["actorRole"];
              action: string;
              entity_type: string;
              entity_id: string | null;
              summary: string;
              ip_address: string | null;
              created_at: unknown;
            }[]
          >(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ${safeLimit}`);
          return rows.map((r) => ({
            id: r.id,
            actorId: r.actor_id,
            actorEmail: r.actor_email,
            actorRole: r.actor_role,
            action: r.action,
            entityType: r.entity_type,
            entityId: r.entity_id ?? undefined,
            summary: r.summary,
            ipAddress: r.ip_address ?? undefined,
            createdAt: normalizePgIsoTimestamp(r.created_at),
          }));
        },
        () => readLocalSnapshot().auditLogs.slice(0, limit)
      )
    );
  },

});
