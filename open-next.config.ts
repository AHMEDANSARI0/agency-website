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
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";
import doShardedTagCache from "@opennextjs/cloudflare/overrides/tag-cache/do-sharded-tag-cache";

const cloudflareConfig = defineCloudflareConfig({
  incrementalCache: r2IncrementalCache,
  queue: doQueue,
  // Small site: 4 shards; tag lookups cached per region for 5 s to save Durable Object requests.
  tagCache: doShardedTagCache({ baseShardSize: 4, regionalCache: true, regionalCacheTtlSec: 5 }),
});

export default {
  ...cloudflareConfig,
  // OpenNext must NOT call `npm run build` (that script delegates to OpenNext on Workers Builds).
  buildCommand: "npm run build:next",
};
