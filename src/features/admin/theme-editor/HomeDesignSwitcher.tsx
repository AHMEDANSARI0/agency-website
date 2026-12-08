"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Eye, Loader2, Rocket } from "lucide-react";
import { HOME_VARIANTS, type HomeVariant } from "@/features/home-neural/neural-blocks";

interface VariantStatus {
  active: HomeVariant;
  canSwitch: boolean;
  neural: { exists: boolean; published: boolean; hasUnpublishedChanges: boolean; updatedAt: string | null };
}

/**
 * "Home designs" panel at the top of the layer tree when a home page is open.
 * Both designs stay saved and editable; "Make live" swaps which one "/" shows.
 */
export function HomeDesignSwitcher({
  slug,
  liveHome,
  onLiveHomeChange,
  onOpenDesign,
}: {
  slug: string;
  liveHome: HomeVariant;
  onLiveHomeChange: (variant: HomeVariant) => void;
  onOpenDesign: (slug: string) => void;
}) {
  const [status, setStatus] = useState<VariantStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/pages/home-variant", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as VariantStatus;
      setStatus(json);
      onLiveHomeChange(json.active);
    } catch {
      /* status is optional: the switcher still works from settings */
    }
  }, [onLiveHomeChange]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const openVariant = HOME_VARIANTS.find((v) => v.slug === slug) ?? HOME_VARIANTS[0];
  const isOpenLive = openVariant.id === liveHome;
  const canSwitch = status?.canSwitch ?? true;

  async function makeLive(variant: HomeVariant) {
    const label = HOME_VARIANTS.find((v) => v.id === variant)?.label ?? variant;
    const extra =
      variant === "neural" && status?.neural.hasUnpublishedChanges
        ? "\n\nNote: unpublished edits of the new design stay in draft — press Publish to include them."
        : "";
    if (!window.confirm(`Make "${label}" the live home page at "/"?\nThe other design stays saved as a draft.${extra}`)) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/pages/home-variant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variant }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setMessage({ tone: "error", text: json.error || "Could not switch the home page." });
        return;
      }
      onLiveHomeChange(variant);
      setMessage({ tone: "ok", text: `${label} is now live.` });
      await refresh();
    } catch {
      setMessage({ tone: "error", text: "Network error — nothing was changed." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="Home designs"
      data-testid="home-design-switcher"
      className="border-b border-[#E3E3E3] bg-[#FAFAFA] px-3 py-3"
    >
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#616161]">Home designs</p>
      <div className="mt-2 grid grid-cols-2 gap-1.5" role="tablist" aria-label="Choose which home design to edit">
        {HOME_VARIANTS.map((variant) => {
          const open = variant.slug === slug;
          const live = variant.id === liveHome;
          return (
            <button
              key={variant.id}
              type="button"
              role="tab"
              aria-selected={open}
              onClick={() => onOpenDesign(variant.slug)}
              className={`rounded-lg border px-2 py-1.5 text-left text-[12px] leading-tight transition-colors ${
                open ? "border-[#303030] bg-white font-semibold text-[#303030]" : "border-[#E3E3E3] text-[#616161] hover:bg-white"
              }`}
            >
              <span className="block truncate">{variant.id === "classic" ? "Classic" : "New design"}</span>
              <span
                className={`mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium ${live ? "text-[#047B5D]" : "text-[#8A8A8A]"}`}
              >
                {live ? <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> : <Eye className="h-3 w-3" aria-hidden="true" />}
                {live ? "Live" : "Draft"}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] leading-snug text-[#616161]">
        {isOpenLive
          ? `Visitors see this design at "/". Edits go live when you press Publish.`
          : `Draft design — previewed here only. Visitors still see the ${liveHome === "classic" ? "classic" : "new"} home.`}
      </p>
      {!isOpenLive && (
        <button
          type="button"
          onClick={() => makeLive(openVariant.id)}
          disabled={busy || !canSwitch}
          title={canSwitch ? undefined : "Only publishers can switch the live home page."}
          data-testid="home-design-make-live"
          className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#303030] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1a1a1a] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Rocket className="h-3.5 w-3.5" aria-hidden="true" />}
          Make live
        </button>
      )}
      {message && (
        <p role={message.tone === "error" ? "alert" : "status"} className={`mt-1.5 text-[11px] ${message.tone === "error" ? "text-[#B42318]" : "text-[#047B5D]"}`}>
          {message.text}
        </p>
      )}
    </section>
  );
}
