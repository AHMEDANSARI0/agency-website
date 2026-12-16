import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import type { z } from "@/lib/validation/zod";
import type {
  BlogPost,
  CaseStudyItem,
  FaqItem,
  ServiceItem,
  TeamMember,
  TestimonialItem,
} from "@/types/content";
import {
  cleanAssetRef,
  cmsMutationSchema,
} from "@/features/admin/cms/cms-payload-schemas";
import { canEditContentEntity } from "@/lib/auth/rbac";
import type { requireAdminApiAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";
import {
  sanitizePlainText,
  sanitizeSlug,
} from "@/lib/validation/common";
import { revalidateAllPublicContent } from "@/lib/cache/public-cache";
import { changedPublicPaths, isPublicItemLive, queueIndexNow } from "@/lib/seo/indexnow";

export type CmsMutationInput = z.infer<typeof cmsMutationSchema>;
export type CmsMutationEntity = CmsMutationInput["entity"];
export type AdminAuthContext = Extract<
  Awaited<ReturnType<typeof requireAdminApiAuth>>,
  { ok: true }
>;

export interface CmsMutationContext<T extends CmsMutationEntity = CmsMutationEntity> {
  data: Extract<CmsMutationInput, { entity: T }>;
  auth: AdminAuthContext;
  canEditAny: boolean;
  canPublish: boolean;
  ip: string;
}

export function safeRevalidatePaths(paths: Array<string | undefined | null>): void {
  for (const p of paths) {
    if (!p) continue;
    try {
      revalidatePath(p);
    } catch {
      // No-op outside Next.js server request context
    }
  }
}

export async function saveBlogEntity(
  ctx: CmsMutationContext<"blog">
): Promise<NextResponse> {
  const { data, auth, canPublish, ip } = ctx;
  const existing = data.id ? await db.getBlogPostById(data.id) : null;
  if (
    existing &&
    !canEditContentEntity(
      auth.user,
      existing.authorId,
      auth.settings.rolePolicies
    )
  ) {
    return NextResponse.json(
      { error: "Authors may only edit their own draft articles." },
      { status: 403 }
    );
  }

  if (
    (data.status === "published" || data.status === "scheduled") &&
    !canPublish
  ) {
    return NextResponse.json(
      {
        error:
          "Your role cannot publish directly. Save as Draft or Submit for Review.",
      },
      { status: 403 }
    );
  }

  const slug = sanitizeSlug(data.slug);
  if (!slug) {
    return NextResponse.json({ error: "Invalid article slug." }, { status: 400 });
  }

  const words = data.contentMarkdown.trim().split(/\s+/).length;
  const readingTimeMinutes = Math.max(1, Math.round(words / 200));
  const now = new Date().toISOString();

  const revisions = existing?.revisions ? [...existing.revisions] : [];
  if (existing && existing.contentMarkdown !== data.contentMarkdown) {
    revisions.unshift({
      savedAt: now,
      savedBy: auth.user.name,
      title: existing.title,
      contentMarkdown: existing.contentMarkdown,
    });
  }

  const post: BlogPost = {
    id: existing?.id || `post_${randomBytes(6).toString("hex")}`,
    slug,
    title: sanitizePlainText(data.title, 160),
    excerpt: sanitizePlainText(data.excerpt, 400),
    contentMarkdown: data.contentMarkdown,
    category: sanitizePlainText(data.category, 60),
    tags: data.tags
      .map((t) => sanitizePlainText(t, 40))
      .filter(Boolean),
    authorId: existing?.authorId || auth.user.id,
    authorName: existing?.authorName || auth.user.name,
    featuredImageUrl: cleanAssetRef(data.featuredImageUrl),
    featuredImageAlt: sanitizePlainText(data.featuredImageAlt, 160),
    readingTimeMinutes,
    showTableOfContents: data.showTableOfContents,
    status: data.status,
    publishedAt:
      data.status === "published"
        ? existing?.publishedAt || now
        : null,
    scheduledFor: data.scheduledFor ?? null,
    revisions: revisions.slice(0, 15),
    seo: {
      seoTitle: data.seo?.seoTitle
        ? sanitizePlainText(data.seo.seoTitle, 120)
        : undefined,
      seoDescription: data.seo?.seoDescription
        ? sanitizePlainText(data.seo.seoDescription, 240)
        : undefined,
      noIndex: data.seo?.noIndex ?? false,
    },
    updatedAt: now,
  };

  const saved = await db.upsertBlogPost(post);
  revalidateAllPublicContent();
  safeRevalidatePaths([
    `/blog/${saved.slug}`,
    existing?.slug && existing.slug !== saved.slug
      ? `/blog/${existing.slug}`
      : null,
  ]);
  await db.recordAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: `blog.${saved.status}`,
    entityType: "blog",
    entityId: saved.id,
    summary: `Saved blog post "${saved.title}" (${saved.status}).`,
    ipAddress: ip,
  });
  await queueIndexNow({
    paths: changedPublicPaths({
      path: `/blog/${saved.slug}`,
      previousPath: existing?.slug ? `/blog/${existing.slug}` : null,
      wasLive: isPublicItemLive(existing),
      isLive: isPublicItemLive(saved),
      listPath: "/blog",
    }),
    actor: { id: auth.user.id, email: auth.user.email, role: auth.user.role, ip },
    reason: "blog post saved",
  });
  return NextResponse.json({ ok: true, item: saved });
}

