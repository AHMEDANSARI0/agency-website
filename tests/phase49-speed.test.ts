import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { revalidatePath, revalidateTag } from "next/cache";
import { scheduleCdnPurge } from "@/lib/cache/cdn-revalidate";
import { clearPgMemoryCaches, forgetPgKvBundle, invalidatePgKvBundle, resetCachedSqlClient } from "@/lib/database/runtime";
import { db } from "@/lib/database";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";
import { databaseRegionFromUrl, median, regionLabel, serverRegion, speedVerdict } from "@/features/system/speed-check";

vi.mock("next/cache", async (loadOriginal) => {
  const actual = await loadOriginal<typeof import("next/cache")>();
  return { ...actual, revalidateTag: vi.fn(), revalidatePath: vi.fn() };
});
vi.mock("@/lib/cache/cdn-revalidate", async (loadOriginal) => {
  const actual = await loadOriginal<typeof import("@/lib/cache/cdn-revalidate")>();
  return { ...actual, scheduleCdnPurge: vi.fn() };
});

const purge = () => vi.mocked(scheduleCdnPurge);
const anyRevalidate = () => vi.mocked(revalidateTag).mock.calls.length + vi.mocked(revalidatePath).mock.calls.length;

/** safeRevalidateNextCache is a no-op under vitest; act like a real server (local-snapshot database). */
function actLikeProduction() {
  vi.stubEnv("VITEST", "");
  vi.stubEnv("NODE_ENV", "development");
}

beforeEach(() => {
  purge().mockClear();
  vi.mocked(revalidateTag).mockClear();
  vi.mocked(revalidatePath).mockClear();
});
afterEach(() => vi.unstubAllEnvs());

describe("Phase 49 — a cold start / new connection never empties the CDN", () => {
  it("resetCachedSqlClient (every new database connection) does not purge or revalidate", () => {
    actLikeProduction();
    resetCachedSqlClient();
    clearPgMemoryCaches();
    forgetPgKvBundle();
    expect(purge()).not.toHaveBeenCalled();
    expect(anyRevalidate()).toBe(0);
  });

  it("a real live save still revalidates and purges (control)", () => {
    actLikeProduction();
    invalidatePgKvBundle();
    expect(purge()).toHaveBeenCalledTimes(1);
    expect(anyRevalidate()).toBeGreaterThan(0);
  });

  it("read paths and draft saves use the memory-only clear", () => {
    const src = (f: string) => readFileSync(path.join(process.cwd(), "src/lib/database/repositories", f), "utf8");
    const body = (code: string, name: string) => {
      const start = code.indexOf(`  async ${name}(`);
      expect(start, name).toBeGreaterThan(-1);
      const end = code.indexOf("\n  async ", start + 10);
      return code.slice(start, end === -1 ? undefined : end);
    };
    const config = src("config-repository.ts");
    for (const name of ["getSiteSettings", "getThemeConfig", "getBrandAssets", "saveSiteSettingsDraft", "saveCardMotionDraft", "saveBrandAssetsDraft"]) {
      expect(body(config, name), name).not.toContain("invalidatePg");
    }
    for (const name of ["saveSiteSettings", "saveThemeConfig", "saveBrandAssets"]) {
      expect(body(config, name), name).toContain("invalidatePgKvBundle()");
    }
    expect(body(src("catalog-repository.ts"), "getServicePillars")).not.toContain("invalidatePg");
    const runtime = readFileSync(path.join(process.cwd(), "src/lib/database/runtime.ts"), "utf8");
    const reset = runtime.slice(runtime.indexOf("export function resetCachedSqlClient"), runtime.indexOf("export function getPostgresClient"));
    expect(reset).not.toMatch(/invalidatePg|safeRevalidateNextCache|scheduleCdnPurge/);
  });

  it("a builder draft save does not purge; a live change does", async () => {
    const seed = createInitialSeedSnapshot();
    const base = structuredClone(seed.pages.find((p) => p.slug === "about") ?? seed.pages[0]);
    await db.savePage(base);
    const stored = (await db.getPageBySlug(base.slug))!;

    actLikeProduction();
    purge().mockClear();
    await db.savePage({ ...stored, draftSections: [], draftSeo: { ...stored.draftSeo, seoTitle: "Draft only" } });
    expect(purge()).not.toHaveBeenCalled();

    const live = (await db.getPageBySlug(base.slug))!;
    await db.savePage({ ...live, title: `${live.title} (new)` });
    expect(purge()).toHaveBeenCalled();
  });
});

describe("Phase 49 — Diagnostics speed check", () => {
  it("reads only the region from a Supabase pooler URL", () => {
    expect(databaseRegionFromUrl("postgresql://postgres.abc:secret@aws-0-ap-south-1.pooler.supabase.com:6543/postgres")).toBe("ap-south-1");
    expect(databaseRegionFromUrl("postgresql://u:p@aws-1-us-east-2.pooler.supabase.com:5432/postgres")).toBe("us-east-2");
    expect(databaseRegionFromUrl("postgresql://u:p@db.abc.supabase.co:5432/postgres")).toBeNull();
    expect(databaseRegionFromUrl("not a url")).toBeNull();
    expect(databaseRegionFromUrl(undefined)).toBeNull();
  });

  it("reads the server region and names it", () => {
    expect(serverRegion({ AWS_REGION: "us-east-2" })).toBe("us-east-2");
    expect(serverRegion({})).toBeNull();
    expect(serverRegion({ AWS_REGION: "weird value" })).toBeNull();
    expect(regionLabel("ap-south-1")).toContain("Mumbai");
    expect(regionLabel(null)).toBe("unknown");
    expect(median([9, 1, 5])).toBe(5);
    expect(median([1, 2, 3, 4])).toBe(3);
  });

  it("passes when close, warns with a region fix when far", () => {
    expect(speedVerdict({ roundTripMs: 4, connectMs: 30, server: "us-east-1", database: "us-east-1" }).status).toBe("pass");
    const far = speedVerdict({ roundTripMs: 220, connectMs: 900, server: "us-east-2", database: "ap-south-1" });
    expect(far.status).toBe("warn");
    expect(far.detail).toContain("Mumbai");
    expect(far.fix).toContain("Functions → Region");
    expect(far.fix).toContain("ap-south-1");
    const same = speedVerdict({ roundTripMs: 90, connectMs: 300, server: "us-east-1", database: "us-east-1" });
    expect(same.fix).toContain("pooler");
  });
});
