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
  - `NEXT_PUBLIC_SITE_URL`: required (Phase 30). The build stops when it is empty or points at
    localhost. Otherwise every canonical tag, `sitemap.xml`, `robots.txt`, RSS and Open Graph URL
    would read `http://localhost:3000`.
  - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`,
    `NEXT_PUBLIC_GA4_MEASUREMENT_ID`. These are baked into the bundle.
  - `MONTOLAB_HYPERDRIVE_ID` (recommended, see below).
- Node version: 22.12 or newer (Workers Builds' default Node 24 works).
- API token: the default Workers Builds token is enough. D1 is no longer used, so no D1
  permission is needed.

Finally, add your custom domain under Worker → Settings → Domains & Routes.

### Database connection from the Worker: Hyperdrive (Phase 30, recommended)

The Worker opens Postgres connections with postgres.js. `next.config.ts` keeps `postgres` in
`serverExternalPackages`, so the Worker uses its workerd build (`cloudflare:sockets`). A direct TLS
connection from a Worker to the Supabase pooler can still fail (workerd checks certificates more
strictly than Node). When that happens, every database read times out after about 12 seconds.
Hyperdrive avoids this: Cloudflare opens the TLS connection to Supabase and pools it, and the
Worker connects to Hyperdrive locally. The free plan includes 100,000 queries per day.

1. Create the Hyperdrive configuration with **caching disabled** and the Supabase **Session
   pooler** string (Supabase → Connect → Session pooler, port **5432**, user `postgres.<ref>`):

   ```
   npx wrangler hyperdrive create montolab-db --caching-disabled \
     --connection-string="postgresql://postgres.<ref>:<password>@aws-0-ap-northeast-1.pooler.supabase.com:5432/postgres"
   ```

   Or use the dashboard: Storage & databases → Hyperdrive → Create, then turn **Caching** off.
   - Do not use the transaction pooler (port 6543). Hyperdrive already pools connections, and
     putting it in front of a transaction pooler is not recommended.
   - Turn caching off. Hyperdrive caches SELECT results for 60 s by default, so a page rebuilt
     right after an Admin Publish could read the old rows and keep them for a whole day (Phase 38 cache period).
   - Keep the Hyperdrive connection limit below the Supabase pool size.
2. Copy the configuration **ID** (32 characters).
3. Use **one** of these two options:
   - **A (recommended, nothing committed).** Worker → Settings → Build → Variables and secrets:
     add `MONTOLAB_HYPERDRIVE_ID=<that id>`, then retry the build. During the build,
     `scripts/cloudflare-build-config.mjs` adds the `HYPERDRIVE` binding to `wrangler.jsonc` in the
     build checkout.
   - **B.** Un-comment the `"hyperdrive"` block in `wrangler.jsonc` and paste the id. The id is not
     a secret. Wrangler's local proxy, which `opennextjs-cloudflare build` uses, aborts when a
     hyperdrive binding has no `localConnectionString`. The build adds an inert local placeholder
     in the build checkout, and a `REPLACE_WITH_…` id stops the build with a hint (Phase 31).

The app picks the binding up automatically (`src/lib/database/request-scope.ts`: Hyperdrive when
present, `DATABASE_URL` otherwise). Keep `DATABASE_URL` as a runtime secret as well, because the
build snapshot, configuration checks and the Supabase Storage project reference still use it.

### Runtime secrets the Admin needs (Phase 31)

Add these as **Secrets** (Worker → Settings → Variables and secrets → Add → type *Secret*, or
`npx wrangler secret put NAME`). Do not add them as *Text* variables: the deploy step
(`npx wrangler deploy`) replaces plain variables with the ones in `wrangler.jsonc`, so dashboard
Text variables disappear on the next deploy. Secrets are kept.

| Secret | Needed for |
|---|---|
| `DATABASE_URL` | Database (fallback without Hyperdrive), Storage project reference |
| `AUTH_SECRET` | **Required.** Signs Admin sessions; sign-in throws without it in production |
| `MONTOLAB_ALLOWED_WRITE_HOSTS` | **Required.** e.g. `montolab.com`. Without it every Admin save and the sign-in POST is rejected with 403 |
| `MONTOLAB_STRICT_PRODUCTION` | Recommended: `true` |
| `MONTOLAB_TRUSTED_CLIENT_IP_HEADER` | Recommended: `cf-connecting-ip` (per-visitor rate limits) |
| `SUPABASE_SERVICE_ROLE_KEY` | Admin → Media uploads |
| `TURNSTILE_SECRET_KEY` | When `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is set |
| `RESEND_API_KEY`, `NOTIFICATION_TO_EMAIL`, `NOTIFICATION_FROM_EMAIL` | Optional lead e-mails |

