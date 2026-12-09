import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { FooterConfig } from "@/types/content";
import { Footer } from "@/components/layout/Footer";
import { FooterStyleEditor } from "@/features/admin/FooterStyleEditor";
import { resolveFooterConfig, resolveFooterIntro } from "@/features/admin/footer-style-defaults";
import { sanitizeFooterExtras } from "@/features/admin/footer-extra";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";
import {
  readSupabaseStorageEnv,
  storageSetupMessage,
  supabaseRefFromDatabaseUrl,
} from "@/lib/supabase-storage-env";

const seed = createInitialSeedSnapshot();

delete process.env.DATABASE_URL;

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const esc = (t: string) => t.replace(/&/g, "&amp;");
const exists = (p: string) => fs.existsSync(path.join(process.cwd(), p));

describe("Phase 23 — every footer text is editable", () => {
  const base = seed.siteSettings;
  const brand = seed.brandAssets;

  it("the text under the subscribe heading has an editable main part and highlighted part", () => {
    const plain = renderToStaticMarkup(<Footer brand={brand} settings={base} />);
    expect(plain).toContain(esc(base.positioning));
    expect(plain).toContain(esc(base.tagline));

    const settings = {
      ...base,
      footerConfig: {
        ...resolveFooterConfig(base),
        subscribeIntro: "Automation for HVAC teams",
        subscribeHighlight: "Never miss a call again.",
        subscribeSuccessMessage: "Thanks, you are in!",
        cookieLabel: "Privacy choices",
      },
    };
    const html = renderToStaticMarkup(<Footer brand={brand} settings={settings} />);
    expect(html).toContain("Automation for HVAC teams");
    expect(html).toContain('<span class="mt-footer-highlight font-medium">Never miss a call again.</span>');
    expect(html).not.toContain(esc(base.tagline));
    expect(html).toContain("Privacy choices");

    const noHighlight = renderToStaticMarkup(
      <Footer brand={brand} settings={{ ...settings, footerConfig: { ...settings.footerConfig, showSubscribeHighlight: false } }} />
    );
    expect(noHighlight).toContain("Automation for HVAC teams");
    expect(noHighlight).not.toContain("mt-footer-highlight");

    const noText = renderToStaticMarkup(
      <Footer brand={brand} settings={{ ...settings, footerConfig: { ...settings.footerConfig, showSubscribeIntro: false } }} />
    );
    expect(noText).not.toContain("Automation for HVAC teams");
  });

  it("an old single subtitle keeps working until the new fields are used", () => {
    const fc = resolveFooterConfig({ ...base, footerConfig: { subscribeSubtitle: "Monthly playbooks." } as FooterConfig });
    expect(resolveFooterIntro(fc, base)).toEqual({ intro: "Monthly playbooks.", highlight: "" });
    const next = resolveFooterConfig({
      ...base,
      footerConfig: { subscribeSubtitle: "Monthly playbooks.", subscribeHighlight: "New" } as FooterConfig,
    });
    expect(resolveFooterIntro(next, base)).toEqual({ intro: base.positioning, highlight: "New" });
  });

  it("the new fields are sanitized on the server", () => {
    const out = sanitizeFooterExtras({
      subscribeIntro: "<b>Hi</b> there",
      cookieLabel: "Cookies",
      showSubscribeHighlight: false,
    });
    expect(out.subscribeIntro).toBe("Hi there");
    expect(out.cookieLabel).toBe("Cookies");
    expect(out.showSubscribeHighlight).toBe(false);
  });

  it("the editor is grouped into clear sections with a field for every footer text", () => {
    const html = renderToStaticMarkup(<FooterStyleEditor settings={base} onChange={() => undefined} />);
    for (const id of ["subscribe", "badges", "buttons", "contact", "columns", "extra-links", "bottom-bar"]) {
      expect(html).toContain(`data-footer-section="${id}"`);
    }
    for (const label of [
      "Big heading",
      "Main text",
      "Highlighted text (colour gradient)",
      "Message after subscribing",
      "Trust badge text",
      "Column heading",
      "Cookie link text",
      "Copyright text",
      "Note on the right",
    ]) {
      expect(html).toContain(label);
    }
    expect(html).toContain(`>${esc(base.positioning)}</textarea>`);
    expect(exists("src/features/admin/FooterExtrasEditor.tsx")).toBe(false);
  });

  it("footer edits show on the theme editor canvas before publishing", () => {
    expect(read("src/app/(website)/layout.tsx")).toContain("<FooterLivePreview brand={brand}>");
    expect(read("src/components/layout/FooterLivePreview.tsx")).toContain("ssr: false");
    expect(read("src/components/visual-editor/VisualEditorCanvasBridge.tsx")).toContain("montolab:ve-footer-update");
    expect(read("src/features/admin/theme-editor/ThemeEditorClient.tsx")).toContain("footerSettings: settings");
    expect(read("src/features/admin/theme-editor/ThemeInspector.tsx")).toContain("Changes show on the canvas instantly");
  });
});

