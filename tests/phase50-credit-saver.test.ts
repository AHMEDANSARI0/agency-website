import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { revalidateTag } from "next/cache";
import { db } from "@/lib/database";
import { GET as redirectsGet } from "@/app/api/redirects/route";
import { REDIRECTS_CDN_HEADERS, REDIRECTS_CDN_TAG } from "@/lib/cache/redirects-cdn";

vi.mock("next/cache", async (loadOriginal) => {
  const actual = await loadOriginal<typeof import("next/cache")>();
  return { ...actual, revalidateTag: vi.fn(), revalidatePath: vi.fn() };
});
vi.mock("@/lib/cache/cdn-revalidate", async (loadOriginal) => {
  const actual = await loadOriginal<typeof import("@/lib/cache/cdn-revalidate")>();
  return { ...actual, scheduleCdnPurge: vi.fn() };
});

beforeEach(() => vi.mocked(revalidateTag).mockClear());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("Phase 50 — /api/redirects is kept by Netlify's CDN, not re-run per edge server", () => {
  it("a good answer: one shared Netlify CDN copy tagged 'redirects', browsers still never cache", async () => {
    vi.spyOn(db, "listRedirects").mockResolvedValue([
      { id: "r1", sourcePath: "/old", destinationPath: "/new", permanent: true, isActive: true } as never,
    ]);
    const res = await redirectsGet();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store, max-age=0");
    expect(res.headers.get("netlify-cdn-cache-control")).toBe("public, s-maxage=3600, durable");
    expect(res.headers.get("netlify-cache-tag")).toBe("redirects");
    expect(await res.json()).toEqual({ rules: [{ sourcePath: "/old", destinationPath: "/new", permanent: true }] });
  });

  it("an error is never cached by the CDN", async () => {
    vi.spyOn(db, "listRedirects").mockRejectedValue(new Error("db down"));
    const res = await redirectsGet();
    expect(res.status).toBe(503);
    expect(res.headers.get("netlify-cdn-cache-control")).toBeNull();
    expect(res.headers.get("netlify-cache-tag")).toBeNull();
  });

  it("saving or deleting a redirect revalidates the same tag (the Netlify runtime purges it)", async () => {
    expect(REDIRECTS_CDN_TAG).toBe("redirects");
    expect(REDIRECTS_CDN_HEADERS["Netlify-Cache-Tag"]).toBe(REDIRECTS_CDN_TAG);
    vi.stubEnv("VITEST", "");
    vi.stubEnv("NODE_ENV", "development");
    const saved = await db.upsertRedirect({
      id: "redir_phase50",
      sourcePath: "/phase50-old",
      destinationPath: "/contact",
      permanent: true,
      isActive: true,
    } as never);
    expect(vi.mocked(revalidateTag).mock.calls.map((c) => c[0])).toContain(REDIRECTS_CDN_TAG);
    vi.mocked(revalidateTag).mockClear();
    await db.deleteRedirect(saved.id);
    expect(vi.mocked(revalidateTag).mock.calls.map((c) => c[0])).toContain(REDIRECTS_CDN_TAG);
  });
});
