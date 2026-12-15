import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ROOT = path.resolve(__dirname, "..");
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

describe("Phase 38.3 — local JSON database survives Windows file locks", () => {
  let dir = "";
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "p383-"));
    vi.stubEnv("MONTOLAB_LOCAL_DB_PATH", path.join(dir, "db.json"));
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("NODE_ENV", "test");
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  function lockedRename(failures: number, code = "EPERM") {
    const real = fs.renameSync.bind(fs);
    let left = failures;
    return vi.spyOn(fs, "renameSync").mockImplementation((from, to) => {
      if (left > 0) {
        left -= 1;
        throw Object.assign(new Error(`${code}: operation not permitted, rename`), { code });
      }
      return real(from, to);
    });
  }

  it("a rename refused a few times (antivirus / another reader) still saves the change", async () => {
    const { readLocalSnapshot, writeLocalSnapshot } = await import("@/lib/database/local-snapshot");
    const snap = readLocalSnapshot();
    const spy = lockedRename(3);
    snap.auditLogs.unshift({ id: "aud_test", actorId: "u", actorEmail: "a@b.c", actorRole: "SUPER_ADMIN", action: "leads.export_csv", entityType: "lead", summary: "x", createdAt: new Date().toISOString() });
    writeLocalSnapshot(snap);
    expect(spy).toHaveBeenCalledTimes(4);
    const onDisk = JSON.parse(fs.readFileSync(path.join(dir, "db.json"), "utf8"));
    expect(onDisk.auditLogs[0].action).toBe("leads.export_csv");
    expect(fs.readdirSync(dir).filter((f) => f.endsWith(".tmp"))).toEqual([]);
  });

  it("a rename that never succeeds falls back to writing the file in place (no lost update)", async () => {
    const { readLocalSnapshot, writeLocalSnapshot } = await import("@/lib/database/local-snapshot");
    const snap = readLocalSnapshot();
    lockedRename(100, "EBUSY");
    snap.auditLogs.unshift({ id: "aud_test2", actorId: "u", actorEmail: "a@b.c", actorRole: "SUPER_ADMIN", action: "role_policy.updated", entityType: "policy", summary: "y", createdAt: new Date().toISOString() });
    writeLocalSnapshot(snap);
    vi.restoreAllMocks();
    const onDisk = JSON.parse(fs.readFileSync(path.join(dir, "db.json"), "utf8"));
    expect(onDisk.auditLogs[0].action).toBe("role_policy.updated");
    expect(fs.readdirSync(dir).filter((f) => f.endsWith(".tmp"))).toEqual([]);
    // A fresh read (as the next request does) sees the change.
    expect(readLocalSnapshot().auditLogs[0].id).toBe("aud_test2");
  });
});

describe("Phase 38.3 — Cloudflare Turnstile is wired into every public form", () => {
  it("contact forms and the footer subscribe show the widget; the APIs verify the token server-side", () => {
    for (const form of [
      "src/components/sections/SimpleContactForm.tsx",
      "src/components/sections/neural/NeuralContactForm.tsx",
      "src/components/layout/FooterSubscribeForm.tsx",
    ]) {
      expect(read(form)).toContain("<TurnstileWidget");
    }
    expect(read("src/app/api/leads/route.ts")).toContain("verifyTurnstileToken(readTurnstileToken(rawBody)");
    expect(read("src/app/api/subscribe/route.ts")).toContain("verifyTurnstileToken(readTurnstileToken(body)");
  });

  it("switches on only with both keys and then fails closed", async () => {
    const { verifyTurnstileToken, isTurnstileEnabled } = await import("@/lib/security/turnstile");
    expect(isTurnstileEnabled({})).toBe(false);
    expect(isTurnstileEnabled({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA" })).toBe(false);
    const env = { NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA", TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA" };
    expect(isTurnstileEnabled(env)).toBe(true);
    const missing = await verifyTurnstileToken("", { env });
    expect(missing.ok).toBe(false);
    const rejected = await verifyTurnstileToken("bad-token", {
      env,
      fetchImpl: (async () => new Response(JSON.stringify({ success: false, "error-codes": ["invalid-input-response"] }), { status: 200 })) as typeof fetch,
    });
    expect(rejected.ok).toBe(false);
    const passed = await verifyTurnstileToken("good-token", {
      env,
      fetchImpl: (async () => new Response(JSON.stringify({ success: true }), { status: 200 })) as typeof fetch,
    });
    expect(passed).toEqual({ ok: true, skipped: false });
  });
});
