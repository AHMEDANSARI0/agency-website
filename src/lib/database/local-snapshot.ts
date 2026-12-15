import { readMontolabEnv } from "@/lib/env-compat";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { SafeUser, UserRecord } from "@/types/auth";
import type {
  BlogPost,
  CaseStudyItem,
  FaqItem,
  LeadDashboardMetrics,
  LeadPriority,
  LeadRecord,
  PageDocument,
  RedirectRule,
  ServiceItem,
  SiteSettings,
  TeamMember,
  TestimonialItem,
} from "@/types/content";
import { normalizeCardMotion } from "@/features/card-motion/config";
import { normalizeStoredThemeConfig } from "@/features/themes/presets";
import { isServerlessRuntime } from "@/lib/env";
import { resolvePricingConfig } from "@/features/pricing/default-pricing";
import { resolveNavbarStyleSettings } from "@/features/admin/navbar-style-defaults";
import { normalizeLegacyContactEmail } from "@/lib/placeholders";
import {
  CURRENT_SEED_VERSION,
  DEFAULT_HOME_SECTIONS,
  createInitialSeedSnapshot,
  type MontolabDatabaseSnapshot,
} from "./seed-data";

let inMemoryFallbackSnapshot: MontolabDatabaseSnapshot | null = null;
let inMemorySnapshotPath = "";
let inMemorySnapshotMtimeMs = -1;
let inMemorySnapshotSize = -1;

export function getLocalDbFilePath(): string {
  const customPath = readMontolabEnv("LOCAL_DB_PATH");
  if (customPath) {
    return path.resolve(customPath);
  }
  if (isServerlessRuntime()) {
    return path.join(os.tmpdir(), "montolab-data", "montolab-db.json");
  }
  return path.join(process.cwd(), "data", "montolab-db.json");
}


export function mergeByKey<T>(
  existing: T[],
  fresh: T[],
  getKey: (item: T) => string
): T[] {
  const seen = new Set(existing.map(getKey));
  const merged = [...existing];
  for (const item of fresh) {
    if (!seen.has(getKey(item))) {
      merged.push(item);
      seen.add(getKey(item));
    }
  }
  return merged;
}

const LEGACY_PRIMARY_CTA_LABELS = new Set([
  "Request an Automation Audit",
  "Request Workflow Review",
  "Book Discovery Call",
  "Book a Free Discovery Call",
]);

const LEGACY_SECONDARY_CTA_LABELS = new Set([
  "Try Interactive Demos",
  "Explore Interactive Demos",
  "Explore Live Demos",
]);

export function normalizeLegacySiteSettings(raw: SiteSettings): SiteSettings {
  const isLegacyPrimary = LEGACY_PRIMARY_CTA_LABELS.has(
    (raw.primaryCtaLabel || "").trim()
  );
  const isLegacySecondary = LEGACY_SECONDARY_CTA_LABELS.has(
    (raw.secondaryCtaLabel || "").trim()
  );
  const isLegacyTagline =
    raw.tagline ===
    "Eliminate repetitive work. Respond faster. Scale connected operations.";

  return {
    ...raw,
    tagline: isLegacyTagline
      ? "Automate the work. Accelerate the business."
      : raw.tagline,
    contactEmail: normalizeLegacyContactEmail(raw.contactEmail),
    primaryCtaLabel: isLegacyPrimary
      ? "Book a free workflow review"
      : raw.primaryCtaLabel,
    primaryCtaHref:
      isLegacyPrimary && raw.primaryCtaHref === "/contact"
        ? "/contact?intent=call"
        : raw.primaryCtaHref,
    secondaryCtaLabel: isLegacySecondary
      ? "See live demo"
      : raw.secondaryCtaLabel,
    navbarStyle: resolveNavbarStyleSettings(raw.navbarStyle),
    pricingConfig: resolvePricingConfig(raw),
  };
}

export function normalizeLegacyHomePage(page: PageDocument): PageDocument {
  if (page.slug !== "home") return page;
  if (page.updatedBy) return page;
  const currentSections = page.sections || [];
  const isUntouchedLegacyLayout =
    currentSections.length === 0 ||
    currentSections.length >= 9;

  if (!isUntouchedLegacyLayout) return page;

  return {
    ...page,
    sections: structuredClone(DEFAULT_HOME_SECTIONS),
    draftSections: structuredClone(DEFAULT_HOME_SECTIONS),
  };
}

