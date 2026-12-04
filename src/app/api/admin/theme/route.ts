import { NextResponse } from "next/server";
import {
  MAX_THEME_PAYLOAD_BYTES,
  actionSchema,
  putThemeSchema,
} from "@/features/themes/admin-theme-schemas";
import {
  applyAdminThemeUpdate,
  executeAdminThemeAction,
  getAdminThemePayload,
} from "@/features/themes/admin-theme-service";
import { requireAdminApiAuth } from "@/lib/auth/server";
import { extractClientIp } from "@/lib/security/rate-limit";
import { readBoundedJsonBody } from "@/lib/security/request-guards";

export async function GET(request: Request) {
  const auth = await requireAdminApiAuth(request, "theme:manage");
  if (!auth.ok) return auth.response;

  const payload = await getAdminThemePayload();
  return NextResponse.json(payload);
}

export async function PUT(request: Request) {
  const auth = await requireAdminApiAuth(request, "theme:manage");
  if (!auth.ok) return auth.response;

  const bounded = await readBoundedJsonBody(request, MAX_THEME_PAYLOAD_BYTES);
  if (!bounded.ok) {
    return NextResponse.json(
      { error: bounded.error },
      { status: bounded.status }
    );
  }

  const parsed = putThemeSchema.safeParse(bounded.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid theme payload." },
      { status: 400 }
    );
  }

  const result = await applyAdminThemeUpdate(
    parsed.data,
    auth.user,
    extractClientIp(request.headers)
  );
  return NextResponse.json(result.body, { status: result.status });
}

export async function POST(request: Request) {
  const auth = await requireAdminApiAuth(request, "theme:manage");
  if (!auth.ok) return auth.response;

  const bounded = await readBoundedJsonBody(request, MAX_THEME_PAYLOAD_BYTES);
  if (!bounded.ok) {
    return NextResponse.json(
      { error: bounded.error },
      { status: bounded.status }
    );
  }

  const parsed = actionSchema.safeParse(bounded.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid theme action request." },
      { status: 400 }
    );
  }

  const result = await executeAdminThemeAction(
    parsed.data,
    auth.user,
    extractClientIp(request.headers)
  );
  return NextResponse.json(result.body, { status: result.status });
}
