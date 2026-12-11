# Montolab deployment and handover

This checklist is for the production Montolab site at **https://montolab.com**.
The Cloudflare Workers setup is documented in [`docs/CLOUDFLARE_DEPLOYMENT.md`](./docs/CLOUDFLARE_DEPLOYMENT.md);
the repository also includes `vercel.json` for Vercel deployments.

## Before deployment

1. Connect the production Supabase project and apply the migrations in
   `supabase/migrations/` in filename order, including
   `0001_omniflow_schema.sql`, `0004_security_and_performance.sql`, and all
   subsequent timestamped migrations. Review migration history first; do not
   run migrations blindly against a database that has already been upgraded.
2. Confirm the Supabase Storage bucket is named `montolab-media` and that the
   production service-role key is stored only as a server-side secret.
3. Configure the production environment variables in the hosting dashboard:
   `NEXT_PUBLIC_SITE_URL=https://montolab.com`,
   `NEXT_PUBLIC_SUPABASE_URL`, `DATABASE_URL`, `AUTH_SECRET`,
   `SUPABASE_SERVICE_ROLE_KEY`, and
   `MONTOLAB_ALLOWED_WRITE_HOSTS` set to
   `montolab.com,www.montolab.com`.
   Set `MONTOLAB_STRICT_PRODUCTION=true` and
   `MONTOLAB_TRUSTED_CLIENT_IP_HEADER=cf-connecting-ip` for Cloudflare.
   `NEXT_PUBLIC_SITE_URL` is a build-time value as well as a runtime setting:
   configure it in the Cloudflare **Build** variables before building.
4. Configure the first-admin `ADMIN_SETUP_TOKEN` as a separate random
   64-character hexadecimal secret. Remove it after the first administrator has
   been created. Use a strong, unique admin password and change it on first
   login.
5. Review [OWNER_VALUES_NEEDED.md](./OWNER_VALUES_NEEDED.md) and fill all public
   contact, pricing, and founder-photo values in the CMS before launch.
   Confirm the notification sender/domain with the email provider if email
   notifications are enabled.

Never put production credentials in source control or `NEXT_PUBLIC_*` variables.
The build snapshot in `scripts/build-snapshot.mjs` reads only published public
content. A Cloudflare production build requires the database connection at
build time; do not set `MONTOLAB_BUILD_WITHOUT_DB=true` for a production deploy.

## Launch Day Checklist

- Add both `montolab.com` and `www.montolab.com` to the Cloudflare Worker as
  custom domains, set SSL/TLS encryption to **Full (strict)**, and enable
  **Always Use HTTPS**. Keep
  `MONTOLAB_CANONICAL_REDIRECT=true` so the alternate host redirects to the
  canonical origin.
- Deploy from the production branch and confirm the Worker is healthy in
  Cloudflare logs. Do not expose the database, storage, or signing secrets to
  the browser.
- Confirm `https://montolab.com/robots.txt` declares
  `https://montolab.com/sitemap.xml`, and every `<loc>` in the sitemap starts
  with `https://montolab.com` (not localhost, an IP address, or a preview host).
- Verify the home page canonical and Open Graph URLs, plus every RSS feed link,
  use `https://montolab.com`.
- Run `npm run launch:check -- --url https://montolab.com`. Resolve all `[FAIL]`
  results, redeploy, and run it again.
- Post-deploy health check: `GET /api/health?probe=liveness` must return HTTP 200.
- Verify `/admin/login`, create the first administrator at `/admin/setup` if
  needed, then confirm `/admin/setup` is closed and remove the setup token.
- Submit a test contact request and confirm it is stored and (if configured)
  delivered to the notification inbox. Review `/api/csp-report` for
  `csp-violation` reports after exercising the public pages and admin console.
- Check a public page, a service page, a blog/case-study page, the OG image,
  favicon, and a not-found URL in a browser. Ensure there are no owner
  placeholders or localhost links in the rendered pages.

## Rollback

Use the hosting provider's previous successful deployment/version to roll back
application code. Do not roll back or re-run database migrations as part of an
application rollback unless the migration has a reviewed, tested reverse plan.
Keep the previous deployment available until health, admin access, forms,
canonical URLs, sitemap, and public content have been rechecked.

## Ongoing checks

- Review Cloudflare Worker logs for database, storage, email, and CSP errors.
- Re-run the launch check after domain, routing, security-header, or SEO changes.
- Keep secrets in provider-managed secret storage and rotate them if exposed.
- Confirm any database migration has been applied before deploying code that
  depends on it.