export function upgradeSnapshotIfNeeded(
  snap: MontolabDatabaseSnapshot
): MontolabDatabaseSnapshot {
  if (snap.schemaVersion && snap.schemaVersion >= CURRENT_SEED_VERSION) {
    return snap;
  }
  const fresh = createInitialSeedSnapshot();
  const hadLegacyNav = snap.siteSettings?.navigation?.some(
    (n) => n.href.startsWith("/#") || n.href === "/work"
  );
  const missingPricingNav = !snap.siteSettings?.navigation?.some(
    (n) => n.href === "/pricing"
  );

  const baseSettings: SiteSettings =
    hadLegacyNav || missingPricingNav
      ? {
          ...snap.siteSettings,
          bookingUrl: fresh.siteSettings.bookingUrl,
          primaryCtaLabel: fresh.siteSettings.primaryCtaLabel,
          primaryCtaHref: fresh.siteSettings.primaryCtaHref,
          secondaryCtaLabel: fresh.siteSettings.secondaryCtaLabel,
          secondaryCtaHref: fresh.siteSettings.secondaryCtaHref,
          navigation: fresh.siteSettings.navigation,
          footerLinks: fresh.siteSettings.footerLinks,
        }
      : snap.siteSettings;

  const nextSettings = normalizeLegacySiteSettings(baseSettings);
  const normalizedTheme = normalizeStoredThemeConfig(snap.themeConfig);

  const upgraded: MontolabDatabaseSnapshot = {
    ...snap,
    schemaVersion: CURRENT_SEED_VERSION,
    siteSettings: nextSettings,
    siteSettingsDraft: normalizeLegacySiteSettings(
      snap.siteSettingsDraft ?? nextSettings
    ),
    themeConfig: normalizedTheme.upgraded
      ? fresh.themeConfig
      : normalizedTheme.config,
    cardMotion: normalizeCardMotion(snap.cardMotion ?? fresh.cardMotion),
    cardMotionDraft: normalizeCardMotion(
      snap.cardMotionDraft ?? snap.cardMotion ?? fresh.cardMotion
    ),
    brandAssetsDraft: snap.brandAssetsDraft ?? snap.brandAssets,
    servicePillars: mergeByKey(
      snap.servicePillars || [],
      fresh.servicePillars,
      (p) => p.slug
    ),
    services: mergeByKey(snap.services || [], fresh.services, (s) => s.slug),
    caseStudies: mergeByKey(
      snap.caseStudies || [],
      fresh.caseStudies,
      (c) => c.slug
    ),
    blogPosts: mergeByKey(
      snap.blogPosts || [],
      fresh.blogPosts,
      (b) => b.slug
    ),
    faqs: mergeByKey(snap.faqs || [], fresh.faqs, (f) => f.id),
    pages: mergeByKey(snap.pages || [], fresh.pages, (p) => p.slug).map(
      normalizeLegacyHomePage
    ),
  };

  writeLocalSnapshot(upgraded);
  return upgraded;
}

/**
 * Phase 10.1: during `next build` (which never opens PostgreSQL sockets) a
 * site backed by PostgreSQL renders from the snapshot exported just before the
 * build by scripts/build-snapshot.mjs — so build output matches the live DB
 * instead of the bundled seed. Used only when it belongs to the current
 * DATABASE_URL; never written back anywhere.
 */
export const BUILD_SNAPSHOT_REL = path.join(".next", "cache", "montolab", "build-snapshot.json");

interface BuildSnapshotFile {
  version: number;
  urlHash: string;
  kv: Record<string, unknown>;
  catalog: {
    services: ServiceItem[];
    caseStudies: CaseStudyItem[];
    blogPosts: BlogPost[];
    faqs: FaqItem[];
    testimonials: TestimonialItem[];
    teamMembers: TeamMember[];
    pages: PageDocument[];
    activeRedirects: RedirectRule[];
  };
}

let buildSnapshotCache: { key: string; snapshot: MontolabDatabaseSnapshot } | null = null;

