"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";

interface PackPage {
  slug: string;
  path: string;
  status: string;
  hasPendingDraft: boolean;
}
interface PackSetting {
  key: string;
  label: string;
  current: string;
  suggested: string;
  differs: boolean;
}
interface PackFinding {
  kind: "region" | "industry" | "count";
  area: string;
  item: string;
  field: string;
  excerpt: string;
  editHref: string;
}
interface PackPreview {
  version: string;
  pages: PackPage[];
  playbook: { slug: string; exists: boolean; status: string | null };
  settings: PackSetting[];
  findings: PackFinding[];
}

const card = "rounded-2xl border border-black/10 bg-white p-5 shadow-sm";
const btn =
  "inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";

/**
 * Phase 39 — Admin → Positioning pack. Imports worldwide company-profile copy
 * as DRAFTS (nothing goes live until Publish in Admin → Pages), suggests the
 * site-wide settings, and lists region / single-industry wording still live.
 */
export function PositioningPackClient() {
  const [data, setData] = useState<PackPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [picked, setPicked] = useState<string[]>([]);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/positioning-pack", { cache: "no-store" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || "Could not load the positioning pack.");
    setData(json as PackPreview);
    setPicked((json as PackPreview).settings.filter((s) => s.differs).map((s) => s.key));
  }, []);

  useEffect(() => {
    load().catch((e) => setMessage(e instanceof Error ? e.message : "Could not load."));
  }, [load]);

  const post = async (body: unknown, success: string) => {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/positioning-pack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Request failed.");
      setData(json as PackPreview);
      setPicked((json as PackPreview).settings.filter((s) => s.differs).map((s) => s.key));
      setMessage(success);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    return <div className="p-6 text-sm text-black/60">{message || "Loading positioning pack…"}</div>;
  }

  const region = data.findings.filter((f) => f.kind === "region");
  const industry = data.findings.filter((f) => f.kind === "industry");
  const counts = data.findings.filter((f) => f.kind === "count");

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6" data-testid="positioning-pack">
      <header>
        <h1 className="text-2xl font-semibold text-black">Positioning pack</h1>
        <p className="mt-1 text-sm text-black/60">
          Worldwide copy: AI automation &amp; custom software for service businesses. HVAC becomes one industry
          playbook. Version {data.version}.
        </p>
      </header>

      {message && (
        <p role="status" className="rounded-xl border border-black/10 bg-[#F6F7F9] px-4 py-3 text-sm text-black">
          {message}
        </p>
      )}

      <section className={card} aria-labelledby="pp-pages">
        <h2 id="pp-pages" className="text-lg font-semibold text-black">1. Page drafts</h2>
        <p className="mt-1 text-sm text-black/60">
          Import writes <strong>drafts only</strong>: new page texts and SEO titles/descriptions for the pages below, plus an
          unpublished “HVAC Automation Playbook” page. The live site does not change until you review a page and press
          Publish in <Link className="underline" href="/admin/pages">Pages</Link>.
        </p>
        <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          {data.pages.map((p) => (
            <li key={p.slug} className="flex items-center justify-between rounded-lg border border-black/5 px-3 py-2">
              <span className="font-mono">{p.path}</span>
              <span className="text-xs text-black/60">{p.hasPendingDraft ? "draft waiting for review" : p.status}</span>
            </li>
          ))}
          <li className="flex items-center justify-between rounded-lg border border-black/5 px-3 py-2">
            <span className="font-mono">/{data.playbook.slug}</span>
            <span className="text-xs text-black/60">{data.playbook.exists ? data.playbook.status : "will be created as draft"}</span>
          </li>
        </ul>
        <button
          type="button"
          className={`${btn} mt-4 bg-black text-white hover:bg-black/80`}
          disabled={busy}
          onClick={() => post({ action: "import" }, "Imported as drafts. Review each page in Pages / Page builder, then Publish. Nothing is live yet.")}
        >
          {busy ? "Working…" : "Import as drafts"}
        </button>
      </section>

      <section className={card} aria-labelledby="pp-settings">
        <h2 id="pp-settings" className="text-lg font-semibold text-black">2. Site-wide settings (applied only when you click)</h2>
        <p className="mt-1 text-sm text-black/60">
          These fields have no draft, so they are suggestions. Tick the ones you want and apply them — this updates the live site.
        </p>
        <div className="mt-3 space-y-3">
          {data.settings.map((s) => (
            <label key={s.key} className="block rounded-lg border border-black/5 p-3 text-sm">
              <span className="flex items-center gap-2 font-medium text-black">
                <input
                  type="checkbox"
                  checked={picked.includes(s.key)}
                  disabled={!s.differs}
                  onChange={(e) =>
                    setPicked((prev) => (e.target.checked ? [...prev, s.key] : prev.filter((k) => k !== s.key)))
                  }
                />
                {s.label} {!s.differs && <span className="text-xs text-green-700">(already done)</span>}
              </span>
              <span className="mt-1 block text-xs text-black/60">Now: {s.current || "— empty —"}</span>
              <span className="block text-xs text-black">Suggested: {s.suggested || "— empty (hidden) —"}</span>
            </label>
          ))}
        </div>
        <button
          type="button"
          className={`${btn} mt-4 border border-black text-black hover:bg-black hover:text-white`}
          disabled={busy || picked.length === 0}
          onClick={() => post({ action: "apply-settings", keys: picked }, "Settings applied to the live site.")}
        >
          Apply selected settings
        </button>
      </section>

      <section className={card} aria-labelledby="pp-scan">
        <h2 id="pp-scan" className="text-lg font-semibold text-black">3. Live wording to review</h2>
        <p className="mt-1 text-sm text-black/60">
          {region.length} region mention(s), {industry.length} HVAC-only mention(s) and {counts.length} fixed service count(s)
          are still live. Region wording should go (you serve every country); HVAC wording belongs in the HVAC playbook or a
          labelled example; fixed counts go stale when services change.
        </p>
        {data.findings.length > 0 && (
          <ul className="mt-3 max-h-[28rem] space-y-2 overflow-auto text-sm">
            {data.findings.slice(0, 200).map((f, i) => (
              <li key={`${f.area}-${f.item}-${f.field}-${i}`} className="rounded-lg border border-black/5 p-3">
                <span className="text-xs font-semibold uppercase tracking-wide text-black/50">
                  {f.kind === "region" ? "Region" : f.kind === "count" ? "Fixed count" : "HVAC-only"} · {f.area} · {f.item}
                </span>
                <span className="mt-1 block text-black">{f.excerpt}</span>
                <span className="mt-1 flex items-center justify-between text-xs text-black/50">
                  <span className="font-mono">{f.field}</span>
                  <Link className="underline" href={f.editHref}>Edit</Link>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
