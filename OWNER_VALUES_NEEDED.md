# Owner Values Needed Before Launch

The public site ships with three owner placeholders. Until they are filled, visitors see
literal tokens such as `{{CONTACT_EMAIL}}`, and `npm run launch:check` reports
`placeholder` failures on every affected page.

| Placeholder | Where it appears | What to enter |
|---|---|---|
| `{{CONTACT_EMAIL}}` | Footer, contact page, JSON-LD organisation data | A monitored public inbox, e.g. `hello@your-domain.com` |
| `{{PRICE_FROM}}` | Pricing page, pricing packages, status banner | Starting price **with currency**, e.g. `$2,500` or `USD 2,500` |
| Founder photo | Team page, home team preview | An `https://` image URL or an uploaded image (JPEG/PNG/WebP) |

## Where to fill them (recommended)

1. Sign in to `/admin`.
2. Open **Menus, Footer & 404** (`/admin/settings`) → **Business details**.
3. Expand **Owner launch information**, enter the three values, then **Publish**.
4. Make sure a team member is marked as the published founder in **Content Studio** (`/admin/cms`).

Saved Admin values always take priority and are stored in the database.

## Environment fallbacks (optional)

If the admin console is not ready yet, the same values can be supplied as Vercel environment
variables (Production). They are used only while the Admin values are empty:

- `OWNER_CONTACT_EMAIL`
- `OWNER_PRICE_FROM`
- `OWNER_FOUNDER_PHOTO_URL`

These are public values — never put passwords or API keys in them. In a local `.env*` file write a
dollar sign as `\$` (`\$2,500`), otherwise it is treated as a variable; the Vercel UI needs no escaping. Redeploy after changing
them, because static pages are generated at build time.

## Verify

```bash
npm run launch:check -- --url https://your-domain.com
```

The run must report no `placeholder` failures. Note: `scripts/preflight-check.mjs` scans the seed
templates in `src/lib/database/seed-data.ts`, which intentionally keep their `{{TOKENS}}`; in
production mode that is only a warning — the live check above is the source of truth.
