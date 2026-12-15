import React from "react";

/**
 * Phase 39 — one shared anti-spam honeypot for every public form.
 *
 * - Neutral field name (no "fax" / "leave blank" wording anywhere in the HTML).
 * - No label text at all: the wrapper is off-screen, aria-hidden and the input
 *   is out of the tab order, so people (and screen readers) never meet it.
 * - Off-screen is done with BOTH a class and an inline style, so the field
 *   stays hidden even if a stylesheet fails to load.
 * - Bots that fill every input put a value here; the form sends it as
 *   `honeypot` and the API silently drops the submission (see /api/leads).
 */
export const HONEYPOT_FIELD_NAME = "contact_reference";

const OFFSCREEN: React.CSSProperties = {
  position: "absolute",
  left: "-10000px",
  top: "auto",
  width: 1,
  height: 1,
  overflow: "hidden",
};

export function HoneypotField() {
  return (
    <div className="mt-hp-field" aria-hidden="true" style={OFFSCREEN}>
      <input type="text" name={HONEYPOT_FIELD_NAME} tabIndex={-1} autoComplete="off" defaultValue="" />
    </div>
  );
}

/** Reads the honeypot value from a submitted form. */
export function readHoneypot(data: FormData): string {
  return String(data.get(HONEYPOT_FIELD_NAME) || "");
}
