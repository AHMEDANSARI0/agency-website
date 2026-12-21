import type postgres from "postgres";
import type {
  BlogPost,
  CaseStudyItem,
  FaqItem,
  PageDocument,
  ServiceCategoryPillar,
  ServiceItem,
  TeamMember,
  TestimonialItem,
} from "@/types/content";
import { createInitialSeedSnapshot } from "../seed-data";
import { resolveLiveUpdatedAt } from "@/lib/pages/page-live-stamp";
import { pageLiveFingerprint } from "@/lib/pages/page-live-stamp";
import {
  readLocalSnapshot,
  writeLocalSnapshot,
} from "../local-snapshot";
import {
  dedupeInFlight,
  forgetPgKvBundle,
  clearPgMemoryCaches,
  invalidatePgPublicCatalog,
  loadPostgresKvBundle,
  loadPostgresAdminContentBundle,
  loadPostgresPublicCatalogBundle,
  type PostgresAdminContentBundle,
  runWithDbFallback,
} from "../runtime";

/**
 * Phase 34: every "all items" content list (Admin) shares one in-flight bundle load that
 * takes a single database slot — six lists requested together cost one round trip.
 * Local-file mode returns exactly what the individual local lists returned before.
 */
function loadAdminContentBundle(): Promise<PostgresAdminContentBundle> {
  return dedupeInFlight("admin_content_bundle", () =>
    runWithDbFallback(
      (sql) => loadPostgresAdminContentBundle(sql),
      () => {
        const snap = readLocalSnapshot();
        return {
          services: [...snap.services].sort((a, b) => a.order - b.order),
          caseStudies: snap.caseStudies,
          blogPosts: snap.blogPosts,
          faqs: [...snap.faqs].sort((a, b) => a.order - b.order),
          testimonials: snap.testimonials,
          teamMembers: [...snap.teamMembers].sort((a, b) => a.order - b.order),
        };
      }
    )
  );
}

