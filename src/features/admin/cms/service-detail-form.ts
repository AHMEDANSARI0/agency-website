import type { ServiceDetailOverrides, ServiceItem } from "@/types/content";
import { getServiceConversionBlueprint } from "@/features/services/blueprint";

/**
 * Phase 22 — service detail page content in the CMS form. Lists are edited as
 * one item per line; multi-part rows use " | " between parts and integrations
 * use "Category: Tool, Tool". The form is prefilled with what the page shows
 * today, so saving without changes keeps the page identical.
 */
export interface ServiceDetailFormState {
  processStepsText: string;
  useCasesText: string;
  faqsText: string;
  outcomeHeadline: string;
  automatedText: string;
  humanText: string;
  integrationsText: string;
  demoBadge: string;
  demoTitle: string;
  demoDescription: string;
  demoCtaLabel: string;
}

const rows = (text: string) =>
  text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
const parts = (line: string) => line.split("|").map((p) => p.trim());

export function serviceDetailToForm(svc?: ServiceItem): ServiceDetailFormState {
  const bp = svc ? getServiceConversionBlueprint(svc) : null;
  return {
    processStepsText: (svc?.processSteps ?? []).map((s) => `${s.title} | ${s.description}`).join("\n"),
    useCasesText: (svc?.useCases ?? []).map((u) => `${u.industry} | ${u.scenario} | ${u.outcome}`).join("\n"),
    faqsText: (svc?.faqs ?? []).map((f) => `${f.question} | ${f.answer}`).join("\n"),
    outcomeHeadline: bp?.outcomeHeadline ?? "",
    automatedText: (bp?.whatGetsAutomated ?? []).join("\n"),
    humanText: (bp?.staysHumanControlled ?? []).join("\n"),
    integrationsText: (bp?.integrations ?? []).map((g) => `${g.category}: ${g.tools.join(", ")}`).join("\n"),
    demoBadge: bp?.demo.badge ?? "",
    demoTitle: bp?.demo.title ?? "",
    demoDescription: bp?.demo.description ?? "",
    demoCtaLabel: bp?.demo.ctaLabel ?? "",
  };
}

export interface ServiceDetailPayload {
  processSteps: { title: string; description: string }[];
  useCases: { industry: string; scenario: string; outcome: string }[];
  faqs: { question: string; answer: string }[];
  detail: ServiceDetailOverrides;
}

export function serviceDetailFormToPayload(form: ServiceDetailFormState): ServiceDetailPayload {
  // Drafts restored from older admin versions may miss these fields.
  const f = { ...serviceDetailToForm(), ...form };
  return {
    processSteps: rows(f.processStepsText).map((l) => {
      const [title = "", ...rest] = parts(l);
      return { title, description: rest.join(" | ") };
    }),
    useCases: rows(f.useCasesText).map((l) => {
      const [industry = "", scenario = "", ...rest] = parts(l);
      return { industry, scenario, outcome: rest.join(" | ") };
    }),
    faqs: rows(f.faqsText).map((l) => {
      const [question = "", ...rest] = parts(l);
      return { question, answer: rest.join(" | ") };
    }),
    detail: {
      outcomeHeadline: f.outcomeHeadline.trim(),
      whatGetsAutomated: rows(f.automatedText),
      staysHumanControlled: rows(f.humanText),
      integrations: rows(f.integrationsText).map((l) => {
        const i = l.indexOf(":");
        const category = (i >= 0 ? l.slice(0, i) : l).trim();
        const tools = i >= 0 ? l.slice(i + 1).split(",").map((t) => t.trim()).filter(Boolean) : [];
        return { category, tools };
      }),
      demoBadge: f.demoBadge.trim(),
      demoTitle: f.demoTitle.trim(),
      demoDescription: f.demoDescription.trim(),
      demoCtaLabel: f.demoCtaLabel.trim(),
    },
  };
}
