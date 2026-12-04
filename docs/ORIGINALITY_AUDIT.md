# Montolab Originality, Brand & IP Audit (`Phase 1.3`)

**Audit Date:** November 22, 2026  
**Scope:** Full originality, naming, copywriting, visual asset, structured data, and trademark clearance review across `src/`, `public/`, `supabase/migrations/`, `scripts/`, and `tests/`.

---

## 1. Executive Summary

All template/reference naming (`neuros`, `soale`, `omniflow`), runtime rebrand workarounds (`src/lib/brand-rebrand.ts` / `normalizeMontolabDeep`), unverified statistics, placeholder partner wordmarks, stock team portraits, and reference editorial copy have been eliminated from the active codebase and replaced with original **Montolab** B2B workflow architecture naming, copy, and procedurally generated geometric artwork.

---

## 2. Item-by-Item Replacement Ledger

| Category | Previous State (Baseline `e228a17`) | Phase 1 Replacement | Status |
| :--- | :--- | :--- | :--- |
| **Runtime Brand Filter** | `src/lib/brand-rebrand.ts` (`normalizeMontolabDeep`) rewrote `"OmniFlow"` strings on every read | Deleted `src/lib/brand-rebrand.ts`; cleaned `seed-data.ts`, `home-defaults.ts`, `inner-page-defaults.ts`, and added idempotent JSONB SQL migration `20261203120000_0007_montolab_brand_migration.sql` | **Replaced** |
| **Component & File Naming** | `Neuros*`, `Soale*`, `neuros-*.css`, `ui/soale/*`, `sections/soale/*`, `sections/neuros/*` | Renamed via `git mv` to `WaveText`, `HomeSections`, `HomeSectionControls`, `home-defaults`, `ui/mt/*`, `sections/mt/*`, `styles/home-*.css`, `styles/mt-*.css` | **Replaced** |
| **CSS Tokens & Selectors** | `.neuros-*`, `.soale-*`, `--neuros-*`, `--of-*`, `data-neuros-palette`, `data-neuros-parallax` | Standardized to `.mt-*`, `--mt-ed-*`, `--mt-*`, `data-mt-palette`, `data-mt-parallax` | **Replaced** |
| **Environment & Session** | `OMNIFLOW_*` env vars, `__Host-omniflow_session`, `omniflow-agency-platform` | Standardized to `MONTOLAB_*` (with one-time deprecation warning fallback in `src/lib/env-compat.ts`), `__Host-montolab_session`, and `montolab-platform` | **Replaced** |
| **Partner / Logo Strip** | 6 placeholder client logos (`logoipsum` / `Logique` / `fabrik` / `nextmove` / `Duolabs` / `offmax`) | Replaced with 6 transparent architectural capability badges (`CRM PIPELINES`, `SOP HELPDESK`, `WEBHOOK SYNC`, `APPROVAL GATES`, `AUDIT LOGGING`, `FULL HANDOVER`) — zero fake client logos | **Replaced** |
| **Hero & Intro Copy** | Reference template headings (*"Taming the complexities of neural networks for modern enterprises"*, *"2,000 companies..."*, *"150K Active users"*, *"1K+ Realized projects"*) | Rewritten as original Montolab B2B workflow engineering copy (*"Replacing fragile manual handoffs with deterministic workflow architecture"*, `100%` client-owned credentials & SOPs, `4` structured delivery phases) | **Replaced** |
| **Capability Icons** | Reference geometric SVGs | Rebuilt with 4 original workflow engineering vector glyphs (`RoutingMatrix`, `KnowledgeShield`, `WebhookBridge`, `AuditPulse`) | **Replaced** |
| **Team Roster & Portraits** | 5 hardcoded fictional team fallback personas + `public/images/neuros-team-1..5.jpg` | Removed all 5 stock team JPEGs and fictional personas; `HomeTeamPreview` and `/team` render **only** verified published DB records (seeded solely with Founder **Ahmed Ansari**, using clean `AA` monogram fallback when `avatarUrl` is null, and hiding the section cleanly if empty) | **Replaced** |
| **Editorial Artwork** | `public/images/neuros-*.jpg` (9 files) and `public/images/omniflow-automation-abstract.jpg` | Deleted all 10 files via `git rm`; generated 4 original first-party procedural geometric JPEGs in `public/images/`: `mt-architect-grid.jpg`, `mt-ribbon-flow.jpg`, `mt-systems-core.jpg`, `mt-workflow-tubes.jpg` | **Replaced** |
| **Testimonials & Ratings** | Verified zero fabricated quotes or `AggregateRating` schemas | Kept `testimonials: []` in `seed-data.ts` and verified zero `AggregateRating` / `Review` JSON-LD schemas across `src/` | **Verified Clean** |

---

## 3. Immutable Historical SQL Migration Note

- `supabase/migrations/0001_omniflow_schema.sql` is intentionally preserved untouched as an immutable historical schema migration because deployed PostgreSQL databases track applied versions in `public.schema_migrations` (`'0001_omniflow_schema'`).
- Live database content normalization is performed non-destructively by `supabase/migrations/20261203120000_0007_montolab_brand_migration.sql`.

---

## 4. Owner Asset Checklist (Optional Future Custom Media)

All public pages currently render cleanly with zero broken images using Montolab's procedural geometric artwork and monogram avatars. When ready, the founder may optionally upload custom brand media via **Admin -> Media / Brand / CMS**:

1. **Founder Portrait (`Ahmed Ansari`):** Upload a real high-resolution portrait in `Admin -> CMS -> Team` (replaces the clean `AA` architectural monogram fallback).
2. **Custom Brand Wordmark / OpenGraph Card:** Optional custom SVG wordmark or bespoke `1200x630` social share image via `Admin -> Brand Assets`.
3. **Verified Client Case Study Screenshots / Authorised Quotes:** Add via `Admin -> CMS -> Case Studies` / `Testimonials` only after written client authorization.

---

## 5. Trademark Clearance Note ("Montolab")

Before commercial advertising spend or corporate registration expansion, the business owner should run a formal trademark clearance check for **"Montolab"** in **Nice Classes 35 & 42** (business workflow consulting, SaaS/software systems integration, and AI automation engineering) across target jurisdictions:

- **United States:** USPTO TESS / Trademark Search (`https://tmsearch.uspto.gov`)
- **United Kingdom:** UKIPO Trade Mark Search (`https://trademarks.ipo.gov.uk`)
- **European Union:** EUIPO eSearch plus (`https://euipo.europa.eu/eSearch/`)
- **Pakistan:** IPO-Pakistan Trade Marks Registry (`https://ipo.gov.pk`)
