"use client";

import React, { useState } from "react";

interface FooterSubscribeFormProps {
  fallbackAction: string;
  placeholder: string;
  buttonLabel: string;
}

export function FooterSubscribeForm({
  fallbackAction,
  placeholder,
  buttonLabel,
}: FooterSubscribeFormProps) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setStatus("error");
      setMessage("Please enter a valid work email.");
      return;
    }

    setStatus("submitting");
    setMessage("");
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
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
        data.message || "Subscribed! Latest updates & blueprints will arrive in your inbox."
      );
    } catch {
      setStatus("error");
      setMessage("Connection interrupted. Please try again.");
    }
  };

  return (
    <div>
      <form
        action={fallbackAction}
        method="get"
        onSubmit={handleSubmit}
        className="neuros-footer-subscribe-card"
      >
        <label htmlFor="neuros-footer-email" className="sr-only">
          Work email
        </label>
        <input
          id="neuros-footer-email"
          name="email"
          type="email"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (status !== "idle") setStatus("idle");
          }}
          placeholder={placeholder}
          className="neuros-footer-subscribe-input"
        />
        <button
          type="submit"
          disabled={status === "submitting"}
          className="neuros-footer-subscribe-btn disabled:opacity-60"
        >
          <span aria-hidden="true">›</span>
          <span>
            {status === "submitting"
              ? "Saving…"
              : status === "done"
              ? "Subscribed"
              : buttonLabel}
          </span>
        </button>
      </form>
      {message ? (
        <p
          role="status"
          className={`mt-2 text-right text-xs ${
            status === "error" ? "text-[#ff857d]" : "text-emerald-300"
          }`}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
