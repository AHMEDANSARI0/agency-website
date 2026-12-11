// Cloudflare Workers build config (OpenNext adapter) — https://opennext.js.org/cloudflare
// Used by `npm run build` on Cloudflare Workers Builds (WORKERS_CI=1, see scripts/build.mjs)
// and by `npm run cf:build` / `cf:preview` / `cf:deploy`. Vercel ignores this file.
//
// Montolab publishes from the admin with revalidateTag/revalidatePath:
//   - R2 bucket            -> stores prerendered pages and cached data (ISR).
//                             Created automatically on the first deploy if missing.
//   - Durable Object tags  -> remembers which tags/paths were revalidated (on-demand Publish).
//                             Phase 29: replaces D1. Durable Objects ship with the Worker, so no
//                             database to create and no extra API-token permission
//                             (the default Workers Builds token has no D1 access).
//   - Durable Object queue -> de-duplicates background (time-based) revalidations.
//
// Phase 31 (performance):
//   - Regional cache       -> cached pages/data are served from the Cache API of the visitor's
//                             data centre instead of a round trip to the single-region R2 bucket.
//                             The tag cache is still checked on every hit, so Admin Publish
//                             (revalidateTag / revalidatePath) takes effect immediately.
//   - Cache interception   -> a cached ISR/SSG page is returned without loading the Next.js
//                             server and page code (less CPU, faster cold starts). Headers from
//                             next.config (CSP, security) and the middleware are still applied.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import { withRegionalCache } from "@opennextjs/cloudflare/overrides/incremental-cache/regional-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";
import doShardedTagCache from "@opennextjs/cloudflare/overrides/tag-cache/do-sharded-tag-cache";

const cloudflareConfig = defineCloudflareConfig({
  // Never bypassTagCacheOnCacheHit: without a cache-purge component that would serve
  // pages from before an Admin Publish for up to 30 minutes.
  incrementalCache: withRegionalCache(r2IncrementalCache, { mode: "long-lived", bypassTagCacheOnCacheHit: false }),
  queue: doQueue,
  // Small site: 4 shards; tag lookups cached per region for 5 s to save Durable Object requests.
  tagCache: doShardedTagCache({ baseShardSize: 4, regionalCache: true, regionalCacheTtlSec: 5 }),
  enableCacheInterception: true,
});

export default {
  ...cloudflareConfig,
  // OpenNext must NOT call `npm run build` (that script delegates to OpenNext on Workers Builds).
  buildCommand: "npm run build:next",
};