describe("Phase 23 — image uploads on a live server", () => {
  it("derives the Supabase project URL from a Supabase DATABASE_URL", () => {
    expect(
      supabaseRefFromDatabaseUrl(
        "postgresql://postgres.abcdefghijklmnopqrst:pw@aws-0-us-east-1.pooler.supabase.com:6543/postgres"
      )
    ).toBe("abcdefghijklmnopqrst");
    expect(supabaseRefFromDatabaseUrl("postgresql://postgres:pw@db.abcdefghijklmnopqrst.supabase.co:5432/postgres")).toBe(
      "abcdefghijklmnopqrst"
    );
    expect(supabaseRefFromDatabaseUrl("postgresql://u:p@localhost:5432/db")).toBe("");

    const env = readSupabaseStorageEnv({
      DATABASE_URL: "postgresql://postgres.abcdefghijklmnopqrst:pw@aws-0-eu-west-1.pooler.supabase.com:6543/postgres",
      SUPABASE_SERVICE_ROLE_KEY: "service-key",
      NEXT_PUBLIC_SUPABASE_URL: "https://[PROJECT_REF].supabase.co",
    } as unknown as NodeJS.ProcessEnv);
    expect(env.supabaseUrl).toBe("https://abcdefghijklmnopqrst.supabase.co");
    expect(env.urlSource).toBe("database_url");
    expect(env.serviceKey).toBe("service-key");
  });

  it("explains exactly what to set when storage is missing, and creates the bucket automatically", () => {
    const msg = storageSetupMessage({ supabaseUrl: "https://x.supabase.co", serviceKey: "", bucket: "b", urlSource: "env" });
    expect(msg).toContain("Missing: SUPABASE_SERVICE_ROLE_KEY");
    expect(msg).toContain("Project Settings → API");
    const storage = read("src/features/media/storage.ts");
    expect(storage).toContain("ensurePublicBucket(cfg)");
    expect(storage).toContain("readSupabaseStorageEnv()");
  });
});

describe("Phase 23 — dead code removed", () => {
  it("unused files and exports are gone", () => {
    for (const file of [
      "src/components/sections/mt/index.ts",
      "src/components/ui/Card.tsx",
      "src/components/ui/Input.tsx",
      "src/components/ui/Section.tsx",
    ]) {
      expect(exists(file), file).toBe(false);
    }
    expect(read("src/lib/security/password.ts")).not.toContain("verifyRecoveryTokenHash");
    expect(read("src/lib/cache/public-cache.ts")).not.toContain("getLaunchOwnerInputs");
    expect(read("src/styles/home-team.css")).not.toContain(".mt-team-masonry-card");
    expect(read(".env.example")).toContain("NOTIFICATION_FROM_EMAIL=");
    expect(read(".env.example")).not.toContain("EMAIL_FROM=\"Montolab");
  });
});