export async function saveCaseStudyEntity(
  ctx: CmsMutationContext<"case_study">
): Promise<NextResponse> {
  const { data, auth, canPublish, ip } = ctx;
  if (
    data.workType === "verified_client" &&
    !data.clientPermissionGranted
  ) {
    return NextResponse.json(
      {
        error:
          "Verified Client Work requires explicit Client Permission Granted confirmation. Use Concept Demo or Internal Experiment otherwise.",
      },
      { status: 400 }
    );
  }
  if (data.status === "published" && !canPublish) {
    return NextResponse.json(
      { error: "Publishing case studies requires publish permission." },
      { status: 403 }
    );
  }

  const slug = sanitizeSlug(data.slug);
  const existingAll = await db.listCaseStudies(false);
  const existing = data.id
    ? existingAll.find((c) => c.id === data.id)
    : null;

  const item: CaseStudyItem = {
    id: existing?.id || `cs_${randomBytes(6).toString("hex")}`,
    slug,
    title: sanitizePlainText(data.title, 160),
    workType: data.workType,
    clientName: data.clientName
      ? sanitizePlainText(data.clientName, 120)
      : null,
    clientPermissionGranted: data.clientPermissionGranted,
    industry: sanitizePlainText(data.industry, 80),
    businessType: sanitizePlainText(data.businessType, 80),
    problemSummary: sanitizePlainText(data.problemSummary, 600),
    manualProcessBefore: data.manualProcessBefore
      .map((s) => sanitizePlainText(s, 240))
      .filter(Boolean),
    proposedAutomation: sanitizePlainText(data.proposedAutomation, 800),
    automatedWorkflowAfter: data.automatedWorkflowAfter
      .map((s) => sanitizePlainText(s, 240))
      .filter(Boolean),
    technologiesUsed: data.technologiesUsed
      .map((s) => sanitizePlainText(s, 60))
      .filter(Boolean),
    verifiedResults: data.verifiedResults
      .map((s) => sanitizePlainText(s, 240))
      .filter(Boolean),
    projectDuration: data.projectDuration
      ? sanitizePlainText(data.projectDuration, 60)
      : null,
    relatedServiceSlugs: data.relatedServiceSlugs,
    testimonialId: existing?.testimonialId ?? null,
    status: data.status,
    seo: data.seo ?? {},
    updatedAt: new Date().toISOString(),
  };

  const saved = await db.upsertCaseStudy(item);
  revalidateAllPublicContent();
  safeRevalidatePaths([
    `/case-studies/${saved.slug}`,
    existing?.slug && existing.slug !== saved.slug
      ? `/case-studies/${existing.slug}`
      : null,
    "/work",
  ]);
  await db.recordAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "case_study.saved",
    entityType: "case_study",
    entityId: saved.id,
    summary: `Saved case study "${saved.title}" [${saved.workType}, ${saved.status}].`,
    ipAddress: ip,
  });
  await queueIndexNow({
    paths: changedPublicPaths({
      path: `/case-studies/${saved.slug}`,
      previousPath: existing?.slug ? `/case-studies/${existing.slug}` : null,
      wasLive: isPublicItemLive(existing),
      isLive: isPublicItemLive(saved),
      listPath: "/case-studies",
    }),
    actor: { id: auth.user.id, email: auth.user.email, role: auth.user.role, ip },
    reason: "case study saved",
  });
  return NextResponse.json({ ok: true, item: saved });
}