export function applyBuildSnapshot(raw: BuildSnapshotFile): MontolabDatabaseSnapshot {
  const base = createInitialSeedSnapshot();
  const kv = raw.kv || {};
  const c = raw.catalog;
  const settings = kv.site_settings
    ? normalizeLegacySiteSettings(kv.site_settings as SiteSettings)
    : base.siteSettings;
  return {
    ...base,
    schemaVersion: CURRENT_SEED_VERSION,
    siteSettings: settings,
    siteSettingsDraft: settings,
    themeConfig: kv.theme_config
      ? normalizeStoredThemeConfig(kv.theme_config as MontolabDatabaseSnapshot["themeConfig"]).config
      : base.themeConfig,
    cardMotion: normalizeCardMotion(kv.card_motion ?? base.cardMotion),
    cardMotionDraft: normalizeCardMotion(kv.card_motion ?? base.cardMotion),
    brandAssets: (kv.brand_assets as MontolabDatabaseSnapshot["brandAssets"]) ?? base.brandAssets,
    servicePillars:
      (kv.service_pillars as MontolabDatabaseSnapshot["servicePillars"]) ?? base.servicePillars,
    services: c.services,
    caseStudies: c.caseStudies,
    blogPosts: c.blogPosts,
    faqs: c.faqs,
    testimonials: c.testimonials,
    teamMembers: c.teamMembers,
    pages: c.pages.map(normalizeLegacyHomePage),
    redirects: c.activeRedirects,
  };
}

export function readBuildSnapshotForCurrentDatabase(): MontolabDatabaseSnapshot | null {
  if (process.env.NEXT_PHASE !== "phase-production-build") return null;
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;
  const file = path.join(process.cwd(), BUILD_SNAPSHOT_REL);
  try {
    const stat = fs.statSync(file);
    const key = `${file}:${stat.mtimeMs}:${stat.size}`;
    if (buildSnapshotCache?.key === key) return buildSnapshotCache.snapshot;
    const raw = JSON.parse(fs.readFileSync(file, "utf8")) as BuildSnapshotFile;
    const urlHash = createHash("sha256").update(url).digest("hex");
    if (raw?.version !== 1 || raw.urlHash !== urlHash || !raw.catalog) return null;
    const snapshot = applyBuildSnapshot(raw);
    buildSnapshotCache = { key, snapshot };
    return snapshot;
  } catch {
    return null;
  }
}

export function readLocalSnapshot(): MontolabDatabaseSnapshot {
  const fromBuildSnapshot = readBuildSnapshotForCurrentDatabase();
  if (fromBuildSnapshot) return fromBuildSnapshot;
  const filePath = getLocalDbFilePath();
  if (!fs.existsSync(filePath)) {
    if (
      inMemoryFallbackSnapshot &&
      inMemorySnapshotPath === filePath &&
      inMemorySnapshotMtimeMs === -2
    ) {
      return inMemoryFallbackSnapshot;
    }
    const initial = createInitialSeedSnapshot();
    writeLocalSnapshot(initial);
    return initial;
  }
  // Transient read failures happen (Windows EBUSY/EPERM while another build
  // worker renames the file, or a half-visible write). Retry briefly, and NEVER
  // overwrite an existing database file with seed data because one read failed.
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const stat = fs.statSync(filePath);
      if (
        inMemoryFallbackSnapshot &&
        inMemorySnapshotPath === filePath &&
        inMemorySnapshotMtimeMs === stat.mtimeMs &&
        inMemorySnapshotSize === stat.size
      ) {
        return inMemoryFallbackSnapshot;
      }
      const raw = fs.readFileSync(filePath, "utf8");
      const parsed = JSON.parse(raw) as MontolabDatabaseSnapshot;
      const ready = upgradeSnapshotIfNeeded(parsed);
      const afterStat = fs.statSync(filePath);
      inMemoryFallbackSnapshot = ready;
      inMemorySnapshotPath = filePath;
      inMemorySnapshotMtimeMs = afterStat.mtimeMs;
      inMemorySnapshotSize = afterStat.size;
      return ready;
    } catch {
      if (attempt < 3) sleepSync(40 * (attempt + 1));
    }
  }
  if (inMemoryFallbackSnapshot && inMemorySnapshotPath === filePath) {
    return inMemoryFallbackSnapshot;
  }
  return createInitialSeedSnapshot();
}

function sleepSync(ms: number): void {
  try {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  } catch {
    /* ignore: best-effort backoff */
  }
}

/**
 * Phase 38.3 — Windows-safe replace. On Windows a rename over a file that an
 * antivirus scanner (Defender) or another reader briefly holds fails with
 * EPERM/EBUSY/EACCES; the write used to be dropped silently and the next read
 * brought the old file back (lost audit-log entry in admin-phase4 #5). Retry
 * briefly, then fall back to writing the file in place; only then give up.
 */
