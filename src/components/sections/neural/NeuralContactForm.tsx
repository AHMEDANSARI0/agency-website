"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { NxChevron } from "@/components/sections/neural/neural-ui";
import { TurnstileWidget, isTurnstileConfigured, type TurnstileHandle } from "@/components/security/TurnstileWidget";

function newKey() {
  return `idem_nx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Compact "Get in Touch" form of the new home. Posts a real lead to
 * /api/leads (same validation, idempotency and honeypot as the contact page).
 */
export function NeuralContactForm({ title, text }: { title: string; text: string }) {
  const inFlightRef = useRef(false);
  const idempotencyKeyRef = useRef(newKey());
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; message: string } | null>(null);
  const turnstileRef = useRef<TurnstileHandle>(null);
  const turnstileTokenRef = useRef("");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlightRef.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const message = String(data.get("message") || "").trim();
    const subject = String(data.get("subject") || "").trim();
    if (message.length < 12) {
      setStatus({ tone: "error", message: "Please describe what you want to automate (at least 12 characters)." });
      return;
    }
    if (isTurnstileConfigured() && !turnstileTokenRef.current) {
      setStatus({ tone: "error", message: "Please wait a moment while we run a quick security check, then press send again." });
      return;
    }
    inFlightRef.current = true;
    setBusy(true);
    setStatus(null);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKeyRef.current },
        body: JSON.stringify({
          name: String(data.get("name") || ""),
          email: String(data.get("email") || ""),
          interestedService: subject || "General Automation Assessment",
          businessProblem: message,
          enquiryType: "workflow_enquiry",
          privacyConsent: data.get("privacyConsent") === "on",
          honeypot: String(data.get("company_fax_number") || ""),
          source: "home_neural_contact:enquiry",
          turnstileToken: turnstileTokenRef.current || undefined,
        }),
        signal: controller.signal,
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !json.ok) {
        setStatus({ tone: "error", message: json.error || "Unable to send your message. Please check the fields and try again." });
        return;
      }
      form.reset();
      idempotencyKeyRef.current = newKey();
      setStatus({ tone: "ok", message: json.message || "Thank you — we will reply within one business day." });
    } catch (err) {
      const timedOut = err instanceof DOMException && err.name === "AbortError";
      setStatus({
        tone: "error",
        message: timedOut ? "The request timed out. Your text is still here — please try again." : "Network error. Your text is still here — please try again.",
      });
    } finally {
      turnstileRef.current?.reset();
      clearTimeout(timeout);
      inFlightRef.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="nx-form-card">
      <h3 className="nx-form-title">{title}</h3>
      {text && <p className="nx-form-text">{text}</p>}
      <form onSubmit={onSubmit}>
        <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
          <label>
            Fax
            <input type="text" name="company_fax_number" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        <label className="nx-field">
          <span className="sr-only">Full name</span>
          <input name="name" type="text" required minLength={2} maxLength={120} autoComplete="name" placeholder="Full name" />
        </label>
        <label className="nx-field">
          <span className="sr-only">Email</span>
          <input name="email" type="email" required maxLength={160} autoComplete="email" placeholder="Email" />
        </label>
        <label className="nx-field">
          <span className="sr-only">Subject</span>
          <input name="subject" type="text" maxLength={100} placeholder="Subject" />
        </label>
        <label className="nx-field">
          <span className="sr-only">Message</span>
          <textarea name="message" required minLength={12} maxLength={2000} placeholder="Message" />
        </label>
        <label className="nx-consent">
          <input type="checkbox" name="privacyConsent" required />
          <span>
            I agree that my details are used to reply to this enquiry (<Link href="/privacy-policy">privacy policy</Link>).
          </span>
        </label>
        <TurnstileWidget
          ref={turnstileRef}
          action="contact"
          onToken={(token) => {
            turnstileTokenRef.current = token;
          }}
        />
        <div style={{ marginTop: 26 }}>
          <button type="submit" className="nx-btn nx-btn-dark nx-btn-sm mt-button mt-button-primary" disabled={busy}>
            <NxChevron className="nx-btn-chev nx-btn-chev-start" />
            <span className="nx-btn-label">{busy ? "Sending…" : "Send a message"}</span>
            <NxChevron className="nx-btn-chev nx-btn-chev-end" />
          </button>
        </div>
        {status && (
          <p className="nx-form-status" data-tone={status.tone} role={status.tone === "error" ? "alert" : "status"}>
            {status.message}
          </p>
        )}
      </form>
    </div>
  );
}