**Non-secret settings in `wrangler.jsonc` (Phase 31.1).** `MONTOLAB_ALLOWED_WRITE_HOSTS`,
`MONTOLAB_STRICT_PRODUCTION`, `MONTOLAB_TRUSTED_CLIENT_IP_HEADER` and `MONTOLAB_CANONICAL_REDIRECT`
are not secrets. They may also go in a `"vars"` block in `wrangler.jsonc`: versioned, and kept on
every deploy. Use only one place per name. If a name exists both in `"vars"` and as a secret,
Cloudflare rejects it ("binding name already in use"), so delete the secret with
`npx wrangler secret delete NAME`. Credentials (`DATABASE_URL`, `AUTH_SECRET`, `*_KEY`, `*_TOKEN`)
must never go in `"vars"`, because that file is committed to git.

`npm run cf:secrets-check` (after `npx wrangler login`) lists what is missing. It reads both the
secrets and `"vars"`, and also reports conflicts. `NEXT_PUBLIC_*` values are build variables and
are never runtime secrets.

### Redirects and cached pages (Phase 31)

- Admin redirects are baked into the middleware at build time from the build snapshot. They are
  refreshed in the background through the Cache API (5 minutes per data centre), so a page
  request never waits for `/api/redirects` or the database. After an Admin redirect change, the
  change applies within about a minute in the data centre where it was saved and within about
  6 minutes everywhere else.
- `open-next.config.ts` serves cached pages from a regional cache (Cache API) in front of R2. The
  tag cache is still checked, so Admin Publish takes effect immediately. Cache interception
  returns cached ISR pages without loading the Next.js server.

**If public pages are slow on a cache miss:** in production, failed database reads are logged as
`[montolab:db] …` and `[montolab:public-read] …` (Worker → Logs), with credentials removed.
Production never falls back to the bundled template content. Next.js keeps serving the last good
page instead.

## Social share cards (Phase 32)

Link previews (WhatsApp, Facebook, LinkedIn, X, Slack) use a branded card per page:
`/og/home.png`, `/og/page/<slug>.png`, `/og/blog/<slug>.png`, `/og/services/<slug>.png`,
`/og/case-studies/<slug>.png`, `/og/p/<slug>.png`.

- **Drawn at deploy, never on the Worker.** `next build` prerenders `/og-render/*` and writes
  each PNG to `public/og/` (git-ignored, emptied at the start of every build). OpenNext uploads
  them as static assets, so Cloudflare serves them without running the Worker. One card costs
  about 200 ms CPU, far above the Workers Free 10 ms limit.
- **A page published after the deploy** has no card yet. `/og/<new>.png` falls through
  (`next.config` afterFiles rewrite) to `/og-render`, which answers with a cheap redirect to
  `/og/home.png`. The next deploy draws the missing card.
- **Image priority:** the page's own "Social share image" (page/post SEO panel), then
  Admin → Brand → Social sharing → "My own image", then the auto card.
- **Card settings** (Admin → Brand → Social sharing): Light/Dark, accent (default = Primary
  button colour), home headline/eyebrow/supporting line, pill, button text, and one card per
  page (on/off). Text and style changes appear after the next deploy. Uploaded images apply
  right after Save.
- **Refresh an old preview:** Facebook Sharing Debugger / LinkedIn Post Inspector ("Scrape
  again"). The `?v=` on og:image changes when the card text changes.
