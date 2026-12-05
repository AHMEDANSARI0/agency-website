import { notFound } from "next/navigation";

/**
 * Unknown /admin/* URLs (Phase 9 fix for a Phase 5 gap).
 *
 * Middleware gives every /admin/* request a strict per-request nonce CSP.
 * Without this catch-all, unmatched admin URLs were answered with the
 * statically prerendered 404 page, whose inline Next.js scripts carry no nonce
 * and were therefore blocked (the 404 rendered but never hydrated). Rendering
 * the 404 dynamically here lets Next.js stamp the nonce onto its scripts.
 */
export const dynamic = "force-dynamic";

export default function AdminMissingRoute(): never {
  notFound();
}
