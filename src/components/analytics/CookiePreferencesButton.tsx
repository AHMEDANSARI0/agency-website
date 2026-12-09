"use client";

import React from "react";
import { OPEN_COOKIE_PREFS_EVENT } from "@/components/analytics/AnalyticsConsentManager";

interface CookiePreferencesButtonProps {
  variant?: "footer-link" | "button";
  label?: string;
}

export function CookiePreferencesButton({
  variant = "footer-link",
  label,
}: CookiePreferencesButtonProps) {
  function openPreferences() {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(OPEN_COOKIE_PREFS_EVENT));
    }
  }

  if (variant === "button") {
    return (
      <button
        type="button"
        onClick={openPreferences}
        className="mt-button mt-button-secondary px-4 py-2 text-xs font-semibold"
      >
        {label?.trim() || "Manage Cookie Preferences"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={openPreferences}
      className="text-left text-[var(--mt-color-body)] transition-colors hover:text-[var(--mt-color-heading)] hover:underline"
    >
      {label?.trim() || "Cookie Preferences"}
    </button>
  );
}
