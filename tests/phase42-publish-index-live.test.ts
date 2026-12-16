/**
 * Phase 42 (C1) — the full publish -> index flow against a REAL server
 * (production build + Postgres). Skipped unless INDEX_FLOW_URL is set, so the
 * normal `npm run test` never touches a server.
 *
 *   npm run build && npm start                     (local production build + DATABASE_URL)
 *   INDEX_FLOW_URL=http://127.0.0.1:3000 \
 *   INDEX_FLOW_SITE=https://www.montolab.com \      (optional: the public origin the build renders)
 *   MONTOLAB_ADMIN_EMAIL=... MONTOLAB_ADMIN_PASSWORD=... \
 *   npx vitest run tests/phase42-publish-index-live.test.ts
 *
 * It creates a temporary page + blog post, publishes, sets noindex, unpublishes
 * and deletes them, checking the page and the sitemap after every step.
 */
import { describe, expect, it } from "vitest";
import { adminSession, httpRequest, runPublishFlow, runReadOnlyAudit } from "../scripts/index-check.mjs";

const connect = process.env.INDEX_FLOW_URL || "";
const origin = process.env.INDEX_FLOW_SITE || connect;
const request = (url: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}) =>
  httpRequest(url, { ...init, connect: connect && origin !== connect ? connect : undefined });

describe.skipIf(!connect)("Phase 42 — publish -> index on a real production build", () => {
  it("every sitemap URL is indexable (read-only)", async () => {
    const out = await runReadOnlyAudit({ origin, request });
    expect(out.pages.length).toBeGreaterThan(0);
    expect(out.findings.filter((f) => f.level === "error")).toEqual([]);
  }, 120_000);

  it("create -> publish -> noindex -> unpublish -> delete shows up in the page and the sitemap", async () => {
    const cookie = await adminSession({
      origin,
      request,
      email: process.env.MONTOLAB_ADMIN_EMAIL,
      password: process.env.MONTOLAB_ADMIN_PASSWORD,
      cookie: process.env.MONTOLAB_ADMIN_COOKIE,
    });
    const out = await runPublishFlow({ origin, request, cookie, includeBlog: true, waitSeconds: 30 });
    expect(out.findings).toEqual([]);
    expect(out.steps.length).toBe(16);
    expect(out.steps.every((s) => s.ok)).toBe(true);
  }, 300_000);
});
