# Netlify deployment (Phase 33)

Netlify builds the project with its Next.js adapter (`@netlify/plugin-nextjs`, added automatically).
Build command `npm run build` (runs the build snapshot + `next build`; the Cloudflare/OpenNext path only
runs when `WORKERS_CI=1`). Publish directory `.next`. Node 22.

## Environment variables (Site configuration → Environment variables)

Set them in the **Netlify UI** with a scope that includes **Functions** (or "All scopes").
Variables written in `netlify.toml` are **not** available to the server at runtime.
After adding or changing a variable, **trigger a new deploy** (Deploys → Trigger deploy → Deploy site):
a running deploy keeps the values it was built with.

| Variable | Value on Netlify |
|---|---|
| `DATABASE_URL` | Supabase pooler (6543, `?pgbouncer=true`) — secret |
| `AUTH_SECRET` | 32+ random characters — secret |
| `NEXT_PUBLIC_SITE_URL` | `https://www.montolab.com` (the canonical address; the apex redirects to it) |
| `MONTOLAB_ALLOWED_WRITE_HOSTS` | Optional on Netlify: the primary domain and `<site>.netlify.app` are trusted automatically. Add extra addresses, e.g. `www.montolab.com` |
| `MONTOLAB_TRUSTED_CLIENT_IP_HEADER` | `x-nf-client-connection-ip` (set by Netlify's CDN). Keep `cf-connecting-ip` only if Cloudflare still proxies (orange cloud) in front of Netlify |
| `SUPABASE_SERVICE_ROLE_KEY`, `TURNSTILE_SECRET_KEY`, … | Same as before — secrets |
| `INDEXNOW_KEY` | Optional: 8–128 letters/digits/dashes. Turns on IndexNow pings (see *Sitemap and IndexNow*) |
| `SITEMAP_MONITOR_SECRET` | Optional: 32+ random characters. Turns on the weekly sitemap monitor (see *Search Console and weekly sitemap monitor*) |

Not needed on Netlify: `MONTOLAB_HYPERDRIVE_ID`, `WORKERS_CI`, `wrangler.jsonc` (ignored).

## "Cross-origin request rejected" on Admin login

The Admin only accepts writes from a page on the same HTTPS address that the server trusts.
Since Phase 33 the login message names the address, e.g.
`this address (montolab-site.netlify.app) is not in MONTOLAB_ALLOWED_WRITE_HOSTS`.

1. Open the Admin on the primary domain or on `<site>.netlify.app` (both trusted automatically).
   Any other address (`www.`, deploy previews `deploy-preview-3--site.netlify.app`, branch deploys)
   must be added to `MONTOLAB_ALLOWED_WRITE_HOSTS` (comma-separated, no paths, no `*`).
2. The variable must be in the Netlify UI with the Functions scope, not in `netlify.toml`.
3. Redeploy after changing it.
4. Phase 33.1: Netlify's Next.js adapter may pass the request on without a `Host` header. A browser
   request that says `Sec-Fetch-Site: same-origin` from a trusted HTTPS address is then accepted; any other
   rejection now shows its code on the login screen, e.g. `(ORIGIN_ORIGIN_HOST_MISMATCH)`.
5. Netlify → Logs → Functions shows `[admin-origin] write rejected: reason=… host=…` for each rejection.

`MONTOLAB_CANONICAL_REDIRECT=true` sends every other host to `NEXT_PUBLIC_SITE_URL`. While the DNS of
montolab.com still points to the old host, set `NEXT_PUBLIC_SITE_URL` to the address you actually test on
(or turn the redirect off) so you are not bounced back to the old deployment.

**Phase 40 — one canonical host (A10).** With `NEXT_PUBLIC_SITE_URL=https://www.montolab.com`:
- `https://montolab.com/*` → `https://www.montolab.com/*` is Netlify's own domain redirect (one 301).
  `http://montolab.com` first goes to `https://montolab.com` (Netlify forces HTTPS on the same host), then to www.
- `https://<site>.netlify.app/*` → one 301 to `https://www.montolab.com/*` (path + query kept).
- Deploy previews / branch deploys (`…--<site>.netlify.app`) stay usable for testing but send
  `X-Robots-Tag: noindex, nofollow`, so Google never indexes a copy.
- If Netlify's primary domain (`URL`) is the www/apex twin of `NEXT_PUBLIC_SITE_URL`, Netlify's primary
  wins, so the site can never loop against Netlify's own redirect.
- Check it: `npm run launch:check -- --url https://www.montolab.com --alias https://<site>.netlify.app`.

## Publish → index check (Phase 42)

`npm run index:check -- --url https://www.montolab.com` checks what Google sees. It is **read-only** (GET requests only):

- robots.txt allows crawling and its `Sitemap:` line points to the site origin;
- the sitemap lists only `https://www.montolab.com` URLs, with no duplicates and no query strings;
- **every** sitemap URL answers 200 directly (no redirect), has a canonical link to itself, and is `index, follow` (no noindex/nofollow in the robots meta, googlebot meta or `X-Robots-Tag`).

The report is saved to `reports/index-check.json`. Exit code: 0 OK, 1 problems found, 2 could not run.

### Full flow (owner opt-in: `--write`)

```
MONTOLAB_ADMIN_EMAIL=you@example.com MONTOLAB_ADMIN_PASSWORD=... npm run index:check -- --url https://www.montolab.com --write
```

On Windows PowerShell, set the variables first: `$env:MONTOLAB_ADMIN_EMAIL="..."; $env:MONTOLAB_ADMIN_PASSWORD="..."`.

This creates a temporary page `/index-check-<date>` and checks the page and the sitemap after each step:

1. Draft: 404, not in the sitemap.
2. Publish: 200, self-canonical, index,follow, in the sitemap.
3. Noindex: noindex, out of the sitemap.
4. Unpublish: 404, out of the sitemap.
5. Delete: 404.

The page is always deleted at the end, even when a step fails. Add `--include-blog` to run the same flow with a temporary blog post. Note that a temporary blog post appears in `/blog` and the RSS feed for a few seconds.

- **Never** pass the password as an argument. Instead of the email and password you can set `MONTOLAB_ADMIN_COOKIE` (the value of the `__Host-montolab_session` cookie).
- To test a local production build: `npm run build && npm start`, then run `npm run index:check -- --url https://www.montolab.com --connect http://127.0.0.1:3000 --write`. Alternatively, set `INDEX_FLOW_URL=http://127.0.0.1:3000` (plus `INDEX_FLOW_SITE=https://www.montolab.com`) and run `npx vitest run tests/phase42-publish-index-live.test.ts`.

## Sitemap and IndexNow (Phase 43)

**Sitemap rules (`/sitemap.xml`).** It lists only live pages that may be indexed:
- No drafts, no future scheduled items, no `noindex` pages, no pages whose canonical points elsewhere.
- List pages (`/services`, `/case-studies`, `/blog`, `/faq`, `/team`) are left out while they have no published items. An empty list page is thin content.
- `lastmod` is the time the **live** content last changed. Saving a draft does not change it, and neither does re-saving the same content.
- Every Admin publish or unpublish refreshes the sitemap at once. Scheduled pages appear at their scheduled time.

**IndexNow (optional; for Bing, Yandex, Seznam and Naver, not Google).**
1. Make a key: `node -e "console.log(require('crypto').randomUUID())"`.
2. In Netlify → Environment variables, add `INDEXNOW_KEY` with that value (scope: Production), then redeploy.
3. Check that `https://www.montolab.com/<key>.txt` shows the key.
4. Publish, update, unpublish or delete a page, article, case study or service. After the save, the site sends that URL to `api.indexnow.org`. This only happens on the production host `www.montolab.com`; previews and `*.netlify.app` never send. URLs are de-duplicated (60 s) and rate-limited. Each attempt appears in Admin → Audit log as `seo.indexnow_sent` or `seo.indexnow_failed`.
5. Optional: in Bing Webmaster Tools → IndexNow you can see the URLs that were received.

**Cloudflare Crawler Hints.** This setting only works when Cloudflare proxies the site (orange cloud). Montolab DNS is grey cloud (Netlify serves directly), so leave Crawler Hints **off** and use `INDEXNOW_KEY` instead. Turning both on would send duplicate pings.

**Google.** Google does not use IndexNow. For a new important page, use Search Console → URL Inspection → *Request indexing*. The sitemap is in Search Console → Sitemaps. Do **not** use the Google Indexing API for normal pages; it is only for job postings and livestreams.

## Search Console and weekly sitemap monitor (Phase 44)

**Verify the site in Google Search Console.** Best: a *Domain property* for `montolab.com`, verified with a DNS TXT record at your DNS provider (Cloudflare → DNS → add TXT on `@`). That covers `www`, the bare domain, http and https. If you prefer a *URL-prefix property* for `https://www.montolab.com/`, paste the HTML-tag token in Admin → SEO → *Search Console & Indexing* → Verification. The meta tag is added to every page after saving (Bing: `msvalidate.01` the same way). Then submit `https://www.montolab.com/sitemap.xml` in Search Console → Sitemaps. Bing Webmaster Tools can import the site from Search Console.

**After publishing an important page**, the Admin shows the public URL with a *Copy URL* button and the steps for Search Console → URL Inspection → *Request indexing*. This step is manual and optional; the sitemap already lists the page.

**Weekly sitemap monitor.**
1. Make a secret: `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`.
2. Netlify → Environment variables: add `SITEMAP_MONITOR_SECRET` (all scopes, so the scheduled function can read it). Keep `NEXT_PUBLIC_SITE_URL=https://www.montolab.com`. Redeploy.
3. Netlify → Functions should list `sitemap-monitor-weekly` (schedule `@weekly`, Sunday 00:00 UTC). Scheduled functions run on the published production deploy only.
4. Each run reads `/robots.txt` and `/sitemap.xml` and checks every URL with GET requests only (HTTP 200 without redirect, HTML, self-canonical, no noindex/nofollow). The result appears in Admin → *Live site report* → *Sitemap monitor*. The report warns when the last run is older than 7 days.
5. *Run now* in the same panel runs a check immediately (about 8 seconds per run; a large sitemap continues on the next run).

