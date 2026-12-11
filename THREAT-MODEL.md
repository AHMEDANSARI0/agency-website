# Montolab threat model

Scope: the public agency website, the `/admin` CMS and the `/api/*` routes, deployed on Cloudflare
Workers (OpenNext) or Vercel, with Supabase PostgreSQL and storage. Last reviewed: Phase 27.

Security tools and reviewers should read this file first. The **Known non-issues** section lists
things that look like findings but are intentional.

## Assets (what we protect)

| Asset | Why it matters |
|---|---|
| Admin access (sessions, SUPER_ADMIN role) | Full control of the site content, users and settings |
| Lead and subscriber data (names, emails, messages) | Personal data from prospects |
| Server secrets (`AUTH_SECRET`, `DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`, `ADMIN_SETUP_TOKEN`) | Any one of them gives database, storage, email or session-forging power |
| Site availability and SEO reputation | Revenue and visibility. Defacement, spam pages or blocked crawlers hurt rankings |

## Trust boundaries and actors

| Actor | Trust | Can do |
|---|---|---|
| Anonymous visitor / bot | **Untrusted** | Read public pages; POST `/api/leads` and `/api/subscribe` (same-origin + rate limit + Turnstile/honeypot + schema + 24 KB body cap) |
| Search engine, social preview and AI search crawlers | Untrusted but welcome | Crawl public pages (robots.txt, `src/lib/security/bot-policy.ts`) |
| Scanners and abusive scrapers | Hostile | Blocked at the edge (403/404 in middleware, plus Cloudflare WAF and Bot Fight Mode) |
| Editor / Admin user | Partially trusted | Only the permissions of their role (`rolePolicies`); every write is audit-logged |
| SUPER_ADMIN | Trusted | Everything in the CMS, including users and security settings |
| Hosting provider (Cloudflare/Vercel), Supabase | Trusted infrastructure | Holds secrets and data; protected by account 2FA (owner responsibility) |
| CI (GitHub Actions) | Trusted for builds only | Uses a non-secret CI signing key and a local JSON DB; never holds production secrets |

## Threats and controls

| Threat | Controls (code) |
|---|---|
| Session forgery / theft | HMAC-signed session (`src/lib/auth/session.ts`), cookie `HttpOnly` + `SameSite=Lax` + `Secure` + `__Host-` prefix in production. Production refuses to run without a usable 32+ char `AUTH_SECRET`. The public dev key is never used when `NODE_ENV=production` (Phase 27). Session versioning revokes old sessions on password or role change |
| CSRF | Every mutating admin and public route checks exact `Origin` == `Host`, rejects `Sec-Fetch-Site: cross-site`, requires the host to be in `MONTOLAB_ALLOWED_WRITE_HOSTS`, and never trusts `X-Forwarded-Host` (`admin-origin.ts`, `csrf.ts`, `write-host.ts`). No admin GET request mutates state. **Decision:** keep `SameSite=Lax`, because `Strict` would log admins out when opening admin links from email, and the Origin gate already covers CSRF (OWASP-accepted defence) |
| Credential stuffing / brute force | scrypt (N=16384, r=8, p=1, 16-byte salt). Distributed per-device lockout and per-IP rate limits in PostgreSQL. Fail-closed when storage is unavailable in production, with one short retry for transient errors (Phase 27) |
| Spam / bot form abuse | Turnstile (fail-closed when both keys are set), honeypot, distributed rate limit, idempotency keys, strict zod schemas, 24 KB body limit |
| Open redirect | `safeRedirectDestination` allows only root-relative same-site paths. It rejects `//`, `\`, encoded slashes, NUL, dot segments and control characters. External URLs are impossible by design |
| XSS | React escaping, sanitised rich text, strict nonce CSP on `/admin`, and security headers (`public/_headers`, `next.config.ts`) |
| Secret leakage to the browser | Only 4 `NEXT_PUBLIC_*` variables exist, all public by nature (site URL, GA4 ID, Turnstile site key, Supabase URL). Pinned by `tests/phase26-1-no-secrets-in-frontend.test.ts`. CI runs gitleaks over the full git history |
| Vulnerable dependencies | `npm audit --audit-level=moderate` in CI, plus weekly Dependabot PRs |
| Account setup hijack | One-time `ADMIN_SETUP_TOKEN` (64 hex, must differ from signing secrets), production bootstrap guard |
| Recovery token abuse | Hashed, single-use (`recovery_token_hash = NULL … AND recovery_expires_at > now`), short expiry |
| Exploit probes / scanners | Middleware 404s `/.env`, `/.git`, `/wp-login.php` and similar, and 403s known scanner user agents, all before auth, DB or render work |

## Known non-issues (do not report)

- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `NEXT_PUBLIC_GA4_MEASUREMENT_ID`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SITE_URL` in the client bundle are public by design.
- `AUTH_SECRET: ci-only-not-a-secret-…` in `.github/workflows/ci.yml` is a CI-only key for a throwaway local JSON database.
- The dev login `admin@montolab.local` / `ChangeMe_StrongPass_2026!` exists only in the local development seed. Production builds never prefill or seed it (Phase 26.1).
- `replace-with-…` values in `.env.example` and `.dev.vars.example` are templates.
- `Idempotency-Key` header values in tests are request IDs, not credentials.
- `SameSite=Lax` (not `Strict`) is a deliberate decision; see CSRF above.
- The in-memory rate-limit fallback exists only in local development and tests. Production fails closed.

## Out of scope / owner responsibilities

- Hosting, GitHub, Supabase, domain registrar and email accounts: enable 2FA and limit who has access.
- Cloudflare dashboard settings: WAF rules, Bot Fight Mode, AI crawler policies. See `docs/BOTS_AND_CRAWLERS.md`.
- Rotating secrets after staff changes or any suspected leak.
- Backups and restore drills for Supabase.
