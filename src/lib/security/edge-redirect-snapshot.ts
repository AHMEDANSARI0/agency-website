import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/**
 * Phase 31 — build-time only (imported by next.config.ts, never by app code).
 *
 * Reads the active Admin redirects from the build snapshot that
 * scripts/build-snapshot.mjs wrote from PostgreSQL, so next.config `env` can bake
 * them into the middleware as MONTOLAB_EDGE_REDIRECTS. The middleware then answers
 * redirect lookups without a database query (src/lib/security/edge-redirect-cache.ts).
 *
 * Returns "" (no baked rules → runtime fetch) when there is no snapshot, the snapshot
 * belongs to another database (same urlHash check as src/lib/database/local-snapshot.ts)
 * or it cannot be parsed.
 */
export const BUILD_SNAPSHOT_REL = path.join(".next", "cache", "montolab", "build-snapshot.json");

export function readEdgeRedirectSnapshot(root = process.cwd(), databaseUrl = process.env.DATABASE_URL): string {
  try {
    const url = String(databaseUrl || "").trim();
    if (!url) return "";
    const file = path.join(root, BUILD_SNAPSHOT_REL);
    if (!fs.existsSync(file)) return "";
    const snapshot = JSON.parse(fs.readFileSync(file, "utf8")) as {
      urlHash?: unknown;
      catalog?: { activeRedirects?: unknown };
    };
    const hash = crypto.createHash("sha256").update(url).digest("hex");
    if (snapshot.urlHash !== hash) return "";
    const rows = snapshot.catalog?.activeRedirects;
    if (!Array.isArray(rows)) return "";
    const rules = rows.flatMap((row) => {
      if (!row || typeof row !== "object") return [];
      const r = row as Record<string, unknown>;
      if (typeof r.sourcePath !== "string" || typeof r.destinationPath !== "string" || typeof r.permanent !== "boolean") return [];
      if (r.isActive === false) return [];
      return [{ sourcePath: r.sourcePath, destinationPath: r.destinationPath, permanent: r.permanent }];
    });
    return JSON.stringify(rules);
  } catch {
    return "";
  }
}
