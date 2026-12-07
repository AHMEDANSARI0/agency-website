/**
 * Mirrors an edited title/subtitle into the preview. The server applies
 * defaults (empty or legacy seed values render the default copy), so the
 * preview only replaces the rendered text once the value was actually edited
 * in this session — and restores it when the edit is undone or cleared.
 */
export function syncEditedText(el: HTMLElement | null, value: string | undefined, key: "Title" | "Subtitle") {
  if (!el) return;
  const initKey = `veInit${key}` as const;
  const renderedKey = `veRendered${key}` as const;
  if (el.dataset[initKey] === undefined) {
    el.dataset[initKey] = value ?? "";
    el.dataset[renderedKey] = el.textContent ?? "";
  }
  const next = (value ?? "").trim();
  el.textContent =
    next && (value ?? "") !== el.dataset[initKey] ? (value as string) : el.dataset[renderedKey] ?? "";
}
