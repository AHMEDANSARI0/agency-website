// Cloudflare Workers build config (OpenNext adapter) — https://opennext.js.org/cloudflare
// Used only by `npm run cf:build` / `cf:preview` / `cf:deploy`; Vercel ignores this file.
//
// Montolab publishes from the admin with revalidateTag/revalidatePath, so it uses the
// documented "small site using revalidation" setup:
//   - R2 bucket   -> stores prerendered pages and cached data (ISR)
//   - D1 database -> remembers which tags/paths were revalidated (on-demand Publish)
//   - Durable Object queue -> de-duplicates background (time-based) revalidations
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";
import d1NextTagCache from "@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache";

export default defineCloudflareConfig({
  incrementalCache: r2IncrementalCache,
  queue: doQueue,
  tagCache: d1NextTagCache,
});