export const catalogRepository = {
  async getServicePillars(): Promise<ServiceCategoryPillar[]> {
    return dedupeInFlight("service_pillars", () =>
      runWithDbFallback(
        async (sql) => {
          const kv = await loadPostgresKvBundle(sql);
          if (kv.servicePillars) return kv.servicePillars;
          const fallback = createInitialSeedSnapshot().servicePillars;
          await sql`
            INSERT INTO kv_configs (key, payload, updated_at)
            VALUES ('service_pillars', ${sql.json(fallback as unknown as postgres.JSONValue)}, NOW())
            ON CONFLICT (key) DO NOTHING
          `.catch(() => undefined);
          forgetPgKvBundle();
          return fallback;
        },
        () => readLocalSnapshot().servicePillars
      )
    );
  },

  async listServices(onlyPublished = false): Promise<ServiceItem[]> {
    // Phase 34: the full list (drafts included) comes from one shared Admin bundle query.
    if (!onlyPublished) return (await loadAdminContentBundle()).services;
    return dedupeInFlight(`list_services_${onlyPublished}`, () =>
      runWithDbFallback(
        async (sql) => {
          const catalog = await loadPostgresPublicCatalogBundle(sql);
          return catalog.services;
        },
        () => {
          const all = readLocalSnapshot().services;
          return (
            onlyPublished ? all.filter((s) => s.status === "published") : all
          ).sort((a, b) => a.order - b.order);
        }
      )
    );
  },

  async getServiceBySlug(slug: string): Promise<ServiceItem | null> {
    return dedupeInFlight(`service_slug_${slug}`, () =>
      runWithDbFallback(
        async (sql) => {
          const catalog = await loadPostgresPublicCatalogBundle(sql);
          const publishedMatch = catalog.services.find((s) => s.slug === slug);
          if (publishedMatch) return publishedMatch;
          const rows = await sql<{ payload: ServiceItem }[]>`
            SELECT payload FROM services WHERE slug = ${slug} LIMIT 1
          `;
          return rows[0]?.payload ?? null;
        },
        () => readLocalSnapshot().services.find((s) => s.slug === slug) ?? null
      )
    );
  },

  async upsertService(service: ServiceItem): Promise<ServiceItem> {
    const next: ServiceItem = {
      ...service,
      updatedAt: new Date().toISOString(),
    };
    invalidatePgPublicCatalog();
    return runWithDbFallback(
      async (sql) => {
        await sql`
          INSERT INTO services (id, slug, title, category_slug, is_flagship_priority, status, sort_order, payload, updated_at)
          VALUES (
            ${next.id},
            ${next.slug},
            ${next.title},
            ${next.categorySlug},
            ${next.isFlagshipPriority},
            ${next.status},
            ${next.order},
            ${sql.json(next as unknown as postgres.JSONValue)},
            ${next.updatedAt}
          )
          ON CONFLICT (id) DO UPDATE SET
            slug = EXCLUDED.slug,
            title = EXCLUDED.title,
            category_slug = EXCLUDED.category_slug,
            is_flagship_priority = EXCLUDED.is_flagship_priority,
            status = EXCLUDED.status,
            sort_order = EXCLUDED.sort_order,
            payload = EXCLUDED.payload,
            updated_at = EXCLUDED.updated_at
        `;
        invalidatePgPublicCatalog();
        return next;
      },
      () => {
        const snap = readLocalSnapshot();
        const idx = snap.services.findIndex((s) => s.id === next.id);
        if (idx >= 0) snap.services[idx] = next;
        else snap.services.push(next);
        writeLocalSnapshot(snap);
        return next;
      }
    );
  },

  async deleteService(id: string): Promise<boolean> {
    invalidatePgPublicCatalog();
    return runWithDbFallback(
      async (sql) => {
        const res = await sql`DELETE FROM services WHERE id = ${id}`;
        invalidatePgPublicCatalog();
        return res.count > 0;
      },
      () => {
        const snap = readLocalSnapshot();
        const before = snap.services.length;
        snap.services = snap.services.filter((s) => s.id !== id);
        if (snap.services.length === before) return false;
        writeLocalSnapshot(snap);
        return true;
      }
    );
  },

  async listCaseStudies(onlyPublished = false): Promise<CaseStudyItem[]> {
    // Phase 34: the full list (drafts included) comes from one shared Admin bundle query.
    if (!onlyPublished) return (await loadAdminContentBundle()).caseStudies;
    return dedupeInFlight(`list_cases_${onlyPublished}`, () =>
      runWithDbFallback(
        async (sql) => {
          const catalog = await loadPostgresPublicCatalogBundle(sql);
          return catalog.caseStudies;
        },
        () => {
          const all = readLocalSnapshot().caseStudies;
          return onlyPublished
            ? all.filter((c) => c.status === "published")
            : all;
        }
      )
    );
  },

  async getCaseStudyBySlug(
    slug: string,
    onlyPublished = false
  ): Promise<CaseStudyItem | null> {
    return dedupeInFlight(`case_slug_${slug}_${onlyPublished}`, () =>
      runWithDbFallback(
        async (sql) => {
          const catalog = await loadPostgresPublicCatalogBundle(sql);
          const publishedMatch = catalog.caseStudies.find(
            (c) => c.slug === slug
          );
          if (publishedMatch) return publishedMatch;
          if (onlyPublished) return null;
          const rows = await sql<{ payload: CaseStudyItem }[]>`
            SELECT payload FROM case_studies
            WHERE slug = ${slug}
            LIMIT 1
          `;
          return rows[0]?.payload ?? null;
        },
        () => {
          const match = readLocalSnapshot().caseStudies.find(
            (c) => c.slug === slug
          );
          if (!match) return null;
          if (onlyPublished && match.status !== "published") return null;
          return match;
        }
      )
    );
  },

  async upsertCaseStudy(item: CaseStudyItem): Promise<CaseStudyItem> {
    const next: CaseStudyItem = {
      ...item,
      updatedAt: new Date().toISOString(),
    };
    invalidatePgPublicCatalog();
    return runWithDbFallback(
      async (sql) => {
        await sql`
          INSERT INTO case_studies (id, slug, title, work_type, status, payload, updated_at)
          VALUES (
            ${next.id},
            ${next.slug},
            ${next.title},
            ${next.workType},
            ${next.status},
            ${sql.json(next as unknown as postgres.JSONValue)},
            ${next.updatedAt}
          )
          ON CONFLICT (id) DO UPDATE SET
            slug = EXCLUDED.slug,
            title = EXCLUDED.title,
            work_type = EXCLUDED.work_type,
            status = EXCLUDED.status,
            payload = EXCLUDED.payload,
            updated_at = EXCLUDED.updated_at
        `;
        invalidatePgPublicCatalog();
        return next;
      },
      () => {
        const snap = readLocalSnapshot();
        const idx = snap.caseStudies.findIndex((c) => c.id === next.id);
        if (idx >= 0) snap.caseStudies[idx] = next;
        else snap.caseStudies.unshift(next);
        writeLocalSnapshot(snap);
        return next;
      }
    );
  },

  async deleteCaseStudy(id: string): Promise<boolean> {
    invalidatePgPublicCatalog();
    return runWithDbFallback(
      async (sql) => {
        const res = await sql`DELETE FROM case_studies WHERE id = ${id}`;
        invalidatePgPublicCatalog();
        return res.count > 0;
      },
      () => {
        const snap = readLocalSnapshot();
        const before = snap.caseStudies.length;
        snap.caseStudies = snap.caseStudies.filter((c) => c.id !== id);
        if (snap.caseStudies.length === before) return false;
        writeLocalSnapshot(snap);
        return true;
      }
    );
  },

  async listBlogPosts(onlyPublished = false): Promise<BlogPost[]> {
    // Phase 34: the full list (drafts included) comes from one shared Admin bundle query.
    if (!onlyPublished) return (await loadAdminContentBundle()).blogPosts;
    return dedupeInFlight(`list_posts_${onlyPublished}`, () =>
      runWithDbFallback(
        async (sql) => {
          const catalog = await loadPostgresPublicCatalogBundle(sql);
          return catalog.blogPosts;
        },
        () => {
          const all = readLocalSnapshot().blogPosts;
          return onlyPublished
            ? all.filter((p) => p.status === "published")
            : all;
        }
      )
    );
  },

  async getBlogPostBySlug(
    slug: string,
    onlyPublished = false
  ): Promise<BlogPost | null> {
    return dedupeInFlight(`post_slug_${slug}_${onlyPublished}`, () =>
      runWithDbFallback(
        async (sql) => {
          const catalog = await loadPostgresPublicCatalogBundle(sql);
          const publishedMatch = catalog.blogPosts.find((p) => p.slug === slug);
          if (publishedMatch) return publishedMatch;
          if (onlyPublished) return null;
          const rows = await sql<{ payload: BlogPost }[]>`
            SELECT payload FROM blog_posts
            WHERE slug = ${slug}
            LIMIT 1
          `;
          return rows[0]?.payload ?? null;
        },
        () => {
          const match = readLocalSnapshot().blogPosts.find(
            (p) => p.slug === slug
          );
          if (!match) return null;
          if (onlyPublished && match.status !== "published") return null;
          return match;
        }
      )
    );
  },

  async getBlogPostById(id: string): Promise<BlogPost | null> {
    return runWithDbFallback(
      async (sql) => {
        const rows = await sql<{ payload: BlogPost }[]>`
          SELECT payload FROM blog_posts WHERE id = ${id} LIMIT 1
        `;
        return rows[0]?.payload ?? null;
      },
      () => readLocalSnapshot().blogPosts.find((p) => p.id === id) ?? null
    );
  },

  async upsertBlogPost(post: BlogPost): Promise<BlogPost> {
    const next: BlogPost = { ...post, updatedAt: new Date().toISOString() };
    invalidatePgPublicCatalog();
    return runWithDbFallback(
      async (sql) => {
        await sql`
          INSERT INTO blog_posts (id, slug, title, category, author_id, status, published_at, payload, updated_at)
          VALUES (
            ${next.id},
            ${next.slug},
            ${next.title},
            ${next.category},
            ${next.authorId},
            ${next.status},
            ${next.publishedAt},
            ${sql.json(next as unknown as postgres.JSONValue)},
            ${next.updatedAt}
          )
          ON CONFLICT (id) DO UPDATE SET
            slug = EXCLUDED.slug,
            title = EXCLUDED.title,
            category = EXCLUDED.category,
            status = EXCLUDED.status,
            published_at = EXCLUDED.published_at,
            payload = EXCLUDED.payload,
            updated_at = EXCLUDED.updated_at
        `;
        invalidatePgPublicCatalog();
        return next;
      },
      () => {
        const snap = readLocalSnapshot();
        const idx = snap.blogPosts.findIndex((b) => b.id === next.id);
        if (idx >= 0) snap.blogPosts[idx] = next;
        else snap.blogPosts.unshift(next);
        writeLocalSnapshot(snap);
        return next;
      }
    );
  },

  async deleteBlogPost(id: string): Promise<boolean> {
    invalidatePgPublicCatalog();
    return runWithDbFallback(
      async (sql) => {
        const res = await sql`DELETE FROM blog_posts WHERE id = ${id}`;
        invalidatePgPublicCatalog();
        return res.count > 0;
      },
      () => {
        const snap = readLocalSnapshot();
        const before = snap.blogPosts.length;
        snap.blogPosts = snap.blogPosts.filter((b) => b.id !== id);
        if (snap.blogPosts.length === before) return false;
        writeLocalSnapshot(snap);
        return true;
      }
    );
  },

  async listFaqs(onlyPublished = false): Promise<FaqItem[]> {
    // Phase 34: the full list (drafts included) comes from one shared Admin bundle query.
    if (!onlyPublished) return (await loadAdminContentBundle()).faqs;
    return dedupeInFlight(`list_faqs_${onlyPublished}`, () =>
      runWithDbFallback(
        async (sql) => {
          const catalog = await loadPostgresPublicCatalogBundle(sql);
          return catalog.faqs;
        },
        () => {
          const all = readLocalSnapshot().faqs;
          return (onlyPublished ? all.filter((f) => f.isPublished) : all).sort(
            (a, b) => a.order - b.order
          );
        }
      )
    );
  },

  async upsertFaq(faq: FaqItem): Promise<FaqItem> {
    invalidatePgPublicCatalog();
    return runWithDbFallback(
      async (sql) => {
        await sql`
          INSERT INTO faqs (id, category, sort_order, is_published, question, answer)
          VALUES (${faq.id}, ${faq.category}, ${faq.order}, ${faq.isPublished}, ${faq.question}, ${faq.answer})
          ON CONFLICT (id) DO UPDATE SET
            category = EXCLUDED.category,
            sort_order = EXCLUDED.sort_order,
            is_published = EXCLUDED.is_published,
            question = EXCLUDED.question,
            answer = EXCLUDED.answer
        `;
        invalidatePgPublicCatalog();
        return faq;
      },
      () => {
        const snap = readLocalSnapshot();
        const idx = snap.faqs.findIndex((f) => f.id === faq.id);
        if (idx >= 0) snap.faqs[idx] = faq;
        else snap.faqs.push(faq);
        writeLocalSnapshot(snap);
        return faq;
      }
    );
  },

  async deleteFaq(id: string): Promise<boolean> {
    invalidatePgPublicCatalog();
    return runWithDbFallback(
      async (sql) => {
        const res = await sql`DELETE FROM faqs WHERE id = ${id}`;
        invalidatePgPublicCatalog();
        return res.count > 0;
      },
      () => {
        const snap = readLocalSnapshot();
        const before = snap.faqs.length;
        snap.faqs = snap.faqs.filter((f) => f.id !== id);
        if (snap.faqs.length === before) return false;
        writeLocalSnapshot(snap);
        return true;
      }
    );
  },

  async listTestimonials(onlyPublicVerified = false): Promise<TestimonialItem[]> {
    // Phase 34: the full list (drafts included) comes from one shared Admin bundle query.
    if (!onlyPublicVerified) return (await loadAdminContentBundle()).testimonials;
    return dedupeInFlight(`list_testimonials_${onlyPublicVerified}`, () =>
      runWithDbFallback(
        async (sql) => {
          const catalog = await loadPostgresPublicCatalogBundle(sql);
          return catalog.testimonials;
        },
        () => {
          const all = readLocalSnapshot().testimonials;
          return onlyPublicVerified
            ? all.filter((t) => t.isPublished && t.isAuthorized && t.isVerified)
            : all;
        }
      )
    );
  },

  async upsertTestimonial(item: TestimonialItem): Promise<TestimonialItem> {
    invalidatePgPublicCatalog();
    return runWithDbFallback(
      async (sql) => {
        await sql`
          INSERT INTO testimonials (id, is_authorized, is_verified, is_published, payload, created_at)
          VALUES (
            ${item.id},
            ${item.isAuthorized},
            ${item.isVerified},
            ${item.isPublished},
            ${sql.json(item as unknown as postgres.JSONValue)},
            ${item.createdAt}
          )
          ON CONFLICT (id) DO UPDATE SET
            is_authorized = EXCLUDED.is_authorized,
            is_verified = EXCLUDED.is_verified,
            is_published = EXCLUDED.is_published,
            payload = EXCLUDED.payload
        `;
        invalidatePgPublicCatalog();
        return item;
      },
      () => {
        const snap = readLocalSnapshot();
        const idx = snap.testimonials.findIndex((t) => t.id === item.id);
        if (idx >= 0) snap.testimonials[idx] = item;
        else snap.testimonials.unshift(item);
        writeLocalSnapshot(snap);
        return item;
      }
    );
  },

  async deleteTestimonial(id: string): Promise<boolean> {
    invalidatePgPublicCatalog();
    return runWithDbFallback(
      async (sql) => {
        const res = await sql`DELETE FROM testimonials WHERE id = ${id}`;
        invalidatePgPublicCatalog();
        return res.count > 0;
      },
      () => {
        const snap = readLocalSnapshot();
        const before = snap.testimonials.length;
        snap.testimonials = snap.testimonials.filter((t) => t.id !== id);
        if (snap.testimonials.length === before) return false;
        writeLocalSnapshot(snap);
        return true;
      }
    );
  },

  async listTeamMembers(onlyPublished = false): Promise<TeamMember[]> {
    // Phase 34: the full list (drafts included) comes from one shared Admin bundle query.
    if (!onlyPublished) return (await loadAdminContentBundle()).teamMembers;
    return dedupeInFlight(`list_team_${onlyPublished}`, () =>
      runWithDbFallback(
        async (sql) => {
          const catalog = await loadPostgresPublicCatalogBundle(sql);
          return catalog.teamMembers;
        },
        () => {
          const all = readLocalSnapshot().teamMembers;
          return (onlyPublished ? all.filter((m) => m.isPublished) : all).sort(
            (a, b) => a.order - b.order
          );
        }
      )
    );
  },

  async upsertTeamMember(member: TeamMember): Promise<TeamMember> {
    invalidatePgPublicCatalog();
    return runWithDbFallback(
      async (sql) => {
        await sql`
          INSERT INTO team_members (id, is_founder, sort_order, is_published, payload)
          VALUES (
            ${member.id},
            ${member.isFounder},
            ${member.order},
            ${member.isPublished},
            ${sql.json(member as unknown as postgres.JSONValue)}
          )
          ON CONFLICT (id) DO UPDATE SET
            is_founder = EXCLUDED.is_founder,
            sort_order = EXCLUDED.sort_order,
            is_published = EXCLUDED.is_published,
            payload = EXCLUDED.payload
        `;
        invalidatePgPublicCatalog();
        return member;
      },
      () => {
        const snap = readLocalSnapshot();
        const idx = snap.teamMembers.findIndex((m) => m.id === member.id);
        if (idx >= 0) snap.teamMembers[idx] = member;
        else snap.teamMembers.push(member);
        writeLocalSnapshot(snap);
        return member;
      }
    );
  },

  async deleteTeamMember(id: string): Promise<boolean> {
    invalidatePgPublicCatalog();
    return runWithDbFallback(
      async (sql) => {
        const res = await sql`DELETE FROM team_members WHERE id = ${id}`;
        invalidatePgPublicCatalog();
        return res.count > 0;
      },
      () => {
        const snap = readLocalSnapshot();
        const before = snap.teamMembers.length;
        snap.teamMembers = snap.teamMembers.filter((m) => m.id !== id);
        if (snap.teamMembers.length === before) return false;
        writeLocalSnapshot(snap);
        return true;
      }
    );
  },

  async listPages(): Promise<PageDocument[]> {
    return dedupeInFlight("list_pages", () =>
      runWithDbFallback(
        async (sql) => {
          const catalog = await loadPostgresPublicCatalogBundle(sql);
          return catalog.pages;
        },
        () => readLocalSnapshot().pages
      )
    );
  },

  async getPageBySlug(slug: string): Promise<PageDocument | null> {
    return dedupeInFlight(`page_slug_${slug}`, () =>
      runWithDbFallback(
        async (sql) => {
          const catalog = await loadPostgresPublicCatalogBundle(sql);
          return catalog.pages.find((p) => p.slug === slug) ?? null;
        },
        () => readLocalSnapshot().pages.find((p) => p.slug === slug) ?? null
      )
    );
  },

  async deletePage(slug: string): Promise<boolean> {
    invalidatePgPublicCatalog();
    return runWithDbFallback(
      async (sql) => {
        const res = await sql`DELETE FROM pages WHERE slug = ${slug}`;
        invalidatePgPublicCatalog();
        return res.count > 0;
      },
      () => {
        const snap = readLocalSnapshot();
        const before = snap.pages.length;
        snap.pages = snap.pages.filter((p) => p.slug !== slug);
        if (snap.pages.length === before) return false;
        writeLocalSnapshot(snap);
        return true;
      }
    );
  },

  async savePage(page: PageDocument): Promise<PageDocument> {
    const now = new Date().toISOString();
    // Phase 43 (C2): keep the sitemap lastmod tied to real live-content changes.
    let previous: PageDocument | null = null;
    try {
      previous = await catalogRepository.getPageBySlug(page.slug);
    } catch {
      previous = null;
    }
    const liveUpdatedAt = resolveLiveUpdatedAt(page, previous, now);
    const next: PageDocument = { ...page, updatedAt: now, ...(liveUpdatedAt ? { liveUpdatedAt } : {}) };
    // Phase 49 (speed): a draft save changes nothing visitors see, so it only
    // forgets this server's memory copy — no page revalidation, no CDN purge.
    const liveChanged = !previous || previous.slug !== next.slug || pageLiveFingerprint(previous) !== pageLiveFingerprint(next);
    const forget = liveChanged ? invalidatePgPublicCatalog : clearPgMemoryCaches;
    forget();
    return runWithDbFallback(
      async (sql) => {
        await sql`
          INSERT INTO pages (id, slug, title, status, payload, updated_at)
          VALUES (
            ${next.id},
            ${next.slug},
            ${next.title},
            ${next.status},
            ${sql.json(next as unknown as postgres.JSONValue)},
            ${next.updatedAt}
          )
          ON CONFLICT (id) DO UPDATE SET
            slug = EXCLUDED.slug,
            title = EXCLUDED.title,
            status = EXCLUDED.status,
            payload = EXCLUDED.payload,
            updated_at = EXCLUDED.updated_at
        `;
        forget();
        return next;
      },
      () => {
        const snap = readLocalSnapshot();
        const idx = snap.pages.findIndex(
          (p) => p.id === next.id || p.slug === next.slug
        );
        if (idx >= 0) snap.pages[idx] = next;
        else snap.pages.push(next);
        writeLocalSnapshot(snap);
        return next;
      }
    );
  },

};