export function replaceFileWithRetry(tempPath: string, filePath: string, contents: string): void {
  let lastError: unknown;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      fs.renameSync(tempPath, filePath);
      return;
    } catch (error) {
      lastError = error;
      const code = (error as NodeJS.ErrnoException)?.code;
      if (code !== "EPERM" && code !== "EBUSY" && code !== "EACCES") break;
      sleepSync(25 * (attempt + 1));
    }
  }
  try {
    fs.writeFileSync(filePath, contents, "utf8");
  } catch {
    throw lastError;
  } finally {
    try {
      fs.rmSync(tempPath, { force: true });
    } catch {
      /* best effort: a stray .tmp file is harmless */
    }
  }
}

export function writeLocalSnapshot(snapshot: MontolabDatabaseSnapshot): void {
  const filePath = getLocalDbFilePath();
  inMemoryFallbackSnapshot = snapshot;
  inMemorySnapshotPath = filePath;
  try {
    const dir = path.dirname(filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    const json = JSON.stringify(snapshot, null, 2);
    fs.writeFileSync(tempPath, json, "utf8");
    replaceFileWithRetry(tempPath, filePath, json);
    const stat = fs.statSync(filePath);
    inMemorySnapshotMtimeMs = stat.mtimeMs;
    inMemorySnapshotSize = stat.size;
  } catch {
    inMemorySnapshotMtimeMs = -2;
    inMemorySnapshotSize = -1;
  }
}

export function toSafeUser(user: UserRecord): SafeUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    isActive: user.isActive,
    mustChangePassword: Boolean(user.mustChangePassword),
    sessionVersion: user.sessionVersion ?? 1,
    passwordChangedAt: user.passwordChangedAt ?? null,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt ?? null,
  };
}

export function normalizePgIsoTimestamp(value: unknown): string {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "" : value.toISOString();
  }
  if (typeof value === "string") return value;
  if (value === null || value === undefined) return "";
  return String(value);
}

export function normalizePgNullableIsoTimestamp(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  return String(value);
}

const atomicOperationQueues = new Map<string, Promise<unknown>>();

/**
 * Serializes critical read-check-write sections within a Node process so concurrent
 * requests in local/dev/test mode execute strictly one-at-a-time without TOCTOU races.
 * PostgreSQL mode additionally enforces database-level transactional advisory locks.
 */
export async function withAtomicKeyLock<T>(key: string, fn: () => Promise<T> | T): Promise<T> {
  const previous = atomicOperationQueues.get(key) ?? Promise.resolve();
  let release!: () => void;
  const currentGate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => currentGate);
  atomicOperationQueues.set(key, chained);

  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (atomicOperationQueues.get(key) === chained) {
      atomicOperationQueues.delete(key);
    }
  }
}

export interface PostgresLeadRow {
  id: string;
  name: string;
  email: string;
  company: string;
  website: string | null;
  industry: string;
  interested_service: string;
  business_problem: string;
  budget_range: string | null;
  timeline: string | null;
  additional_details: string | null;
  privacy_consent: boolean;
  status: LeadRecord["status"];
  priority?: LeadPriority | null;
  proposal_value?: string | number | null;
  expected_closing_date?: string | Date | null;
  lost_reason?: string | null;
  source: string;
  is_duplicate_flag: boolean;
  follow_up_date: string | null;
  email_notification_status: LeadRecord["emailNotificationStatus"];
  notes: LeadRecord["notes"];
  status_history: LeadRecord["statusHistory"];
  created_at: string;
  updated_at: string;
}

export function normalizeLeadRecord(lead: LeadRecord): LeadRecord {
  return {
    ...lead,
    priority: lead.priority || "Medium",
    proposalValue:
      typeof lead.proposalValue === "number" && Number.isFinite(lead.proposalValue)
        ? lead.proposalValue
        : null,
    expectedClosingDate: lead.expectedClosingDate || null,
    lostReason: lead.lostReason || null,
    notes: Array.isArray(lead.notes) ? lead.notes : [],
    statusHistory: Array.isArray(lead.statusHistory) ? lead.statusHistory : [],
  };
}

