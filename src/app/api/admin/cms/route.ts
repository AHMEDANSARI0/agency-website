import { NextResponse } from "next/server";
import { cmsMutationSchema } from "@/features/admin/cms/cms-payload-schemas";
import {
  deleteCmsEntity,
  saveBlogEntity,
  saveCaseStudyEntity,
  saveFaqEntity,
  saveServiceEntity,
  saveTeamMemberEntity,
  saveTestimonialEntity,
  type CmsMutationContext,
} from "@/features/admin/cms/cms-entity-service";
import { hasPermission } from "@/lib/auth/rbac";
import { requireAdminApiAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";
import { extractClientIp } from "@/lib/security/rate-limit";

export async function GET(request: Request) {
  const auth = await requireAdminApiAuth(request, "content:create_draft");
  if (!auth.ok) return auth.response;

  const canEditAny = hasPermission(
    auth.user.role,
    "content:edit_any",
    auth.settings.rolePolicies
  );

  const [blogPosts, caseStudies, services, faqs, testimonials, teamMembers] =
    await Promise.all([
      db.listBlogPosts(false),
      canEditAny ? db.listCaseStudies(false) : Promise.resolve([]),
      canEditAny ? db.listServices(false) : Promise.resolve([]),
      canEditAny ? db.listFaqs(false) : Promise.resolve([]),
      canEditAny ? db.listTestimonials(false) : Promise.resolve([]),
      canEditAny ? db.listTeamMembers(false) : Promise.resolve([]),
    ]);

  const visiblePosts = canEditAny
    ? blogPosts
    : blogPosts.filter((p) => p.authorId === auth.user.id);

  return NextResponse.json({
    blogPosts: visiblePosts,
    caseStudies,
    services,
    faqs,
    testimonials,
    teamMembers,
    permissions: {
      canEditAny,
      canPublish: hasPermission(
        auth.user.role,
        "content:publish",
        auth.settings.rolePolicies
      ),
    },
  });
}

export async function POST(request: Request) {
  const auth = await requireAdminApiAuth(request, "content:create_draft");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = cmsMutationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid CMS payload." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const canEditAny = hasPermission(
    auth.user.role,
    "content:edit_any",
    auth.settings.rolePolicies
  );
  const canPublish = hasPermission(
    auth.user.role,
    "content:publish",
    auth.settings.rolePolicies
  );
  const ip = extractClientIp(request.headers);
  const ctx: CmsMutationContext = { data, auth, canEditAny, canPublish, ip };

  // 1. Blog Post (supports AUTHOR own-drafts + EDITOR/SUPER_ADMIN)
  if (data.entity === "blog") {
    return saveBlogEntity({ ...ctx, data });
  }

  // Remaining site-wide collections require content:edit_any
  if (!canEditAny) {
    return NextResponse.json(
      { error: "Insufficient permissions to modify global site collections." },
      { status: 403 }
    );
  }

  if (data.entity === "case_study") {
    return saveCaseStudyEntity({ ...ctx, data });
  }
  if (data.entity === "service") {
    return saveServiceEntity({ ...ctx, data });
  }
  if (data.entity === "faq") {
    return saveFaqEntity({ ...ctx, data });
  }
  if (data.entity === "testimonial") {
    return saveTestimonialEntity({ ...ctx, data });
  }
  if (data.entity === "team") {
    return saveTeamMemberEntity({ ...ctx, data });
  }

  return NextResponse.json({ error: "Unknown CMS entity." }, { status: 400 });
}

export async function DELETE(request: Request) {
  const auth = await requireAdminApiAuth(request, "content:edit_any");
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const entity = url.searchParams.get("entity");
  const id = url.searchParams.get("id");

  if (!entity || !id) {
    return NextResponse.json(
      { error: "Both entity and id query parameters are required." },
      { status: 400 }
    );
  }

  return deleteCmsEntity(
    { auth, ip: extractClientIp(request.headers) },
    entity,
    id
  );
}
