import {
  getActiveDatabaseMode,
  isDirectIpv6SupabaseHost,
  loadPostgresKvBundle,
  loadPostgresPublicCatalogBundle,
  normalizeDatabaseUrlForRuntime,
  normalizePgIsoTimestamp,
  normalizePgNullableIsoTimestamp,
  withPgConcurrencySlot,
  type DatabaseDriverMode,
  type DatabaseErrorEvent,
  type DatabaseHealthVerification,
} from "./runtime";
import { computeLeadDashboardMetrics, toSafeUser } from "./local-snapshot";
import { configRepository } from "./repositories/config-repository";
import { catalogRepository } from "./repositories/catalog-repository";
import { usersRepository } from "./repositories/users-repository";
import { crmMediaSeoRepository } from "./repositories/crm-media-seo-repository";
import { backupsHealthRepository } from "./repositories/backups-health-repository";
import { securityTelemetryRepository } from "./repositories/security-telemetry-repository";
import type { SiteErrorIncident } from "./seed-data";

export {
  computeLeadDashboardMetrics,
  getActiveDatabaseMode,
  isDirectIpv6SupabaseHost,
  loadPostgresKvBundle,
  loadPostgresPublicCatalogBundle,
  normalizeDatabaseUrlForRuntime,
  normalizePgIsoTimestamp,
  normalizePgNullableIsoTimestamp,
  toSafeUser,
  withPgConcurrencySlot,
};
export type {
  DatabaseDriverMode,
  DatabaseErrorEvent,
  DatabaseHealthVerification,
  SiteErrorIncident,
};

export const db = {
  getMode(): DatabaseDriverMode {
    return getActiveDatabaseMode();
  },
  ...configRepository,
  ...catalogRepository,
  ...usersRepository,
  ...crmMediaSeoRepository,
  ...backupsHealthRepository,
  ...securityTelemetryRepository,
};
