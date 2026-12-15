"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight, Loader2 } from "lucide-react";
import { trackAnalyticsEvent } from "@/components/analytics/AnalyticsConsentManager";
import { TurnstileWidget, isTurnstileConfigured, type TurnstileHandle } from "@/components/security/TurnstileWidget";

interface SimpleContactFormProps {
  title: string;
  subtitle: string;
  buttonLabel: string;
  successMessage: string;
  consentNote: string;
  /** Phase 22: editable field placeholders / small labels. */
  labels?: Partial<SimpleContactFormLabels>;
}

export interface SimpleContactFormLabels {
  name: string;
  email: string;
  subject: string;
  message: string;
  privacy: string;
  again: string;
}

const DEFAULT_LABELS: SimpleContactFormLabels = {
  name: "Full name",
  email: "Email",
  subject: "Subject",
  message: "Message",
  privacy: "Privacy Policy",
  again: "Send another message",
};

const newKey = () =>
  `idem_sc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

/**
 * Minimal "Get in Touch" card (full name, email, subject, message) that posts
 * to the same hardened /api/leads endpoint as the detailed enquiry form:
 * single in-flight request, 15 s abort, Idempotency-Key and a honeypot.
 */
export function SimpleContactForm({
  title,
  subtitle,
  buttonLabel,
  successMessage,
  consentNote,
  labels,
}: SimpleContactFormProps) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const inFlightRef = useRef(false);
  const keyRef = useRef(newKey());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const turnstileRef = useRef<TurnstileHandle>(null);
  const turnstileTokenRef = useRef("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlightRef.current) return;
    if (isTurnstileConfigured() && !turnstileTokenRef.current) {
      setError("Please wait a moment while we run a quick security check, then press send again.");
      return;
    }
    const form = event.currentTarget;
    const data = new FormData(form);
    const subject = String(data.get("subject") || "").trim();
    const message = String(data.get("message") || "").trim();
    inFlightRef.current = true;
    setSubmitting(true);
    setError("");

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": keyRef.current,
        },
        body: JSON.stringify({
          name: String(data.get("name") || ""),
          email: String(data.get("email") || ""),
          interestedService: subject || "General enquiry",
          businessProblem: message,
          enquiryType: "workflow_enquiry",
          privacyConsent: data.get("privacyConsent") === "on",
          honeypot: String(data.get("company_fax_number") || ""),
          source: "contact_page:simple",
          turnstileToken: turnstileTokenRef.current || undefined,
        }),
        signal: controller.signal,
      });
      const result = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) {
        setError(result.error || "Could not send your message. Please check the fields and try again.");
        return;
      }
      form.reset();
      keyRef.current = newKey();
      trackAnalyticsEvent("lead_enquiry_submitted", {
        mode: "simple_contact",
        service: subject || "general",
        source: "contact_page",
      });
      setDone(true);
    } catch (err) {
      setError(
        err instanceof DOMException && err.name === "AbortError"
          ? "The request timed out. Your text is still here — please try again."
          : "Network problem while sending. Your text is still here — please try again."
      );
    } finally {
      turnstileRef.current?.reset();
      clearTimeout(timeoutId);
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-simple-contact-card">
      <h2 className="mt-simple-contact-title">{title}</h2>
      {subtitle && <p className="mt-simple-contact-subtitle">{subtitle}</p>}

      {done ? (
        <div role="status" className="mt-simple-contact-success">
          <p>{successMessage}</p>
          <button type="button" onClick={() => setDone(false)} className="mt-simple-contact-again">
            {L.again}
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-simple-contact-form">
          <div className="hidden" aria-hidden="true">
            <label htmlFor="sc_company_fax_number">Leave this field blank</label>
            <input id="sc_company_fax_number" name="company_fax_number" type="text" tabIndex={-1} autoComplete="off" />
          </div>

          <label className="mt-underline-field">
            <span className="sr-only">{L.name}</span>
            <input name="name" type="text" required minLength={2} maxLength={120} autoComplete="name" placeholder={L.name} />
          </label>
          <label className="mt-underline-field">
            <span className="sr-only">{L.email}</span>
            <input name="email" type="email" required maxLength={200} autoComplete="email" placeholder={L.email} />
          </label>
          <label className="mt-underline-field">
            <span className="sr-only">{L.subject}</span>
            <input name="subject" type="text" maxLength={100} placeholder={L.subject} />
          </label>
          <label className="mt-underline-field">
            <span className="sr-only">{L.message}</span>
            <textarea name="message" required minLength={12} maxLength={2000} rows={4} placeholder={L.message} />
          </label>

          <label className="mt-simple-contact-consent">
            <input type="checkbox" name="privacyConsent" required />
            <span>
              {consentNote}{" "}
              <Link href="/privacy-policy" className="underline underline-offset-2">
                {L.privacy}
              </Link>
            </span>
          </label>

          <TurnstileWidget
            ref={turnstileRef}
            action="contact"
            onToken={(token) => {
              turnstileTokenRef.current = token;
            }}
          />

          {error && (
            <p role="alert" className="mt-simple-contact-error">
              {error}
            </p>
          )}

          <button type="submit" disabled={submitting} className="mt-simple-contact-submit mt-button mt-button-primary">
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <ChevronRight className="mt-button-own-chev h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{submitting ? "Sending..." : buttonLabel}</span>
          </button>
        </form>
      )}
    </div>
  );
}
