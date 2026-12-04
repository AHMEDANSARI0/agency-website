import React from "react";
import {
  CheckCircle2,
} from "lucide-react";
import type { StudioFeedback } from "@/features/admin/page-builder/studio-routes";

interface StudioFeedbackBannerProps {
  feedback: StudioFeedback;
  onDismiss: () => void;
}

/** Save/publish result banner under the studio toolbar. */
export function StudioFeedbackBanner({
  feedback,
  onDismiss,
}: StudioFeedbackBannerProps) {
  return (
    <div
      className={`mt-3 flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs ${
        feedback.type === "success"
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
          : "border-red-500/30 bg-red-500/10 text-red-400"
      }`}
    >
      <span className="inline-flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        {feedback.message}
      </span>
      <button
        type="button"
        onClick={onDismiss}
        className="text-[11px] underline opacity-80 hover:opacity-100"
      >
        Dismiss
      </button>
    </div>
  );
}
