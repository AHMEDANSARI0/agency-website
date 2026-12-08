import { NextResponse } from "next/server";
import { z } from "@/lib/validation/zod";
import type { PageDocument } from "@/types/content";
import { hasPermission } from "@/lib/auth/rbac";
import { requireAdminApiAuth } from "@/lib/auth/server";
import { revalidateAllPublicContent } from "@/lib/cache/public-cache";
import { db } from "@/lib/database";
import { readBoundedJsonBody } from "@/lib/security/request-guards";
import { extractClientIp } from "@/lib/security/rate-limit";
import {
  HOME_VARIANTS,
  NEURAL_HOME_SLUG,
  resolveHomeVariant,
  type HomeVariant,
} from "@/features/home-neural/neural-blocks";
import { buildNeuralHomeSections } from "@/features/home-neural/neural-defaults";

/**
 * One-click home design switch (Theme editor → Home designs). Both designs
 * stay saved; only `homeVariant` in the live + draft site settings changes.
 */
const schema = z.object({ variant: z.enum(["classic", "neural"]) }).strict();

function describeNeural(page: PageDocument | null) {
  const live = page?.sections?.length ? JSON.stringify(page.sections) : "";
  const draft = page?.draftSections?.length ? JSON.stringify(page.draftSections) : live;
  return {
    exists: Boolean(page),
    published: Boolean(live),
    hasUnpublishedChanges: Boolean(page) && draft !== live,
    updatedAt: page?.updatedAt ?? null,
  };
}

export async function GET(request: Request) {
  const auth = await requireAdminApiAuth(request, "content:edit_any");
  if (!auth.ok) return auth.response;
  const [settings, neural] = await Promise.all([db.getSiteSettings(), db.getPageBySlug(NEURAL_HOME_SLUG)]);
  return NextResponse.json(
    {
      active: resolveHomeVariant(settings),
      canSwitch: hasPermission(auth.user.role, "content:publish", auth.settings.rolePolicies),
      neural: describeNeural(neural),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  if (!request.headers.get("origin")) {
    return NextResponse.json({ error: "Origin header required." }, { status: 403 });
  }
  const auth = await requireAdminApiAuth(request, "content:publish");
  if (!auth.ok) return auth.response;
  const body = await readBoundedJsonBody(request, 1024);
  if (!body.ok) return NextResponse.json({ error: body.error }, { status: body.status });
  const parsed = schema.safeParse(body.data);
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid home design." }, { status: 400 });
  const variant: HomeVariant = parsed.data.variant;

  let neural = await db.getPageBySlug(NEURAL_HOME_SLUG);
  if (variant === "neural" && !neural?.sections?.length) {
    // First activation: publish the saved draft (or the default design) so "/" is never empty.
    const sections = neural?.draftSections?.length ? neural.draftSections : buildNeuralHomeSections();
    neural = await db.savePage({
      id: neural?.id ?? `page_${NEURAL_HOME_SLUG}`,
      slug: NEURAL_HOME_SLUG,
      title: neural?.title ?? "Home (new design)",
      status: "published",
      scheduledFor: null,
      sections: structuredClone(sections),
      draftSections: structuredClone(sections),
      seo: neural?.seo ?? { noIndex: true },
      draftSeo: neural?.draftSeo ?? neural?.seo ?? { noIndex: true },
      updatedAt: new Date().toISOString(),
      updatedBy: auth.user.name,
    });
  }

  const [live, draft] = await Promise.all([db.getSiteSettings(), db.getSiteSettingsDraft()]);
  const previous = resolveHomeVariant(live);
  await db.saveSiteSettings({ ...live, homeVariant: variant });
  await db.saveSiteSettingsDraft({ ...draft, homeVariant: variant });
  revalidateAllPublicContent();

  const label = HOME_VARIANTS.find((v) => v.id === variant)?.label ?? variant;
  await db.recordAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "settings.home_variant_changed",
    entityType: "settings",
    entityId: "home",
    summary: `Home page switched from ${previous} to ${variant} (${label}).`,
    ipAddress: extractClientIp(request.headers),
  });

  return NextResponse.json(
    { ok: true, active: variant, neural: describeNeural(neural) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
