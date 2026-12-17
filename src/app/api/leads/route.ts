import { NextResponse } from "next/server";
import { db } from "@/lib/database";
import { DatabaseUnavailableError } from "@/lib/env";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import {
  checkDistributedRateLimit,
  extractClientIp,
} from "@/lib/security/rate-limit";
import {
  computeLeadIdempotencyFingerprint,
  getRecentIdempotentLeadId,
  newIdempotencyClaimToken,
  normalizeIdempotencyKey,
  readBoundedJsonBody,
  rememberIdempotentLeadId,
} from "@/lib/security/request-guards";
import { leadSubmissionSchema } from "@/features/leads/schema";
import { readTurnstileToken, stripTurnstileFields, verifyTurnstileToken } from "@/lib/security/turnstile";
import { sendOptionalLeadNotification } from "@/features/leads/notify";

const MAX_LEAD_PAYLOAD_BYTES = 24 * 1024;

/** Phase 46: how long a duplicate request waits for the first copy to finish saving. */
const IN_FLIGHT_WAIT_STEPS = 6;
const IN_FLIGHT_WAIT_MS = 250;

async function waitForInFlightLead(fingerprint: string): Promise<string | null> {
  for (let i = 0; i < IN_FLIGHT_WAIT_STEPS; i++) {
    await new Promise((resolve) => setTimeout(resolve, IN_FLIGHT_WAIT_MS));
    const leadId = await db.getPersistedIdempotentLeadId(fingerprint);
    if (leadId) return leadId;
  }
  return null;
}

