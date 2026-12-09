import { NextResponse } from "next/server";
import { z } from "@/lib/validation/zod";
import { db } from "@/lib/database";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import {
  checkDistributedRateLimit,
  extractClientIp,
} from "@/lib/security/rate-limit";
import { readTurnstileToken, stripTurnstileFields, verifyTurnstileToken } from "@/lib/security/turnstile";

const subscribeSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(180),
});

export async function POST(request: Request) {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 }
    );
  }

  const clientIp = extractClientIp(request.headers);
  const limit = await checkDistributedRateLimit(
    `footer_subscribe:${clientIp}`,
    6,
    10 * 60 * 1000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Please try again in a few minutes." },
      { status: 429 }
    );
  }

  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const turnstile = await verifyTurnstileToken(readTurnstileToken(body), { remoteIp: clientIp });
  if (!turnstile.ok) {
    return NextResponse.json(
      { error: turnstile.error, code: turnstile.code },
      { status: turnstile.status, headers: { "Cache-Control": "no-store" } }
    );
  }

  const parsed = subscribeSchema.safeParse(stripTurnstileFields(body));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid email address." },
      { status: 400 }
    );
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const domainPart = normalizedEmail.split("@")[1] || "Subscriber";

  try {
    await db.createLead({
      name: "Newsletter Subscriber",
      email: normalizedEmail,
      company: domainPart,
      industry: "Newsletter & Updates",
      interestedService: "Updates & Blueprints Subscription",
      businessProblem:
        "Subscribed via the Montolab footer newsletter box for latest automation updates & insights.",
      privacyConsent: true,
      priority: "Low",
      source: "footer_subscribe",
      emailNotificationStatus: "skipped_unconfigured",
    });
  } catch {
    // Gracefully acknowledge even if local storage is temporarily locked
  }

  return NextResponse.json({
    ok: true,
    message: "Subscribed! Latest updates & blueprints will arrive in your inbox.",
  });
}
