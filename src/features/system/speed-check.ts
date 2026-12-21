import { getPostgresClient } from "@/lib/database/runtime";

/**
 * Phase 49 — "Server ↔ database distance" for Admin → Diagnostics → self-test.
 *
 * Every Admin page and every freshly rendered public page waits for a few
 * database round trips. When the site's server (Netlify function) and the
 * database (Supabase) are in different parts of the world, each round trip
 * costs 150–300 ms instead of 1–20 ms, and pages feel slow. This check shows
 * both regions and the measured round trip — never a password or full URL.
 */

const REGION_NAMES: Record<string, string> = {
  "us-east-1": "USA – N. Virginia",
  "us-east-2": "USA – Ohio",
  "us-west-1": "USA – N. California",
  "us-west-2": "USA – Oregon",
  "ca-central-1": "Canada – Central",
  "sa-east-1": "Brazil – São Paulo",
  "eu-west-1": "Ireland",
  "eu-west-2": "UK – London",
  "eu-west-3": "France – Paris",
  "eu-central-1": "Germany – Frankfurt",
  "eu-central-2": "Switzerland – Zurich",
  "eu-north-1": "Sweden – Stockholm",
  "me-central-1": "UAE",
  "ap-south-1": "India – Mumbai",
  "ap-southeast-1": "Singapore",
  "ap-southeast-2": "Australia – Sydney",
  "ap-northeast-1": "Japan – Tokyo",
  "ap-northeast-2": "South Korea – Seoul",
};

export function regionLabel(region: string | null): string {
  if (!region) return "unknown";
  return REGION_NAMES[region] ? `${region} (${REGION_NAMES[region]})` : region;
}

/** The database region from a Supabase pooler host (aws-0-<region>.pooler.supabase.com); null if not visible. */
export function databaseRegionFromUrl(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const host = new URL(url).hostname;
    const m = /^aws-\d+-([a-z]{2}-[a-z]+-\d)\.pooler\.supabase\.com$/i.exec(host);
    return m ? m[1].toLowerCase() : null;
  } catch {
    return null;
  }
}

/** The region the server code runs in (Netlify functions run on AWS Lambda). */
export function serverRegion(env: Record<string, string | undefined>): string | null {
  const r = (env.AWS_REGION || env.AWS_DEFAULT_REGION || env.NETLIFY_FUNCTION_REGION || "").trim().toLowerCase();
  return /^[a-z]{2}-[a-z]+-\d$/.test(r) ? r : null;
}

export function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  if (s.length === 0) return 0;
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

export interface SpeedVerdict {
  status: "pass" | "warn";
  detail: string;
  fix?: string;
}

/** Turns the measurements into an owner-readable verdict. */
export function speedVerdict(input: {
  roundTripMs: number;
  connectMs: number;
  server: string | null;
  database: string | null;
}): SpeedVerdict {
  const where = `Server: ${regionLabel(input.server)} · Database: ${regionLabel(input.database)}`;
  const timing = `one database round trip ≈ ${input.roundTripMs} ms (first connection ${input.connectMs} ms)`;
  const sameRegion = input.server && input.database && input.server === input.database;
  if (input.roundTripMs <= 40) {
    return { status: "pass", detail: `${where} — ${timing}. Close together: good.` };
  }
  const far = input.roundTripMs > 100;
  return {
    status: "warn",
    detail: `${where} — ${timing}. ${far ? "Far apart" : "Not close"}: every Admin page and every freshly built public page waits for several of these round trips.`,
    fix: sameRegion
      ? "Both are in the same region, yet the round trip is slow: use the Supabase pooler URL (…pooler.supabase.com:6543) in DATABASE_URL."
      : input.server
        ? `Put them in the same region: Netlify → Site configuration → Functions → Region = the database region (${input.database ?? "see Supabase → Project settings"}), or create the Supabase project in ${input.server}.`
        : "Put the Netlify functions and the Supabase database in the same region (Netlify → Site configuration → Functions → Region; Supabase → Project settings → General shows the database region).",
  };
}

/** Measures the real round trip (SELECT 1) from this server to the database. */
export async function measureDatabaseSpeed(
  env: Record<string, string | undefined> = process.env
): Promise<SpeedVerdict & { roundTripMs: number; connectMs: number } | null> {
  const sql = getPostgresClient();
  if (!sql) return null;
  const t0 = Date.now();
  await sql`select 1`;
  const connectMs = Date.now() - t0;
  const samples: number[] = [];
  for (let i = 0; i < 5; i++) {
    const t = Date.now();
    await sql`select 1`;
    samples.push(Date.now() - t);
  }
  const roundTripMs = median(samples);
  const verdict = speedVerdict({
    roundTripMs,
    connectMs,
    server: serverRegion(env),
    database: databaseRegionFromUrl(env.DATABASE_URL),
  });
  return { ...verdict, roundTripMs, connectMs };
}
