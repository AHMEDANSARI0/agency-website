import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/database";
import { POST as subscribe } from "@/app/api/subscribe/route";
import { POST as leads } from "@/app/api/leads/route";
import {
  TURNSTILE_VERIFY_URL,
  isTurnstileEnabled,
  readTurnstileToken,
  stripTurnstileFields,
  verifyTurnstileToken,
} from "@/lib/security/turnstile";
import { TURNSTILE_ORIGIN, buildPublicContentSecurityPolicy } from "@/lib/security/public-csp";
import { detectSocialPlatform, normalizeSocialUrl, sanitizeSocialLinks } from "@/features/admin/footer-social";
import { sanitizeFooterExtras } from "@/features/admin/footer-extra";
import { resolveFooterConfig } from "@/features/admin/footer-style-defaults";
import { Footer } from "@/components/layout/Footer";
import { FooterStyleEditor } from "@/features/admin/FooterStyleEditor";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";

delete process.env.DATABASE_URL;
const seed = createInitialSeedSnapshot();
const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const KEYS = { NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA", TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA" };
const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
let ipCounter = 0;
const post = (p: string, body: unknown) =>
  new Request(`http://localhost:3000${p}`, {
    method: "POST",
    headers: {
      host: "localhost:3000",
      origin: "http://localhost:3000",
      "content-type": "application/json",
      "x-forwarded-for": `203.0.113.${++ipCounter}`,
    },
    body: JSON.stringify(body),
  });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Phase 24 — Turnstile verification (env-gated)", () => {
  it("is off and passes through when the keys are not set", async () => {
    const fetchImpl = vi.fn();
    expect(isTurnstileEnabled({})).toBe(false);
    expect(isTurnstileEnabled({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: "x" })).toBe(false);
    expect(await verifyTurnstileToken("", { env: {}, fetchImpl })).toEqual({ ok: true, skipped: true });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("accepts a valid token and posts secret, response and remote IP to siteverify", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ success: true }));
    const result = await verifyTurnstileToken("good-token", { env: KEYS, fetchImpl, remoteIp: "198.51.100.7" });
    expect(result).toEqual({ ok: true, skipped: false });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe(TURNSTILE_VERIFY_URL);
    const sent = new URLSearchParams(init.body as string);
    expect(sent.get("secret")).toBe(KEYS.TURNSTILE_SECRET_KEY);
    expect(sent.get("response")).toBe("good-token");
    expect(sent.get("remoteip")).toBe("198.51.100.7");
  });

  it("fails closed with 400 for a missing or invalid token", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ success: false, "error-codes": ["invalid-input-response"] }));
    expect(await verifyTurnstileToken("", { env: KEYS, fetchImpl })).toMatchObject({ ok: false, status: 400, code: "TURNSTILE_MISSING" });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(await verifyTurnstileToken("bad", { env: KEYS, fetchImpl })).toMatchObject({ ok: false, status: 400, code: "TURNSTILE_INVALID" });
  });

  it("fails closed (503) when siteverify is unreachable, errors or times out", async () => {
    const down = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    expect(await verifyTurnstileToken("t", { env: KEYS, fetchImpl: down })).toMatchObject({ ok: false, status: 503, code: "TURNSTILE_UNAVAILABLE" });
    const http500 = vi.fn().mockResolvedValue(new Response("oops", { status: 500 }));
    expect(await verifyTurnstileToken("t", { env: KEYS, fetchImpl: http500 })).toMatchObject({ ok: false, status: 503 });
    const hang = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_, reject) => init.signal?.addEventListener("abort", () => reject(new Error("aborted"))))
    );
    expect(await verifyTurnstileToken("t", { env: KEYS, fetchImpl: hang as unknown as typeof fetch, timeoutMs: 20 })).toMatchObject({
      ok: false,
      status: 503,
    });
  });

  it("reads and strips the token fields", () => {
    expect(readTurnstileToken({ turnstileToken: " abc " })).toBe("abc");
    expect(readTurnstileToken({ "cf-turnstile-response": "xyz" })).toBe("xyz");
    expect(stripTurnstileFields({ email: "a@b.co", turnstileToken: "abc", "cf-turnstile-response": "x" })).toEqual({ email: "a@b.co" });
  });
});