export function mapPostgresLeadRow(r: PostgresLeadRow): LeadRecord {
  const rawClosing = r.expected_closing_date;
  const closingStr =
    rawClosing instanceof Date
      ? rawClosing.toISOString().slice(0, 10)
      : typeof rawClosing === "string" && rawClosing.trim()
        ? rawClosing.slice(0, 10)
        : null;
  const parsedProposal =
    r.proposal_value !== null && r.proposal_value !== undefined
      ? Number(r.proposal_value)
      : null;

  return normalizeLeadRecord({
    id: r.id,
    name: r.name,
    email: r.email,
    company: r.company,
    website: r.website ?? undefined,
    industry: r.industry,
    interestedService: r.interested_service,
    businessProblem: r.business_problem,
    budgetRange: r.budget_range ?? undefined,
    timeline: r.timeline ?? undefined,
    additionalDetails: r.additional_details ?? undefined,
    privacyConsent: r.privacy_consent,
    status: r.status,
    priority: r.priority || "Medium",
    proposalValue:
      parsedProposal !== null && Number.isFinite(parsedProposal)
        ? parsedProposal
        : null,
    expectedClosingDate: closingStr,
    lostReason: r.lost_reason ?? null,
    source: r.source,
    isDuplicateFlag: r.is_duplicate_flag,
    followUpDate: normalizePgNullableIsoTimestamp(r.follow_up_date),
    emailNotificationStatus: r.email_notification_status,
    notes: r.notes || [],
    statusHistory: r.status_history || [],
    createdAt: normalizePgIsoTimestamp(r.created_at),
    updatedAt: normalizePgIsoTimestamp(r.updated_at),
  });
}

export function computeLeadDashboardMetrics(
  leads: LeadRecord[],
  now: Date = new Date()
): LeadDashboardMetrics {
  const totalLeads = leads.length;
  const newLeads = leads.filter((l) => l.status === "New").length;
  const qualifiedLeads = leads.filter((l) =>
    ["Qualified", "Proposal Sent", "Won"].includes(l.status)
  ).length;
  const activePipelineLeads = leads.filter((l) =>
    ["New", "Contacted", "Qualified", "Proposal Sent"].includes(l.status)
  ).length;
  const wonLeads = leads.filter((l) => l.status === "Won").length;
  const lostLeads = leads.filter((l) => l.status === "Lost").length;

  const monthPrefix = `${now.getUTCFullYear()}-${String(
    now.getUTCMonth() + 1
  ).padStart(2, "0")}`;
  const monthlyEnquiries = leads.filter((l) =>
    l.createdAt.startsWith(monthPrefix)
  ).length;

  const todayIso = now.toISOString().slice(0, 10);
  const dueFollowUps = leads.filter(
    (l) =>
      Boolean(l.followUpDate) &&
      (l.followUpDate as string) <= todayIso &&
      !["Won", "Lost"].includes(l.status)
  ).length;

  const totalPipelineValue = leads
    .filter((l) => l.status !== "Lost")
    .reduce((sum, l) => sum + (typeof l.proposalValue === "number" ? l.proposalValue : 0), 0);

  const wonRevenueValue = leads
    .filter((l) => l.status === "Won")
    .reduce((sum, l) => sum + (typeof l.proposalValue === "number" ? l.proposalValue : 0), 0);

  const conversionRatePercent =
    totalLeads > 0 ? Math.round((wonLeads / totalLeads) * 1000) / 10 : 0;
  const qualificationRatePercent =
    totalLeads > 0 ? Math.round((qualifiedLeads / totalLeads) * 1000) / 10 : 0;

  const sourceCounts = new Map<string, number>();
  for (const lead of leads) {
    const src = (lead.source || "website_contact_form").trim() || "website_contact_form";
    sourceCounts.set(src, (sourceCounts.get(src) || 0) + 1);
  }
  const sourcesBreakdown = Array.from(sourceCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([source, count]) => ({
      source,
      count,
      percent: totalLeads > 0 ? Math.round((count / totalLeads) * 1000) / 10 : 0,
    }));

  return {
    totalLeads,
    newLeads,
    qualifiedLeads,
    activePipelineLeads,
    wonLeads,
    lostLeads,
    monthlyEnquiries,
    conversionRatePercent,
    qualificationRatePercent,
    dueFollowUps,
    totalPipelineValue,
    wonRevenueValue,
    sourcesBreakdown,
  };
}

