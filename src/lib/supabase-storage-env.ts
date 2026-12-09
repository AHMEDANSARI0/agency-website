/**
 * Where uploaded media goes in production: Supabase Storage.
 *
 * The project URL comes from NEXT_PUBLIC_SUPABASE_URL (or SUPABASE_URL). When
 * neither is set but DATABASE_URL points at Supabase (db.<ref>.supabase.co or the
 * pooler user postgres.<ref>), the URL is derived from it, so only
 * SUPABASE_SERVICE_ROLE_KEY has to be added.
 */
const PLACEHOLDER = /^(|replace.*|your[-_].*|changeme|<.*>|\[.*\].*|.*\[PROJECT_REF\].*|.*<project-ref>.*)$/i;

function clean(value: string | undefined): string {
  const v = value?.trim() || "";
  return PLACEHOLDER.test(v) ? "" : v;
}

export function supabaseRefFromDatabaseUrl(databaseUrl: string | undefined): string {
  const raw = databaseUrl?.trim() || "";
  if (!raw) return "";
  try {
    const url = new URL(raw);
    const direct = url.hostname.match(/^db\.([a-z0-9]{15,30})\.supabase\.co$/i);
    if (direct) return direct[1].toLowerCase();
    if (/\.pooler\.supabase\.com$/i.test(url.hostname)) {
      const user = decodeURIComponent(url.username);
      const pooled = user.match(/^postgres\.([a-z0-9]{15,30})$/i);
      if (pooled) return pooled[1].toLowerCase();
    }
  } catch {
    return "";
  }
  return "";
}

export interface SupabaseStorageEnv {
  supabaseUrl: string;
  serviceKey: string;
  bucket: string;
  urlSource: "env" | "database_url" | "missing";
}

export function readSupabaseStorageEnv(env: NodeJS.ProcessEnv = process.env): SupabaseStorageEnv {
  const bucket = env.SUPABASE_STORAGE_BUCKET?.trim() || "montolab-media";
  const serviceKey = clean(env.SUPABASE_SERVICE_ROLE_KEY);
  const explicit = clean(env.NEXT_PUBLIC_SUPABASE_URL) || clean(env.SUPABASE_URL);
  if (explicit && /^https:\/\//i.test(explicit)) {
    return { supabaseUrl: explicit.replace(/\/+$/, ""), serviceKey, bucket, urlSource: "env" };
  }
  const ref = supabaseRefFromDatabaseUrl(env.DATABASE_URL);
  if (ref) return { supabaseUrl: `https://${ref}.supabase.co`, serviceKey, bucket, urlSource: "database_url" };
  return { supabaseUrl: "", serviceKey, bucket, urlSource: "missing" };
}

/** Plain-language setup steps shown to the admin when uploads cannot be stored. */
export function storageSetupMessage(env: SupabaseStorageEnv = readSupabaseStorageEnv()): string {
  const missing: string[] = [];
  if (!env.supabaseUrl) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!env.serviceKey) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  return (
    `Image uploads need cloud storage on a live server. Missing: ${missing.join(" and ") || "none"}. ` +
    "Supabase → Project Settings → API: copy the Project URL and the service_role key, add them as environment " +
    "variables in your hosting (e.g. Vercel → Settings → Environment Variables) and redeploy. " +
    "The storage bucket is created automatically on the first upload."
  );
}
