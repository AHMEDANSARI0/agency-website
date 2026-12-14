import React from "react";
import { notFound } from "next/navigation";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import { CmsWorkspaceClient } from "@/features/admin/CmsWorkspaceClient";
import { hasPermission } from "@/lib/auth/rbac";
import { requireAdminPageAuth } from "@/lib/auth/server";
import { adminContentRouteBySlug } from "@/lib/admin/content-routes";
import { db } from "@/lib/database";
import type { CmsTab } from "@/features/admin/cms/cms-helpers";

interface AdminContentPageProps {
  params: Promise<{ type: string }>;
}

const CONTENT_PERMISSIONS = [
  "content:create_draft",
  "content:edit_own",
  "content:edit_any",
  "content:publish",
] as const;

/**
 * Phase 35 — one Admin sidebar page per content library:
 * /admin/content/blog · services · case-studies · faqs · testimonials · team.
 */
export default async function AdminContentPage({ params }: AdminContentPageProps) {
  const route = adminContentRouteBySlug((await params).type);
  if (!route) notFound();

  const { user, settings } = await requireAdminPageAuth("dashboard:view");
  const can = (permission: Parameters<typeof hasPermission>[1]) =>
    hasPermission(user.role, permission, settings.rolePolicies);
  const canManageContent = CONTENT_PERMISSIONS.some((permission) => can(permission));
  const canEditAny = can("content:edit_any");
  const canPublish = can("content:publish");

  // Authors (no edit_any) only manage their own blog posts.
  if (!canManageContent || (route.tab !== "blog" && !canEditAny)) {
    return <AccessDeniedCard role={user.role} moduleName={route.label} />;
  }

  const tab = route.tab as CmsTab;
  const empty = Promise.resolve([]);
  const [blogPosts, caseStudies, services, faqs, testimonials, teamMembers] = await Promise.all([
    tab === "blog" ? db.listBlogPosts(false) : empty,
    tab === "case_study" ? db.listCaseStudies(false) : empty,
    tab === "service" ? db.listServices(false) : empty,
    tab === "faq" ? db.listFaqs(false) : empty,
    tab === "testimonial" ? db.listTestimonials(false) : empty,
    tab === "team" ? db.listTeamMembers(false) : empty,
  ]);
  const visibleBlogPosts = canEditAny
    ? blogPosts
    : blogPosts.filter((post) => post.authorId === user.id);

  return (
    <div className="space-y-6">
      <div>
        <p className="t-eyebrow text-primary">Content</p>
        <h1 className="mt-1 text-2xl font-medium tracking-tight text-ink-heading">{route.label}</h1>
        <p className="mt-1 text-sm text-ink-muted">
          {route.description}. Publishing here updates the live site — no theme editor needed.
        </p>
      </div>
      <CmsWorkspaceClient
        key={tab}
        initialTab={tab}
        initialBlogPosts={visibleBlogPosts}
        initialCaseStudies={caseStudies}
        initialServices={services}
        initialFaqs={faqs}
        initialTestimonials={testimonials}
        initialTeamMembers={teamMembers}
        canPublish={canPublish}
        canEditAny={canEditAny}
        embedded
      />
    </div>
  );
}