export async function saveServiceEntity(
  ctx: CmsMutationContext<"service">
): Promise<NextResponse> {
  const { data, auth, canPublish, ip } = ctx;
  if (data.status === "published" && !canPublish) {
    return NextResponse.json(
      { error: "Publishing services requires publish permission." },
      { status: 403 }
    );
  }
  const existingAll = await db.listServices(false);
  const existing = data.id
    ? existingAll.find((s) => s.id === data.id)
    : null;

  const steps = (data.processSteps ?? [])
    .map((st) => ({
      title: sanitizePlainText(st.title, 120),
      description: sanitizePlainText(st.description, 400),
    }))
    .filter((st) => st.title);

  const item: ServiceItem = {
    id: existing?.id || `svc_${randomBytes(6).toString("hex")}`,
    slug: sanitizeSlug(data.slug),
    title: sanitizePlainText(data.title, 140),
    categorySlug: sanitizeSlug(data.categorySlug),
    categoryName: sanitizePlainText(data.categoryName, 80),
    isFlagshipPriority: data.isFlagshipPriority,
    badgeLabel: sanitizePlainText(data.badgeLabel, 60),
    shortSummary: sanitizePlainText(data.shortSummary, 400),
    problemStatement: sanitizePlainText(data.problemStatement, 800),
    solutionOverview: sanitizePlainText(data.solutionOverview, 800),
    processSteps: steps.length > 0 ? steps : existing?.processSteps ?? [
      {
        title: "Workflow Discovery",
        description: "Audit current bottlenecks and define deterministic rules.",
      },
      {
        title: "Implementation & Verification",
        description: "Deploy guardrailed automation with staging validation.",
      },
    ],
    benefits: data.benefits
      .map((b) => sanitizePlainText(b, 240))
      .filter(Boolean),
    useCases: data.useCases
      ? data.useCases
          .map((u) => ({
            industry: sanitizePlainText(u.industry, 80),
            scenario: sanitizePlainText(u.scenario, 400),
            outcome: sanitizePlainText(u.outcome, 200),
          }))
          .filter((u) => u.industry)
      : existing?.useCases ?? [],
    faqs: data.faqs
      ? data.faqs
          .map((f) => ({
            question: sanitizePlainText(f.question, 240),
            answer: sanitizePlainText(f.answer, 1500),
          }))
          .filter((f) => f.question && f.answer)
      : existing?.faqs ?? [],
    detail: data.detail ? sanitizeServiceDetail(data.detail) : existing?.detail,
    ctaLabel: sanitizePlainText(data.ctaLabel, 60),
    ctaHref: sanitizePlainText(data.ctaHref, 200),
    status: data.status,
    order: data.order,
    seo: data.seo ?? {},
    updatedAt: new Date().toISOString(),
  };

  const saved = await db.upsertService(item);
  revalidateAllPublicContent();
  safeRevalidatePaths([
    `/services/${saved.slug}`,
    existing?.slug && existing.slug !== saved.slug
      ? `/services/${existing.slug}`
      : null,
  ]);
  await db.recordAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "service.saved",
    entityType: "service",
    entityId: saved.id,
    summary: `Saved service "${saved.title}" (${saved.status}).`,
    ipAddress: ip,
  });
  await queueIndexNow({
    paths: changedPublicPaths({
      path: `/services/${saved.slug}`,
      previousPath: existing?.slug ? `/services/${existing.slug}` : null,
      wasLive: isPublicItemLive(existing),
      isLive: isPublicItemLive(saved),
      listPath: "/services",
    }),
    actor: { id: auth.user.id, email: auth.user.email, role: auth.user.role, ip },
    reason: "service saved",
  });
  return NextResponse.json({ ok: true, item: saved });
}

