# OmniFlow v1.0.0 — Production Deployment, Operations & Owner Handover Guide

This document covers database setup, Supabase Storage configuration, environment variables, first-run administrator bootstrap, owner content checklist, cross-origin write protection, and rollback/recovery procedures.

> **Security Rule:** Never paste real passwords, tokens, signing keys, or database connection strings into repository files, commits, or public issues. Configure all secrets strictly inside your hosting provider's encrypted environment settings.

---

## 1. Database Schema & Migrations (Supabase / PostgreSQL)

Take a full database snapshot before running schema changes on any existing database. Apply the SQL migration files under `supabase/migrations/` in exact lexical order:

1. `0001_omniflow_schema.sql` — Core tables (`site_settings`, `theme_config`, `pages`, `services`, `case_studies`, `blog_posts`, `faqs`, `team_members`, `testimonials`, `leads`, `admin_users`, `admin_sessions`, `audit_logs`, `redirects`, `media_assets`).
2. `0002_production_upgrade.sql` — Draft/publish revisions, scheduled publishing metadata, and indexing.
3. `0003_crm_and_operations.sql` — Lead CRM stages, notes, owner values, and operational telemetry tables.
4. `0004_security_and_performance.sql` — Session security columns, query indexes, and telemetry bounds.
5. `0005_rate_limit_fixed_window.sql` — Fixed-window distributed rate-limiting function and state table.
6. `20261128104913_0006_admin_login_lockouts.sql` — Brute-force lockout tracking for `/api/admin/auth/login`.

---

## 2. Supabase Storage (`omniflow-media`)

1. In your Supabase Dashboard, open **Storage** and create a bucket named **`omniflow-media`**.
2. Set **`omniflow-media`** to **Public** read access for published brand/media assets while keeping uploads restricted to authenticated server-side service-role calls via `/api/admin/media`.
3. SVG uploads are sanitized/restricted by server policy (`src/app/api/admin/media/route.ts`); prefer WebP, PNG, JPG, or MP4 for uploaded media.

---

## 3. Required Production Environment Variables (Names Only)

Configure these variable names in Vercel (or your Node hosting platform) — never commit their values:

- `NEXT_PUBLIC_SITE_URL` — Clean HTTPS canonical origin (for example `https://yourdomain.com`, with no trailing path or credentials).
- `OMNIFLOW_ALLOWED_WRITE_HOSTS` — Comma-separated host allowlist for authenticated/public POST/PUT/DELETE requests in production (include both apex and `www` if both serve traffic, e.g. `yourdomain.com,www.yourdomain.com`). **Important:** If Vercel admin login or saves return a `403` cross-origin/host rejection, verify that the exact domain you are visiting in the browser is listed in `OMNIFLOW_ALLOWED_WRITE_HOSTS` and matches `NEXT_PUBLIC_SITE_URL`.
- Database connection variable (`DATABASE_URL`) — Server-only PostgreSQL pooler/direct URI from Supabase.
- Session signing secret (`AUTH_SECRET`) — Minimum 32–64 cryptographically random characters.
- `ADMIN_SETUP_TOKEN` — Separate 64-character random hex token required **only** during first-run `/admin/setup` in production; remove or rotate after the initial `SUPER_ADMIN` account is created.
- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` — Required for media uploads to the `omniflow-media` bucket.
- `OMNIFLOW_TRUSTED_CLIENT_IP_HEADER` — Set to `x-real-ip` on Vercel (or `cf-connecting-ip` behind Cloudflare) only when your edge proxy overwrites incoming client headers.
- `OMNIFLOW_ALLOW_LOCAL_DEV_DB` — Must remain unset or `false` in production.

---

## 4. First-Run Super Admin Bootstrap (`/admin/setup`)

1. Deploy the application after running all SQL migrations and setting environment variables.
2. Visit `/admin/setup` once to create your `SUPER_ADMIN` account (providing `ADMIN_SETUP_TOKEN` when running in production).
3. As soon as one `SUPER_ADMIN` exists, `/admin/setup` permanently locks itself (`403`) against further use.
4. Sign in at `/admin/login` and verify `/admin/diagnostics` reports PostgreSQL connectivity and healthy caches.

---

## 5. Owner Content & Launch Checklist (No Fake Proof Policy)

Before announcing the public site, review and replace any remaining owner placeholders inside `/admin/settings`, `/admin/brand`, and `/admin/cms`:

1. **Owner Values & Contact (`/admin/settings`)**:
   - Replace `{{CONTACT_EMAIL}}` with your real monitored business inbox.
   - Replace `{{BOOKING_URL}}` if using an external calendar link (leave blank to use the built-in discovery request form).
   - Replace `{{LINKEDIN_URL}}` with your real company or founder LinkedIn profile URL.
2. **Team & Founder Profile (`/admin/cms` -> Team)**:
   - Upload a real founder portrait to replace `{{FOUNDER_PHOTO_URL}}` (until uploaded, the site cleanly renders a monogram avatar).
3. **Hero, Homepage & Inner-Page Studio (`/admin/pages` & `/admin/storefront`)**:
   - Customize the Home Hero video/poster URL, pill CTA, and showcase cards, or adjust any inner-page banner (`Dark Artwork Island` vs `Light Editorial Island`, Eyebrow Badge, Vertical Watermark) with live `?ve=1` preview before clicking **Publish**.
4. **Strict Brand Honesty Gate**:
   - Testimonials remain hidden on public pages unless marked verified with real client authorization.
   - Case studies explicitly distinguish `Verified Client Work`, `Internal Prototypes`, and `Concept Architectures`.

---

## 6. Pre-Flight Verification & Rollback Procedures

### Pre-Flight Verification
Run the local verification suite before any git push or deployment:
```bash
npm run preflight
npm run typecheck
npm run lint
npm test
npm run build
```

### Rollback Procedures
1. **Theme & Design Rollback (`/admin/storefront` -> Theme)**:
   - Every published theme snapshot stores `previousPublished`. Use the one-click **Rollback** action in Theme Studio (or `POST /api/admin/theme` with `{ "action": "rollback" }`) to restore the prior published palette, mode, and typography immediately.
2. **Code Patch Rollback (`.patch-backups/`)**:
   - Each guarded phase installer (`omniflow-phase1-motion-hero-7886.mjs` through `omniflow-phase4-final-ve-qa-7886.mjs`) saves an untouched pre-apply backup and `manifest.json` inside `.patch-backups/` (git-ignored; do not commit `.patch-backups/`).
3. **Deployment & Database Rollback**:
   - In Vercel, promote the last known-good production deployment for instant application rollback.
   - Restore PostgreSQL strictly from your pre-deployment Supabase point-in-time or logical backup after owner confirmation; never run destructive down-migrations on live lead data.
