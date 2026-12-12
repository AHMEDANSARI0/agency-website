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
| `NEXT_PUBLIC_SITE_URL` | `https://montolab.com` (the address visitors use) |
| `MONTOLAB_ALLOWED_WRITE_HOSTS` | Optional on Netlify: the primary domain and `<site>.netlify.app` are trusted automatically. Add extra addresses, e.g. `www.montolab.com` |
| `MONTOLAB_TRUSTED_CLIENT_IP_HEADER` | `x-nf-client-connection-ip` (set by Netlify's CDN). Keep `cf-connecting-ip` only if Cloudflare still proxies (orange cloud) in front of Netlify |
| `SUPABASE_SERVICE_ROLE_KEY`, `TURNSTILE_SECRET_KEY`, … | Same as before — secrets |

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
