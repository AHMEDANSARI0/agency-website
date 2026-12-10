# Deploying Montolab to Cloudflare Workers

Montolab runs on **Vercel** (default, `vercel.json`) and on **Cloudflare Workers** through the
official [OpenNext Cloudflare adapter](https://opennext.js.org/cloudflare). Both use the same code,
the same Supabase database and the same storage bucket.

## What was verified (workerd runtime, Postgres database)

| Area | Result |
| --- | --- |
| Public pages, sitemap, robots, OG image, `next/image` (Cloudflare Images) | OK |
| Admin setup, login, theme editor, pages/settings/theme APIs, 12 parallel requests | OK |
| Contact form (DB rate limit + insert) | OK |
| Add page → Publish → live → in sitemap → Delete | OK |
| Admin Publish → live page updated immediately (R2 + revalidation tags; tags moved from D1 to a Durable Object in Phase 29) | OK |
| Worker size (gzip) | ≈ 2.65 MiB (Free limit 3 MiB, Paid 10 MiB) |

Code changes that make this work:

- **Per-request Postgres client on Workers** (`src/lib/database/request-scope.ts`). Workers forbid
  reusing a socket from another request ("Cannot perform I/O on behalf of a different request").
  Node.js/Vercel keeps the pooled client.
- **Hyperdrive support**: if a `HYPERDRIVE` binding exists, the app connects through it automatically.
- **Redirect rules**: the middleware calls `/api/redirects` through the `WORKER_SELF_REFERENCE`
  service binding (a Worker cannot fetch its own hostname).

## Plan

Use the **Workers Paid plan ($5/month)**. The Free plan allows only 10 ms CPU per request, which
server-rendered admin and dynamic pages exceed. Its 3 MiB size limit also leaves little room.

## One-time setup

Requires **Node.js 22.12+**. On Windows, use WSL or let Cloudflare build it from GitHub (Workers
Builds). OpenNext does not officially support native Windows builds.

No R2 bucket or database has to be created by hand (Phase 29). The R2 bucket
`montolab-next-cache` is created on the first deploy if it is missing, and the revalidation tag
cache is a Durable Object that ships with the Worker. Only Hyperdrive is optional:

```bash
npx wrangler login
# Recommended: fast pooled DB connections (use the Supabase *session* pooler, port 5432)
npx wrangler hyperdrive create montolab-db --connection-string="postgres://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres"
# copy the id into wrangler.jsonc and un-comment the "hyperdrive" block
```

### Environment variables

**Build time** (CI env, or `.env.production.local` when building locally). `NEXT_PUBLIC_*` values
are baked into the bundle:

- `NEXT_PUBLIC_SITE_URL=https://your-domain`
- `NEXT_PUBLIC_SUPABASE_URL`
- `DATABASE_URL`, for the build snapshot of public content

**Runtime**: add these as secrets with `npx wrangler secret put <NAME>`, or under Worker → Settings → Variables:

- `AUTH_SECRET`, `DATABASE_URL` (Supabase transaction pooler `:6543?pgbouncer=true`), `DIRECT_URL`
- `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` (default `montolab-media`)
- `ADMIN_SETUP_TOKEN` (64 hex characters; only needed for first `/admin/setup`)
- `MONTOLAB_ALLOWED_WRITE_HOSTS=your-domain,www.your-domain` (bare hosts; no paths or wildcards)
- `MONTOLAB_STRICT_PRODUCTION=true`
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (build-time) + `TURNSTILE_SECRET_KEY` (runtime secret): set **both** or neither
- `MONTOLAB_TRUSTED_CLIENT_IP_HEADER=cf-connecting-ip` (**not** `x-real-ip` on Cloudflare)
- `MONTOLAB_CANONICAL_REDIRECT=true`

Never set `MONTOLAB_ALLOW_LOCAL_DEV_DB` or `MONTOLAB_BUILD_WITHOUT_DB` in production.

Bot / crawler settings in the Cloudflare dashboard (Bot Fight Mode, AI crawler policies, fake-Googlebot WAF rule, Crawler Hints): see [`BOTS_AND_CRAWLERS.md`](./BOTS_AND_CRAWLERS.md).

## Commands

```bash
npm ci
npm run cf:preview   # build + run locally in the real Workers runtime (http://localhost:8787)
npm run cf:deploy    # build + upload; also seeds the R2/D1 cache
```

For local preview, copy `.dev.vars.example` to `.dev.vars` and fill it in.

### Deploying from GitHub (Workers Builds)

In the Cloudflare dashboard, go to Workers & Pages → Create → Import a repository. The Worker
name must be **`montolab`** (same as `name` in `wrangler.jsonc`). Then set:

- Build command: `npm run build` (default). On Workers Builds (`WORKERS_CI=1`) this runs
  `opennextjs-cloudflare build` automatically (`scripts/build.mjs`), which writes
  `.open-next/worker.js`. `npx opennextjs-cloudflare build` also works.
- Deploy command: `npx wrangler deploy` (default) or `npx opennextjs-cloudflare deploy`.
- **Build variables and secrets** (Settings → Build). These are separate from runtime variables.
  Runtime values are not visible during the build:
  - `DATABASE_URL`: required. Without it the build stops, so template content is never
    published.
  - `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`,
    `NEXT_PUBLIC_GA4_MEASUREMENT_ID`. These are baked into the bundle.
- Node version: 22.12 or newer (Workers Builds' default Node 24 works).
- API token: the default Workers Builds token is enough. D1 is no longer used, so no D1
  permission is needed.

Finally, add your custom domain under Worker → Settings → Domains & Routes.
