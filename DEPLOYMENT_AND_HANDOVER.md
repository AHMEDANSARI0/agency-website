# Montolab Platform — Deployment & Operations Handover

This guide covers database migrations, environment variables, zero-downtime cutover, and verification for the **Montolab** Next.js + Supabase platform (Vercel functions region: `hnd1` / Tokyo, matching the Supabase project in Tokyo `ap-northeast-1`).

---

## 1. Prerequisites

- **Node.js:** v20 LTS (≥ 20.19) or v22 LTS (≥ 22.12) — required by the Vitest 4 / Vite 8 test toolchain since Phase 4 (`npm ci`)
- **Database & Storage:** Supabase project (PostgreSQL 15+ and Storage bucket `montolab-media`)
- **Hosting:** Vercel project with functions pinned to `hnd1` (Tokyo) in `vercel.json`, the same region as the Supabase database (Tokyo, `ap-northeast-1`)
- **Region rule:** the Vercel functions region must match the Supabase database region, because every page render that reads the
  database crosses that distance. Static pages and images are still served worldwide (US/UK/Canada) from Vercel's edge cache.
  If the Supabase project is ever moved, change `"regions"` in `vercel.json` to match (US-East → `iad1`, EU-West → `dub1`,
  Singapore → `sin1`, Mumbai → `bom1`, Tokyo → `hnd1`).

---

## 2. Database Migrations (Supabase SQL)

Apply all numbered SQL files in `supabase/migrations/` in order against your Supabase PostgreSQL database (`DIRECT_URL` or Supabase SQL Editor):

1. `0001_omniflow_schema.sql` *(immutable initial baseline schema)*
2. `0002_production_upgrade.sql`
3. `0003_crm_and_operations.sql`
4. `0004_security_and_performance.sql`
5. `0005_rate_limit_fixed_window.sql`
6. `20261128104913_0006_admin_login_lockouts.sql`
7. `20261203120000_0007_montolab_brand_migration.sql` *(idempotent JSONB-aware brand & asset normalization — take an on-demand Supabase backup before running in production)*

---

## 3. Required Production Environment Variables

Copy `.env.example` and configure the following in **Vercel -> Project Settings -> Environment Variables**:

- `NEXT_PUBLIC_SITE_URL` — Canonical HTTPS origin (e.g. `https://montolab.com`)
- `AUTH_SECRET` — Minimum 32 random characters (`openssl rand -hex 32`)
- `DATABASE_URL` — Supabase Transaction Pooler URL (`:6543/postgres?pgbouncer=true`)
- `DIRECT_URL` — Supabase Session/Direct URL (`:5432/postgres`)
- `NEXT_PUBLIC_SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` & `SUPABASE_STORAGE_BUCKET` (`montolab-media`)
- `MONTOLAB_ALLOWED_WRITE_HOSTS` — Comma-separated allowed write hosts, e.g. `montolab.com,www.montolab.com` (must include the host of `NEXT_PUBLIC_SITE_URL`; `https://` prefix tolerated, no paths/wildcards)
- `MONTOLAB_STRICT_PRODUCTION` — `true` (pins all fail-closed production guards)
- `MONTOLAB_TRUSTED_CLIENT_IP_HEADER` — `x-real-ip` on Vercel (`cf-connecting-ip` if fronted by Cloudflare)
- `MONTOLAB_CANONICAL_REDIRECT` — `true`
- `ADMIN_SETUP_TOKEN` — One-time token for `/admin/setup` (remove or rotate after initial `SUPER_ADMIN` creation)
- `OWNER_CONTACT_EMAIL`, `OWNER_PRICE_FROM`, `OWNER_FOUNDER_PHOTO_URL` — *optional* fallbacks for the public
  `{{CONTACT_EMAIL}}` / `{{PRICE_FROM}}` / founder-photo values when they are not yet saved in
  **Admin → Settings → Owner values** (saved Admin values always win). See `OWNER_VALUES_NEEDED.md`.
- Never set `MONTOLAB_ALLOW_LOCAL_DEV_DB` in production.

> **Zero-Downtime Env Transition:** `src/lib/env-compat.ts` reads `MONTOLAB_*` first and falls back to legacy `OMNIFLOW_*` variables with a single deprecation warning per process. Note that renaming the session cookie to `__Host-montolab_session` requires active admins to sign in once after cutover.

---

## 3b. Admin Content-Security-Policy (Phase 5)

- Every `/admin` page response carries a **fresh per-request nonce** CSP set by `src/middleware.ts`
  (`src/lib/security/admin-csp.ts`). `script-src` has **no `'unsafe-inline'`**: Next.js framework scripts
  get the nonce automatically, the two root-layout bootstrap scripts (theme + motion) are allowed by
  SHA-256 hash (`src/lib/security/inline-bootstrap-scripts.ts`), and bundles load from `'self'`.
  Injected `<script>` tags, inline event handlers (`script-src-attr 'none'`) and `javascript:` URLs
  cannot execute inside the admin console.