describe("Phase 24 — /api/subscribe and /api/leads enforce Turnstile only when configured", () => {
  it("subscribe works without a token when keys are unset", async () => {
    vi.spyOn(db, "createLead").mockResolvedValue({} as never);
    const res = await subscribe(post("/api/subscribe", { email: "owner@example.com" }));
    expect(res.status).toBe(200);
  });

  it("subscribe: keys set + missing token -> 400, valid token -> 200, network failure -> 503", async () => {
    for (const [k, v] of Object.entries(KEYS)) vi.stubEnv(k, v);
    const createLead = vi.spyOn(db, "createLead").mockResolvedValue({} as never);

    const missing = await subscribe(post("/api/subscribe", { email: "owner@example.com" }));
    expect(missing.status).toBe(400);
    expect((await missing.json()).code).toBe("TURNSTILE_MISSING");
    expect(createLead).not.toHaveBeenCalled();

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ success: true })));
    const ok = await subscribe(post("/api/subscribe", { email: "owner@example.com", turnstileToken: "good" }));
    expect(ok.status).toBe(200);
    expect(createLead).toHaveBeenCalledTimes(1);

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("network down")));
    const down = await subscribe(post("/api/subscribe", { email: "owner@example.com", turnstileToken: "good" }));
    expect(down.status).toBe(503);
  });

  it("leads: keys set + invalid token -> 400 before anything is stored", async () => {
    for (const [k, v] of Object.entries(KEYS)) vi.stubEnv(k, v);
    const createLead = vi.spyOn(db, "createLead");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ success: false })));
    const res = await leads(
      post("/api/leads", {
        name: "Test Owner",
        email: "owner@example.com",
        businessProblem: "We miss too many after-hours calls every week.",
        privacyConsent: true,
        turnstileToken: "forged",
      })
    );
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("TURNSTILE_INVALID");
    expect(createLead).not.toHaveBeenCalled();
  });

  it("CSP allows only challenges.cloudflare.com, and only when Turnstile is on", () => {
    const off = buildPublicContentSecurityPolicy({ allowUnsafeEval: false, strictFrameHeaders: true });
    expect(off).not.toContain("cloudflare");
    const on = buildPublicContentSecurityPolicy({ allowUnsafeEval: false, strictFrameHeaders: true, turnstile: true });
    const directive = (name: string) => on.split("; ").find((d) => d.startsWith(`${name} `)) || "";
    expect(TURNSTILE_ORIGIN).toBe("https://challenges.cloudflare.com");
    for (const name of ["script-src", "frame-src", "connect-src"]) expect(directive(name)).toContain(TURNSTILE_ORIGIN);
    expect(on).not.toMatch(/\*\.cloudflare\.com|https:\/\/cloudflare\.com/);
    expect(read("next.config.ts")).toContain("turnstile: Boolean(");
  });

  it("all three public forms send the token and lazy-load the widget", () => {
    for (const p of [
      "src/components/sections/SimpleContactForm.tsx",
      "src/components/sections/neural/NeuralContactForm.tsx",
      "src/components/layout/FooterSubscribeForm.tsx",
    ]) {
      const src = read(p);
      expect(src).toContain("<TurnstileWidget");
      expect(src).toContain("turnstileToken: turnstileTokenRef.current");
      expect(src).toContain("turnstileRef.current?.reset()");
    }
    const widget = read("src/components/security/TurnstileWidget.tsx");
    expect(widget).toContain("IntersectionObserver");
    expect(widget).toContain("render=explicit");
    expect(widget).toContain("if (!TURNSTILE_SITE_KEY) return null;");
  });
});

