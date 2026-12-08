import { z } from "@/lib/validation/zod";
import type { PublishStatus } from "@/types/content";
import { sanitizeSafeUrl } from "@/lib/validation/common";

export const PUBLISH_STATUSES: [PublishStatus, ...PublishStatus[]] = [
  "draft",
  "review",
  "published",
  "scheduled",
  "archived",
];

export const seoSchema = z
  .object({
    seoTitle: z.string().max(120).optional(),
    seoDescription: z.string().max(240).optional(),
    noIndex: z.boolean().optional(),
  })
  .optional();

export const blogPayloadSchema = z.object({
  entity: z.literal("blog"),
  id: z.string().max(80).optional(),
  slug: z.string().min(2).max(120),
  title: z.string().trim().min(3).max(160),
  excerpt: z.string().trim().min(10).max(400),
  contentMarkdown: z.string().trim().min(20).max(40000),
  category: z.string().trim().min(2).max(60),
  tags: z.array(z.string().max(40)).max(12).default([]),
  featuredImageUrl: z.string().max(400).nullable().optional(),
  featuredImageAlt: z.string().max(160).default(""),
  showTableOfContents: z.boolean().default(true),
  status: z.enum(PUBLISH_STATUSES),
  scheduledFor: z.string().max(64).nullable().optional(),
  seo: seoSchema,
});

export const caseStudyPayloadSchema = z.object({
  entity: z.literal("case_study"),
  id: z.string().max(80).optional(),
  slug: z.string().min(2).max(120),
  title: z.string().trim().min(3).max(160),
  workType: z.enum([
    "verified_client",
    "internal_experiment",
    "concept_demo",
    "planned_project",
  ]),
  clientName: z.string().max(120).nullable().optional(),
  clientPermissionGranted: z.boolean(),
  industry: z.string().trim().min(2).max(80),
  businessType: z.string().trim().min(2).max(80),
  problemSummary: z.string().trim().min(10).max(600),
  manualProcessBefore: z.array(z.string().max(240)).min(1).max(10),
  proposedAutomation: z.string().trim().min(10).max(800),
  automatedWorkflowAfter: z.array(z.string().max(240)).min(1).max(10),
  technologiesUsed: z.array(z.string().max(60)).min(1).max(15),
  verifiedResults: z.array(z.string().max(240)).min(1).max(10),
  projectDuration: z.string().max(60).nullable().optional(),
  relatedServiceSlugs: z.array(z.string().max(80)).max(8).default([]),
  status: z.enum(PUBLISH_STATUSES),
  seo: seoSchema,
});

export const servicePayloadSchema = z.object({
  entity: z.literal("service"),
  id: z.string().max(80).optional(),
  slug: z.string().min(2).max(120),
  title: z.string().trim().min(3).max(140),
  categorySlug: z.string().trim().min(2).max(80),
  categoryName: z.string().trim().min(2).max(80),
  isFlagshipPriority: z.boolean(),
  badgeLabel: z.string().trim().min(2).max(60),
  shortSummary: z.string().trim().min(10).max(400),
  problemStatement: z.string().trim().min(10).max(800),
  solutionOverview: z.string().trim().min(10).max(800),
  benefits: z.array(z.string().max(240)).min(1).max(10),
  // Phase 22: detail-page content (optional so older clients keep working).
  processSteps: z
    .array(z.object({ title: z.string().max(120), description: z.string().max(400) }))
    .max(12)
    .optional(),
  useCases: z
    .array(
      z.object({
        industry: z.string().max(80),
        scenario: z.string().max(400),
        outcome: z.string().max(200),
      })
    )
    .max(10)
    .optional(),
  faqs: z
    .array(z.object({ question: z.string().max(240), answer: z.string().max(1500) }))
    .max(15)
    .optional(),
  detail: z
    .object({
      outcomeHeadline: z.string().max(300).optional(),
      whatGetsAutomated: z.array(z.string().max(240)).max(10).optional(),
      staysHumanControlled: z.array(z.string().max(240)).max(10).optional(),
      integrations: z
        .array(z.object({ category: z.string().max(60), tools: z.array(z.string().max(60)).max(12) }))
        .max(8)
        .optional(),
      demoBadge: z.string().max(80).optional(),
      demoTitle: z.string().max(160).optional(),
      demoDescription: z.string().max(400).optional(),
      demoCtaLabel: z.string().max(60).optional(),
    })
    .optional(),
  ctaLabel: z.string().trim().min(2).max(60),
  ctaHref: z.string().trim().min(1).max(200),
  order: z.number().int().min(0).max(100),
  status: z.enum(PUBLISH_STATUSES),
  seo: seoSchema,
});

export const faqPayloadSchema = z.object({
  entity: z.literal("faq"),
  id: z.string().max(80).optional(),
  question: z.string().trim().min(5).max(240),
  answer: z.string().trim().min(10).max(1500),
  category: z.string().trim().min(2).max(60),
  order: z.number().int().min(0).max(200),
  isPublished: z.boolean(),
});

export const testimonialPayloadSchema = z.object({
  entity: z.literal("testimonial"),
  id: z.string().max(80).optional(),
  authorName: z.string().trim().min(2).max(80),
  authorRole: z.string().trim().min(2).max(80),
  companyName: z.string().trim().min(2).max(100),
  country: z.string().trim().min(2).max(60),
  quote: z.string().trim().min(12).max(800),
  isAuthorized: z.boolean(),
  isVerified: z.boolean(),
  isPublished: z.boolean(),
});

export const teamPayloadSchema = z.object({
  entity: z.literal("team"),
  id: z.string().max(80).optional(),
  name: z.string().trim().min(2).max(80),
  role: z.string().trim().min(2).max(100),
  isFounder: z.boolean(),
  bio: z.string().trim().min(10).max(1200),
  focusAreas: z.array(z.string().max(80)).min(1).max(10),
  regionsServed: z.array(z.string().max(60)).min(1).max(10),
  avatarUrl: z.string().max(400).nullable().optional(),
  linkedinUrl: z.string().max(400).nullable().optional(),
  order: z.number().int().min(0).max(100),
  isPublished: z.boolean(),
});

export const cmsMutationSchema = z.discriminatedUnion("entity", [
  blogPayloadSchema,
  caseStudyPayloadSchema,
  servicePayloadSchema,
  faqPayloadSchema,
  testimonialPayloadSchema,
  teamPayloadSchema,
]);

export function cleanAssetRef(raw?: string | null): string | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return /[<>'"\\]/.test(trimmed) ? null : trimmed;
  }
  return sanitizeSafeUrl(trimmed);
}