export async function POST(request: Request) {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 }
    );
  }

  const clientIp = extractClientIp(request.headers);
  const limit = await checkDistributedRateLimit(
    `lead_submit:${clientIp}`,
    5,
    10 * 60 * 1000
  );
  if (limit.unavailable) {
    return NextResponse.json(
      { error: "Service temporarily unavailable. Please try again later.", code: "RATE_LIMIT_UNAVAILABLE" },
      { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "60" } }
    );
  }
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Too many submissions. Please wait ${limit.retryAfterSeconds} seconds before trying again.`,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSeconds),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }

  const bounded = await readBoundedJsonBody(request, MAX_LEAD_PAYLOAD_BYTES);
  if (!bounded.ok) {
    return NextResponse.json(
      { error: bounded.error },
      { status: bounded.status }
    );
  }
  const rawBody = bounded.data;

  // Silent spam honeypot rejection (returns 200 without storing spam bots)
  if (
    typeof rawBody === "object" &&
    rawBody !== null &&
    "honeypot" in rawBody &&
    typeof (rawBody as { honeypot?: unknown }).honeypot === "string" &&
    (rawBody as { honeypot: string }).honeypot.trim().length > 0
  ) {
    return NextResponse.json({
      ok: true,
      message: "Thank you. Your enquiry has been received.",
    });
  }

  const turnstile = await verifyTurnstileToken(readTurnstileToken(rawBody), { remoteIp: clientIp });
  if (!turnstile.ok) {
    return NextResponse.json(
      { error: turnstile.error, code: turnstile.code },
      { status: turnstile.status, headers: { "Cache-Control": "no-store" } }
    );
  }
  const body = stripTurnstileFields(rawBody);

  const parsed = leadSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message || "Please check the form fields.";
    return NextResponse.json(
      {
        error: firstIssue,
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const idempotencyKey = normalizeIdempotencyKey(
    request.headers.get("idempotency-key")
  );
  const fingerprint = idempotencyKey
    ? computeLeadIdempotencyFingerprint({
        idempotencyKey,
        email: data.email,
        company: data.company,
      })
    : null;

  const deduplicatedResponse = (leadId: string) =>
    NextResponse.json(
      {
        ok: true,
        leadId,
        deduplicated: true,
        message:
          "Thank you. Your enquiry has already been logged and we will respond within one business day.",
      },
      {
        status: 200,
        headers: {
          "X-RateLimit-Remaining": String(limit.remaining),
        },
      }
    );

  // Phase 46: reserve the fingerprint first (atomic), so two simultaneous retries of
  // the same enquiry can never both create a lead.
  let claimToken: string | null = null;
  if (fingerprint) {
    const cachedLeadId = getRecentIdempotentLeadId(fingerprint);
    if (cachedLeadId) return deduplicatedResponse(cachedLeadId);

    try {
      const token = newIdempotencyClaimToken();
      const claim = await db.claimIdempotentLeadFingerprint(fingerprint, token);
      if (claim.claimed) {
        claimToken = token;
      } else {
        const existingLeadId = claim.leadId ?? (await waitForInFlightLead(fingerprint));
        if (existingLeadId) {
          rememberIdempotentLeadId(fingerprint, existingLeadId);
          return deduplicatedResponse(existingLeadId);
        }
        return NextResponse.json(
          {
            error: "This enquiry is already being sent. Please wait a few seconds before trying again.",
            code: "ENQUIRY_IN_PROGRESS",
          },
          { status: 409, headers: { "Retry-After": "3" } }
        );
      }
    } catch (err) {
      if (err instanceof DatabaseUnavailableError) {
        return NextResponse.json(
          {
            error:
              "Our enquiry service is temporarily unavailable while database maintenance completes. Please try again shortly.",
            code: err.code,
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { error: "Unable to process your enquiry right now. Please try again." },
        { status: 500 }
      );
    }
  }

  try {
    const callSummaryParts: string[] = [];
    if (data.enquiryType === "discovery_call") {
      callSummaryParts.push("Requested: Free 25-Min Discovery Call");
    }
    if (data.preferredCallWindow) {
      callSummaryParts.push(`Preferred Window: ${data.preferredCallWindow}`);
    }
    if (data.timezone) {
      callSummaryParts.push(`Timezone: ${data.timezone}`);
    }
    const mergedAdditionalDetails = [
      callSummaryParts.length > 0 ? `[${callSummaryParts.join(" · ")}]` : "",
      data.additionalDetails || "",
    ]
      .filter(Boolean)
      .join("\n")
      .trim() || undefined;

    // 1. Persist lead in database FIRST so email delivery failures never drop enquiries
    const savedLead = await db.createLead({
      name: data.name,
      email: data.email,
      company: data.company,
      website: data.website,
      industry: data.industry,
      interestedService: data.interestedService,
      businessProblem: data.businessProblem,
      budgetRange: data.budgetRange,
      timeline: data.timeline,
      additionalDetails: mergedAdditionalDetails,
      privacyConsent: data.privacyConsent,
      source: data.source || "website_contact",
      emailNotificationStatus: "skipped_unconfigured",
    });

    if (fingerprint) {
      rememberIdempotentLeadId(fingerprint, savedLead.id);
      if (claimToken) {
        await db.finalizeIdempotentLeadFingerprint(fingerprint, claimToken, savedLead.id);
        claimToken = null;
      } else {
        await db.savePersistedIdempotentLeadId(fingerprint, savedLead.id);
      }
    }

    // 2. Dispatch optional email alert and record accurate notification status
    const emailStatus = await sendOptionalLeadNotification({
      ...data,
      additionalDetails: mergedAdditionalDetails,
    });
    if (emailStatus !== "skipped_unconfigured") {
      await db.updateLead(savedLead.id, (current) => ({
        ...current,
        emailNotificationStatus: emailStatus,
      }));
    }

    return NextResponse.json(
      {
        ok: true,
        leadId: savedLead.id,
        enquiryType: data.enquiryType ?? "workflow_enquiry",
        notificationStatus: emailStatus,
        message:
          data.enquiryType === "discovery_call"
            ? "Thank you. Your Discovery Call request has been saved and we will confirm your time slot within one business day."
            : "Thank you. Your enquiry has been logged for review and we will respond within one business day.",
      },
      {
        status: 201,
        headers: {
          "X-RateLimit-Remaining": String(limit.remaining),
        },
      }
    );
  } catch (err) {
    // Phase 46: the lead was not saved -> free the reservation so a retry can succeed.
    if (fingerprint && claimToken) {
      await db.releaseIdempotentLeadFingerprint(fingerprint, claimToken).catch(() => undefined);
    }
    if (err instanceof DatabaseUnavailableError) {
      return NextResponse.json(
        {
          error:
            "Our enquiry service is temporarily unavailable while database maintenance completes. Please try again shortly.",
          code: err.code,
        },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "Unable to process your enquiry right now. Please try again." },
      { status: 500 }
    );
  }
}
