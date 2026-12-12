# Share-card fonts (Phase 32)

Used only at deploy time by `src/lib/og/render-share-card.tsx` to draw the
link-preview cards (`/og/*.png`). Satori (next/og) cannot read WOFF2, so these
are the WOFF latin subsets of the same families the site uses:

| File | Family | Weight | Source |
|---|---|---|---|
| PlusJakartaSans-latin-700.woff | Plus Jakarta Sans | 700 | Fontsource (Google Fonts) |
| PlusJakartaSans-latin-800.woff | Plus Jakarta Sans | 800 | Fontsource (Google Fonts) |
| Inter-latin-500.woff | Inter | 500 | Fontsource (Google Fonts) |

Licence: SIL Open Font License 1.1 — see `public/fonts/OFL.txt`.
