"use client";

import { useEffect } from "react";

/**
 * Phase 47 — accessible names for the page builder (Puck) and its Outline.
 *
 * Puck 0.24 renders a few icon-only buttons without a name a screen reader can
 * announce: the "+" under every list field (ArrayField-addButton) and, in some
 * places, buttons that only carry a `title`. We cannot change Puck's markup, so
 * a small DOM pass (re-run whenever the editor re-renders) adds:
 *   - aria-label="Add card" / "Add step" / "Add logo" … on the "+" buttons
 *     (taken from the list field's own label: "Cards" → "Add card");
 *   - aria-label = title on icon-only buttons that only have a title
 *     (move, duplicate, delete …);
 *   - the "Hidden on live site: add …" note on Outline rows (data-mt-gap,
 *     drawn by CSS, also exposed as the row's title / aria-description).
 * It never removes or re-orders anything Puck renders.
 */

const ADD_BUTTON = 'button[class*="ArrayField-addButton"]';

/** "Cards" → "card", "Partner logos" → "partner logo", "Numbers (max 4)" → "number". */
export function singularFieldName(label: string): string {
  const clean = label
    .replace(/\(.*?\)/g, "")
    .replace(/[^\p{L}\p{N}\s&-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  if (!clean) return "item";
  if (/ies$/.test(clean)) return clean.replace(/ies$/, "y");
  if (/(ss|us)$/.test(clean)) return clean;
  return clean.replace(/s$/, "");
}

/** The add-button label for a list field label: "Cards" → "Add card". */
export function addButtonLabel(fieldLabel: string): string {
  return `Add ${singularFieldName(fieldLabel)}`;
}

function fieldLabelFor(button: Element): string {
  let el: Element | null = button.parentElement;
  for (let depth = 0; el && depth < 10; depth++, el = el.parentElement) {
    const first = el.firstElementChild;
    if (first && first !== button && /(^|\s|_)Input-label/.test(first.className || "")) {
      return (first.textContent || "").trim();
    }
  }
  return "";
}

function hasText(el: Element): boolean {
  return Boolean((el.textContent || "").replace(/\s+/g, "").length);
}

/** One pass over a document (the editor page or the canvas iframe). */
export function applyBuilderA11yLabels(root: Document | Element): void {
  root.querySelectorAll(ADD_BUTTON).forEach((btn) => {
    if (btn.getAttribute("data-mt-a11y") === "add") return;
    const label = addButtonLabel(fieldLabelFor(btn) || "item");
    btn.setAttribute("aria-label", label);
    if (!btn.getAttribute("title")) btn.setAttribute("title", label);
    btn.setAttribute("data-mt-a11y", "add");
  });
  // Icon-only buttons that only carry a title (move, duplicate, delete …).
  root.querySelectorAll("button[title]:not([aria-label])").forEach((btn) => {
    const title = btn.getAttribute("title")?.trim();
    if (title && !hasText(btn)) btn.setAttribute("aria-label", title);
  });
}

/** Writes the "hidden on live site" notes onto the Outline rows (by Puck item id). */
export function applyOutlineGaps(root: Document | Element, gaps: Record<string, string>): void {
  root.querySelectorAll("[data-puck-layer-tree-id]").forEach((row) => {
    const id = row.getAttribute("data-puck-layer-tree-id") || "";
    const name = row.querySelector('[class*="Layer-name"]');
    const target = name?.parentElement ?? null;
    const gap = gaps[id];
    if (!target) return;
    const button = row.querySelector('[class*="Layer-clickable"]');
    if (gap) {
      if (target.getAttribute("data-mt-gap") !== gap) target.setAttribute("data-mt-gap", gap);
      button?.setAttribute("title", gap);
      button?.setAttribute("aria-description", gap);
    } else if (target.hasAttribute("data-mt-gap")) {
      target.removeAttribute("data-mt-gap");
      button?.removeAttribute("title");
      button?.removeAttribute("aria-description");
    }
  });
}

/** CSS for the Outline notes (scoped to the builder). */
export const OUTLINE_GAP_CSS =
  "[data-testid=builder-puck] [data-mt-gap]{flex-wrap:wrap}" +
  "[data-testid=builder-puck] [data-mt-gap]::after{content:attr(data-mt-gap);flex-basis:100%;display:block;" +
  "margin-top:2px;white-space:normal;font-size:11px;line-height:1.3;font-weight:600;color:#B45309}";

/** Keeps the labels and Outline notes in place while Puck re-renders. */
export function useBuilderA11y(gaps: Record<string, string>): void {
  useEffect(() => {
    let frame = 0;
    const observed = new WeakSet<Document>();
    const observers: MutationObserver[] = [];
    const run = () => {
      frame = 0;
      applyBuilderA11yLabels(document);
      applyOutlineGaps(document, gaps);
      document.querySelectorAll("iframe").forEach((iframe) => {
        let doc: Document | null = null;
        try {
          doc = iframe.contentDocument;
        } catch {
          doc = null;
        }
        if (!doc?.body) return;
        applyBuilderA11yLabels(doc);
        if (!observed.has(doc)) {
          observed.add(doc);
          const mo = new MutationObserver(schedule);
          mo.observe(doc.body, { childList: true, subtree: true });
          observers.push(mo);
        }
      });
    };
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(run);
    }
    const mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: true });
    observers.push(mo);
    run();
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      observers.forEach((o) => o.disconnect());
    };
  }, [gaps]);
}
