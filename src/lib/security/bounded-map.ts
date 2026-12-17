/**
 * Phase 46: a hard size cap for process-local Maps (rate-limit buckets, the
 * idempotency cache). Expired entries are cleaned first by the caller; if a
 * flood of unique keys still leaves the Map above `maxSize`, the oldest
 * inserted keys are dropped so memory can never grow without bound.
 *
 * Edge-safe: no Node.js imports.
 */
export function trimMapToSize<K, V>(map: Map<K, V>, maxSize: number): number {
  const limit = Math.max(0, Math.floor(maxSize));
  let removed = 0;
  if (map.size <= limit) return removed;
  for (const key of map.keys()) {
    if (map.size <= limit) break;
    map.delete(key);
    removed++;
  }
  return removed;
}