export async function saveFaqEntity(
  ctx: CmsMutationContext<"faq">
): Promise<NextResponse> {
  const { data, auth, canPublish, ip } = ctx;
  if (data.isPublished && !canPublish) {
    return NextResponse.json(
      { error: "Publishing FAQs requires publish permission." },
      { status: 403 }
    );
  }
  const item: FaqItem = {
    id: data.id || `faq_${randomBytes(6).toString("hex")}`,
    question: sanitizePlainText(data.question, 240),
    answer: sanitizePlainText(data.answer, 1500),
    category: sanitizePlainText(data.category, 60),
    order: data.order,
    isPublished: data.isPublished,
  };
  const saved = await db.upsertFaq(item);
  revalidateAllPublicContent();
  await db.recordAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "faq.saved",
    entityType: "faq",
    entityId: saved.id,
    summary: `Saved FAQ "${saved.question}".`,
    ipAddress: ip,
  });
  return NextResponse.json({ ok: true, item: saved });
}

export async function saveTestimonialEntity(
  ctx: CmsMutationContext<"testimonial">
): Promise<NextResponse> {
  const { data, auth, canPublish, ip } = ctx;
  if (data.isPublished && !canPublish) {
    return NextResponse.json(
      { error: "Publishing testimonials requires publish permission." },
      { status: 403 }
    );
  }
  const item: TestimonialItem = {
    id: data.id || `tst_${randomBytes(6).toString("hex")}`,
    authorName: sanitizePlainText(data.authorName, 80),
    authorRole: sanitizePlainText(data.authorRole, 80),
    companyName: sanitizePlainText(data.companyName, 100),
    country: sanitizePlainText(data.country, 60),
    quote: sanitizePlainText(data.quote, 800),
    isAuthorized: data.isAuthorized,
    isVerified: data.isVerified,
    isPublished: data.isPublished,
    createdAt: new Date().toISOString(),
  };
  const saved = await db.upsertTestimonial(item);
  revalidateAllPublicContent();
  await db.recordAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "testimonial.saved",
    entityType: "testimonial",
    entityId: saved.id,
    summary: `Saved testimonial from ${saved.authorName} (${saved.companyName}) [authorized=${saved.isAuthorized}, verified=${saved.isVerified}, published=${saved.isPublished}].`,
    ipAddress: ip,
  });
  return NextResponse.json({ ok: true, item: saved });
}

export async function saveTeamMemberEntity(
  ctx: CmsMutationContext<"team">
): Promise<NextResponse> {
  const { data, auth, canPublish, ip } = ctx;
// team
if (data.isPublished && !canPublish) {
  return NextResponse.json(
    { error: "Publishing team profiles requires publish permission." },
    { status: 403 }
  );
}
const member: TeamMember = {
  id: data.id || `tm_${randomBytes(6).toString("hex")}`,
  name: sanitizePlainText(data.name, 80),
  role: sanitizePlainText(data.role, 100),
  isFounder: data.isFounder,
  bio: sanitizePlainText(data.bio, 1200),
  focusAreas: data.focusAreas
    .map((f) => sanitizePlainText(f, 80))
    .filter(Boolean),
  regionsServed: data.regionsServed
    .map((r) => sanitizePlainText(r, 60))
    .filter(Boolean),
  avatarUrl: cleanAssetRef(data.avatarUrl),
  linkedinUrl: cleanAssetRef(data.linkedinUrl),
  order: data.order,
  isPublished: data.isPublished,
};
const saved = await db.upsertTeamMember(member);
revalidateAllPublicContent();
await db.recordAuditLog({
  actorId: auth.user.id,
  actorEmail: auth.user.email,
  actorRole: auth.user.role,
  action: "team.saved",
  entityType: "team",
  entityId: saved.id,
  summary: `Saved team profile "${saved.name}".`,
  ipAddress: ip,
});
return NextResponse.json({ ok: true, item: saved });
}

