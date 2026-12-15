"use client";

import React, { useRef, useState } from "react";
import { TurnstileWidget, isTurnstileConfigured, type TurnstileHandle } from "@/components/security/TurnstileWidget";

interface FooterSubscribeFormProps {
  fallbackAction: string;
  placeholder: string;
  buttonLabel: string;
  successMessage?: string;
}

export function FooterSubscribeForm({
  fallbackAction,
  placeholder,
  buttonLabel,
  successMessage,
}: FooterSubscribeFormProps) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "done" | "error">("idle");
  const [message, setMessage] = useState("");
  const turnstileRef = useRef<TurnstileHandle>(null);
  const turnstileTokenRef = useRef("");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setStatus("error");
      setMessage("Please enter a valid work email.");
      return;
    }
    if (isTurnstileConfigured() && !turnstileTokenRef.current) {
      setStatus("error");
      setMessage("Please wait a moment while we run a quick security check, then try again.");
      return;
    }

    setStatus("submitting");
    setMessage("");
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed, turnstileToken: turnstileTokenRef.current || undefined }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setStatus("error");
        setMessage(data.error || "Unable to subscribe right now.");
        return;
      }
      setStatus("done");
      setEmail("");
      setMessage(
        successMessage?.trim() ||
          data.message ||
          "Subscribed! Latest updates & blueprints will arrive in your inbox."
      );
    } catch {
      setStatus("error");
      setMessage("Connection interrupted. Please try again.");
    } finally {
      turnstileRef.current?.reset();
    }
  };

  return (
    <div>
      <form
        action={fallbackAction}
        method="get"
        onSubmit={handleSubmit}
        className="mt-footer-subscribe-card mt-light-surface"
      >
        <label htmlFor="mt-footer-email" className="sr-only">
          Work email
        </label>
        <input
          id="mt-footer-email"
          name="email"
          type="email"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (status !== "idle") setStatus("idle");
          }}
          placeholder={placeholder}
          className="mt-footer-subscribe-input"
        />
        <button
          type="submit"
          disabled={status === "submitting"}
          className="mt-footer-subscribe-btn mt-button mt-button-primary"
        >
          <span className="mt-button-own-chev" aria-hidden="true">›</span>
          <span>
            {status === "submitting"
              ? "Saving…"
              : status === "done"
              ? "Subscribed"
              : buttonLabel}
          </span>
        </button>
      </form>
      <TurnstileWidget
        ref={turnstileRef}
        action="subscribe"
        className="mt-2 flex justify-end"
        onToken={(token) => {
          turnstileTokenRef.current = token;
        }}
      />
      {message ? (
        <p
          role="status"
          className={`mt-2 text-right text-xs ${
            status === "error" ? "text-status-error" : "text-emerald-300"
          }`}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