describe("Phase 24 — footer social links", () => {
  it("normalizes, detects the platform and drops unsafe links", () => {
    expect(normalizeSocialUrl("linkedin.com/company/montolab")).toBe("https://linkedin.com/company/montolab");
    expect(normalizeSocialUrl("javascript:alert(1)")).toBe("");
    expect(normalizeSocialUrl("#")).toBe("");
    expect(detectSocialPlatform("https://www.instagram.com/montolab")).toBe("instagram");
    expect(detectSocialPlatform("https://youtu.be/abc")).toBe("youtube");
    expect(detectSocialPlatform("https://twitter.com/montolab")).toBe("x");
    expect(detectSocialPlatform("https://example.org/me")).toBe("website");
    const clean = sanitizeSocialLinks([
      { id: "a", platform: "linkedin", url: "https://www.linkedin.com/company/montolab" },
      { id: "b", platform: "linkedin", url: "https://www.linkedin.com/company/montolab" },
      { id: "c", platform: "evil", url: "https://www.facebook.com/montolab" },
      { id: "d", platform: "x", url: "javascript:alert(1)" },
      { id: "e", platform: "x", url: "" },
    ]);
    expect(clean.map((l) => l.platform)).toEqual(["linkedin", "facebook"]);
    expect(sanitizeFooterExtras({ socialLinks: [{ platform: "x", url: "data:text/html,hi" }] }).socialLinks).toEqual([]);
  });

  it("renders social icons only when links exist; nothing and no '#' links when empty", () => {
    const base = seed.siteSettings;
    const empty = renderToStaticMarkup(<Footer brand={seed.brandAssets} settings={base} />);
    expect(empty).not.toContain("mt-footer-social");
    expect(empty).not.toContain('href="#"');

    const withLinks = {
      ...base,
      footerConfig: {
        ...resolveFooterConfig(base),
        socialHeading: "Follow us",
        socialLinks: [
          { id: "li", platform: "linkedin", url: "https://www.linkedin.com/company/montolab" },
          { id: "yt", platform: "youtube", url: "https://www.youtube.com/@montolab" },
        ],
      },
    };
    const html = renderToStaticMarkup(<Footer brand={seed.brandAssets} settings={withLinks} />);
    expect(html).toContain('href="https://www.linkedin.com/company/montolab"');
    expect(html).toContain('data-platform="youtube"');
    expect(html).toContain('rel="noopener noreferrer me"');
    expect(html).toContain("Follow us");
    expect(html).toContain(`aria-label="${base.companyName} on LinkedIn"`);

    const hidden = { ...withLinks, footerConfig: { ...withLinks.footerConfig, showSocialLinks: false } };
    expect(renderToStaticMarkup(<Footer brand={seed.brandAssets} settings={hidden} />)).not.toContain("mt-footer-social");

    const noContactColumn = { ...withLinks, footerConfig: { ...withLinks.footerConfig, showContactColumn: false } };
    expect(renderToStaticMarkup(<Footer brand={seed.brandAssets} settings={noContactColumn} />)).toContain(
      'data-platform="linkedin"'
    );
  });

  it("renders the contact block only when it has values", () => {
    const base = seed.siteSettings;
    const cfg = resolveFooterConfig(base);
    const nothing = {
      ...base,
      footerConfig: { ...cfg, contactHeading: "Reach us", showContactLink: false, showFounder: false, socialLinks: [] },
    };
    const emptyHtml = renderToStaticMarkup(<Footer brand={seed.brandAssets} settings={nothing} />);
    expect(emptyHtml).not.toContain("Reach us");
    const noLogo = { ...nothing, footerConfig: { ...nothing.footerConfig, showLogo: false } };
    expect(renderToStaticMarkup(<Footer brand={seed.brandAssets} settings={noLogo} />)).not.toContain("mt-footer-col-brand");
    const withLink = { ...nothing, footerConfig: { ...nothing.footerConfig, showContactLink: true } };
    const linkHtml = renderToStaticMarkup(<Footer brand={seed.brandAssets} settings={withLink} />);
    expect(linkHtml).toContain("Reach us");
    expect(linkHtml).not.toContain('href="#"');
  });

  it("the entrance intro is CSS-only, session-skipped, and never blocks the hero", () => {
    const script = read("src/lib/security/inline-bootstrap-scripts.ts");
    expect(script).toContain('sessionStorage.getItem("of_hero_seen")');
    expect(script).toContain('d.dataset.ofIntro="play"');
    const css = read("src/styles/home-hero.css");
    expect(css).toContain('html[data-of-intro="play"] .of-hero-intro');
    expect(css).toMatch(/of-intro-mark 1100ms/);
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(read("src/components/animations/MotionRuntime.tsx")).toContain("root.dataset.tabHidden");
  });

  it("the footer editor has a Social links card with a paste-and-add field", () => {
    const html = renderToStaticMarkup(<FooterStyleEditor settings={seed.siteSettings} onChange={() => undefined} />);
    expect(html).toContain('data-footer-section="social"');
    expect(html).toContain("Social links");
    expect(html).toContain('id="footer-social-new"');
    expect(html).toContain("Show social icons");
    expect(read("src/app/api/admin/settings/route.ts")).toContain("...footerExtraSchemaShape");
  });
});