- Public pages keep the static CSP from `next.config.ts` because they are ISR/static-cached and a
  per-request nonce cannot live in cached HTML.
- `MONTOLAB_ADMIN_CSP_MODE` = `enforce` (production default) | `report-only` (development default) | `off`.
  If an admin screen ever breaks after a deploy, set `report-only` temporarily, check the browser
  console for `Content-Security-Policy` messages, fix, then return to `enforce`.
- Editing the theme or motion bootstrap scripts? Change them **only** in
  `inline-bootstrap-scripts.ts` (the motion literal in `src/app/layout.tsx` must stay byte-identical —
  `tests/phase5-admin-strict-csp.test.ts` enforces this), otherwise the hash will not match and the
  script will be blocked on admin pages.

## 3c. Public Content-Security-Policy & violation reports (Phase 9)

- Public pages stay static/ISR-cached, so their policy (`src/lib/security/public-csp.ts`) keeps
  `'unsafe-inline'` for inline `<script>` but blocks inline event handlers (`script-src-attr 'none'`),
  plugins, foreign form targets and every network destination except the site itself and Google
  Analytics 4.
- Browsers send violations to `/api/csp-report` (nothing is stored; one `[csp-violation]` log line per
  report). In Vercel → Logs, search `csp-violation` during the first week after launch. A legitimate
  third-party embed that is blocked must be added in `public-csp.ts`, never by switching CSP off.

## 4. Pre-Deployment Quality Gate

GitHub Actions (`.github/workflows/ci.yml`) runs all of this on every push / pull request. Locally:

```bash
npm run verify       # preflight, typecheck, lint, tests, production build
npm run audit:site   # SEO + WCAG 2.1 AA + CSP + no-JavaScript gate on the built site
```

**Build reads your live content first.** `npm run build` runs `scripts/build-snapshot.mjs` before `next build`: when a PostgreSQL database is configured it reads the *published* pages, services, case studies, blog posts and settings into `.next/cache/montolab/build-snapshot.json` (never deployed, never committed), so the prerendered pages and `sitemap.xml` match the database instead of the bundled template content. If the database cannot be reached the build stops with a clear message rather than publishing template pages; for an intentional offline build set `MONTOLAB_BUILD_WITHOUT_DB=true`. Vercel uses the same command (`buildCommand` in `vercel.json`).

Production settings check (secrets stay on your machine; values are never printed):

```bash
npx vercel env pull .env.production.local --environment=production
npm run launch:check -- --url https://your-domain.com --env-file .env.production.local
```

---

## 4b. Launch Day Checklist

1. **Database:** take a Supabase backup, review then apply pending migrations (section 2).
2. **Vercel env:** set the section 3 variables for *Production*; confirm the region (section 1).
3. **Domain:** add apex + `www` in Vercel → Domains, choose one as primary (the other redirects),
   and set `NEXT_PUBLIC_SITE_URL` to the primary `https://` origin. Redeploy after changing it — the
   sitemap, canonical links and Open Graph URLs are generated at build time.
4. **First admin:** open `/admin/setup` once with the `ADMIN_SETUP_TOKEN`, create the `SUPER_ADMIN`,
   then delete `ADMIN_SETUP_TOKEN` from Vercel and redeploy.
5. **Owner content:** Admin → Settings → Owner values (contact email, starting price, founder photo).
6. **Live gate:** `npm run launch:check -- --url https://your-domain.com` must end with
   `RESULT : READY FOR LAUNCH`. It checks HTTPS/www redirects, security headers, both CSPs, health,
   real 404s, exposed files, robots/sitemap origin, every sitemap page (status, canonical, noindex,
   leftover `{{PLACEHOLDER}}`, localhost links) and the social image. Report: `reports/launch-check.json`.
   You can also run it from GitHub → Actions → **Launch check** → *Run workflow*.
7. **Full browser audit of production (optional):**
   `AUDIT_BASE_URL=https://your-domain.com npm run audit:site`.
8. **Search:** verify the domain in Google Search Console and submit `/sitemap.xml`.
9. **First week:** watch Vercel logs for `csp-violation` and `[error]` entries; run Lighthouse on the
   live domain (mobile + desktop).

Post-deploy health check: `GET /api/health?probe=liveness` must return `200` (it does not touch the
database). Database readiness (`?probe=readiness`) is restricted to a signed-in super admin.

---

## 5. Rollback Procedure

- **Application Rollback:** In Vercel Deployments, promote the previous verified production deployment for instant edge/serverless rollback (`< 30s`).
- **Database Rollback:** Restore the pre-migration custom dump created prior to applying SQL migrations (`pg_restore --clean --if-exists --dbname="$DIRECT_URL" montolab-pre-0007-backup-*.dump`) or trigger Point-in-Time / Snapshot Restore in the Supabase Dashboard.

