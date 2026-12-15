import React from "react";
import type { CaseStudyItem, PageSectionBlock, SiteSettings, TestimonialItem } from "@/types/content";
import {
  getCachedPageBySlug,
  getCachedPublishedCaseStudies,
  getCachedPublishedTestimonials,
} from "@/lib/cache/public-cache";
import { resolveOwnerValues } from "@/lib/owner-config";
import { resolveLocationLine } from "@/lib/site/location-line";
import { NeuralHome } from "@/components/sections/neural/NeuralHome";
import type { NeuralHomeData } from "@/components/sections/neural/NeuralSectionsB";
import { NEURAL_HOME_SLUG, neuralBlockKind } from "@/features/home-neural/neural-blocks";
import { buildNeuralHomeSections } from "@/features/home-neural/neural-defaults";

const WORK_TYPE_TAG: Record<string, string> = {
  verified_client: "Client project",
  internal_experiment: "Prototype",
  concept_demo: "Concept demo",
  planned_project: "Blueprint",
};

function caseCards(items: CaseStudyItem[]): NeuralHomeData["caseStudies"] {
  return items.slice(0, 2).map((c) => ({
    id: c.id,
    title: c.title,
    href: `/case-studies/${c.slug}`,
    tags: [WORK_TYPE_TAG[c.workType] ?? "Case study", c.industry].filter(Boolean).slice(0, 2),
    date: c.updatedAt,
    imageUrl: "",
  }));
}

function quotes(items: TestimonialItem[]): NeuralHomeData["testimonials"] {
  return items
    .filter((t) => t.isPublished && t.isAuthorized && t.isVerified && t.quote.trim())
    .slice(0, 6)
    .map((t) => ({
      id: t.id,
      quote: t.quote,
      author: [t.authorName, [t.authorRole, t.companyName].filter(Boolean).join(" of ")].filter(Boolean).join(", "),
    }));
}

/** Loads the live data a set of neural blocks needs (case studies, quotes, contact). */
export async function loadNeuralHomeData(settings: SiteSettings, sections: PageSectionBlock[]): Promise<NeuralHomeData> {
  const kinds = new Set(sections.filter((s) => s.isVisible).map(neuralBlockKind));
  const [caseStudies, testimonials] = await Promise.all([
    kinds.has("cases") ? getCachedPublishedCaseStudies() : Promise.resolve([]),
    kinds.has("testimonials") ? getCachedPublishedTestimonials() : Promise.resolve([]),
  ]);
  const { values } = resolveOwnerValues(settings, []);
  return {
    contactEmail: values.contactEmail,
    supportHours: settings.supportHours?.includes("{{") ? "" : settings.supportHours ?? "",
    caseStudies: caseCards(caseStudies),
    caseStudyHrefs: caseStudies.map((c) => `/case-studies/${c.slug}`),
    testimonials: quotes(testimonials),
    location: resolveLocationLine(settings),
  };
}

/** "/" when the owner switched the live home to the new design. */
export async function NeuralHomePage({ settings }: { settings: SiteSettings }) {
  const page = await getCachedPageBySlug(NEURAL_HOME_SLUG);
  const sections = page?.sections?.length ? page.sections : buildNeuralHomeSections();
  const data = await loadNeuralHomeData(settings, sections);
  return <NeuralHome sections={sections} data={data} />;
}
