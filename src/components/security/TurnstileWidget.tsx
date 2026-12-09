"use client";

import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";

/**
 * Cloudflare Turnstile widget (env-gated by NEXT_PUBLIC_TURNSTILE_SITE_KEY).
 * The script is injected lazily, only when a form scrolls near the viewport or
 * gets focus, so pages without a visible form never download it.
 * Renders nothing when no site key is configured.
 */
const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const SCRIPT_ID = "cf-turnstile-script";

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id?: string) => void;
}
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export const TURNSTILE_SITE_KEY = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "").trim();
export const isTurnstileConfigured = () => TURNSTILE_SITE_KEY.length > 0;

let scriptPromise: Promise<TurnstileApi> | null = null;
function loadTurnstile(): Promise<TurnstileApi> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    const script = existing ?? document.createElement("script");
    const done = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile missing")));
    script.addEventListener("load", done, { once: true });
    script.addEventListener("error", () => {
      scriptPromise = null;
      reject(new Error("turnstile script failed"));
    }, { once: true });
    if (!existing) {
      script.id = SCRIPT_ID;
      script.src = SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  });
  return scriptPromise;
}

export interface TurnstileHandle {
  /** Tokens are single-use: call after every submit attempt. */
  reset: () => void;
}

interface TurnstileWidgetProps {
  onToken: (token: string) => void;
  action?: string;
  className?: string;
}

export const TurnstileWidget = forwardRef<TurnstileHandle, TurnstileWidgetProps>(function TurnstileWidget(
  { onToken, action, className = "" },
  ref
) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const widgetId = useRef<string | null>(null);
  const tokenCb = useRef(onToken);
  tokenCb.current = onToken;
  const [active, setActive] = useState(false);
  const [failed, setFailed] = useState(false);

  useImperativeHandle(ref, () => ({
    reset: () => {
      tokenCb.current("");
      if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current);
    },
  }));

  // Activate when the form is near the viewport or focused.
  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || active) return;
    const host = hostRef.current;
    const form = host?.closest("form");
    if (!host) return;
    const activate = () => setActive(true);
    form?.addEventListener("focusin", activate, { once: true });
    let observer: IntersectionObserver | null = null;
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) activate();
        },
        { rootMargin: "300px 0px" }
      );
      observer.observe(form ?? host);
    } else {
      activate();
    }
    return () => {
      form?.removeEventListener("focusin", activate);
      observer?.disconnect();
    };
  }, [active]);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !active) return;
    let cancelled = false;
    loadTurnstile()
      .then((api) => {
        if (cancelled || !hostRef.current || widgetId.current) return;
        widgetId.current = api.render(hostRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          action,
          theme: "auto",
          appearance: "interaction-only",
          callback: (token: string) => tokenCb.current(token),
          "expired-callback": () => tokenCb.current(""),
          "error-callback": () => tokenCb.current(""),
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (widgetId.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetId.current);
        } catch {
          /* widget already gone */
        }
      }
      widgetId.current = null;
    };
  }, [active, action]);

  if (!TURNSTILE_SITE_KEY) return null;
  return (
    <div className={`mt-turnstile ${className}`.trim()}>
      <div ref={hostRef} />
      {failed && (
        <p role="alert" className="mt-turnstile-error">
          The security check could not load. Please disable blockers for this site or try again.
        </p>
      )}
    </div>
  );
});