export async function deleteCmsEntity(
  ctx: { auth: AdminAuthContext; ip: string },
  entity: string,
  id: string
): Promise<NextResponse> {
  const { auth, ip } = ctx;
let deleted = false;
// Phase 43 (C3): remember the public URL of a live item before it is deleted.
let goneLivePath: string | null = null;
let goneListPath: string | null = null;
try {
  if (entity === "blog") {
    const post = await db.getBlogPostById(id);
    if (post && isPublicItemLive(post)) [goneLivePath, goneListPath] = [`/blog/${post.slug}`, "/blog"];
  } else if (entity === "case_study") {
    const cs = (await db.listCaseStudies(false)).find((c) => c.id === id);
    if (cs && isPublicItemLive(cs)) [goneLivePath, goneListPath] = [`/case-studies/${cs.slug}`, "/case-studies"];
  } else if (entity === "service") {
    const svc = (await db.listServices(false)).find((x) => x.id === id);
    if (svc && isPublicItemLive(svc)) [goneLivePath, goneListPath] = [`/services/${svc.slug}`, "/services"];
  }
} catch {
  // IndexNow is best-effort only.
}
switch (entity) {
  case "blog":
    deleted = await db.deleteBlogPost(id);
    break;
  case "case_study":
    deleted = await db.deleteCaseStudy(id);
    break;
  case "service":
    deleted = await db.deleteService(id);
    break;
  case "faq":
    deleted = await db.deleteFaq(id);
    break;
  case "testimonial":
    deleted = await db.deleteTestimonial(id);
    break;
  case "team":
    deleted = await db.deleteTeamMember(id);
    break;
  default:
    return NextResponse.json({ error: "Unknown CMS entity." }, { status: 400 });
}

if (!deleted) {
  return NextResponse.json({ error: "Item not found." }, { status: 404 });
}

revalidateAllPublicContent();

await db.recordAuditLog({
  actorId: auth.user.id,
  actorEmail: auth.user.email,
  actorRole: auth.user.role,
  action: `${entity}.deleted`,
  entityType: entity,
  entityId: id,
  summary: `Deleted ${entity} item (${id}).`,
  ipAddress: ip,
});
if (goneLivePath) {
  await queueIndexNow({
    paths: [goneLivePath, goneListPath],
    actor: { id: auth.user.id, email: auth.user.email, role: auth.user.role, ip },
    reason: `${entity} deleted`,
  });
}

return NextResponse.json({ ok: true });
}

/** Phase 22: plain-text sanitizing for the service detail overrides. */
function sanitizeServiceDetail(
  d: ServiceItem["detail"] & object
): NonNullable<ServiceItem["detail"]> {
  const list = (v: string[] | undefined, max: number) =>
    (v ?? []).map((x) => sanitizePlainText(x, max)).filter(Boolean);
  return {
    outcomeHeadline: sanitizePlainText(d.outcomeHeadline ?? "", 300),
    whatGetsAutomated: list(d.whatGetsAutomated, 240),
    staysHumanControlled: list(d.staysHumanControlled, 240),
    integrations: (d.integrations ?? [])
      .map((g) => ({ category: sanitizePlainText(g.category, 60), tools: list(g.tools, 60) }))
      .filter((g) => g.category && g.tools.length > 0),
    demoBadge: sanitizePlainText(d.demoBadge ?? "", 80),
    demoTitle: sanitizePlainText(d.demoTitle ?? "", 160),
    demoDescription: sanitizePlainText(d.demoDescription ?? "", 400),
    demoCtaLabel: sanitizePlainText(d.demoCtaLabel ?? "", 60),
  };
}
