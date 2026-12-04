"use client";

import React from "react";
import dynamic from "next/dynamic";
import { LazyViewportBlock } from "@/components/ui/LazyViewportBlock";
import type { PricingConfig } from "@/types/content";
import type { FaqItem } from "@/types/content";
import type { DemoTabId } from "@/features/demos/engine";
import { MtProcessSection } from "@/components/sections/mt/MtProcessSection";
import { MtPricingSection } from "@/components/sections/mt/MtPricingSection";
import { MtFaqAccordion } from "@/components/sections/mt/MtFaqAccordion";

const BeforeAfterDynamic = dynamic(
  () =>
    import("@/components/sections/BeforeAfterWorkflowCompare").then(
      (m) => m.BeforeAfterWorkflowCompare
    ),
  { ssr: false }
);

const AutomationLabDynamic = dynamic(
  () =>
    import("@/components/sections/HomeAutomationLabPreview").then(
      (m) => m.HomeAutomationLabPreview
    ),
  { ssr: false }
);

const IntegrationEcosystemDynamic = dynamic(
  () =>
    import("@/components/sections/IntegrationEcosystemVisualizer").then(
      (m) => m.IntegrationEcosystemVisualizer
    ),
  { ssr: false }
);

const WorkflowDiagramDynamic = dynamic(
  () =>
    import("@/components/sections/WorkflowDiagram").then(
      (m) => m.WorkflowDiagram
    ),
  { ssr: false }
);

const InteractiveDemosHubDynamic = dynamic(
  () =>
    import("@/features/demos/InteractiveDemosHub").then(
      (m) => m.InteractiveDemosHub
    ),
  {
    ssr: false,
    loading: () => (
      <div
        aria-busy="true"
        className="min-h-[560px] rounded-[20px] border border-line bg-surface-card p-6 sm:p-8"
      />
    ),
  }
);

export function LazyBeforeAfterWorkflowCompare({
  className = "",
}: {
  className?: string;
}) {
  return (
    <LazyViewportBlock minHeight={420} className={className}>
      <BeforeAfterDynamic />
    </LazyViewportBlock>
  );
}

export function LazyHomeAutomationLabPreview({
  className = "",
}: {
  className?: string;
}) {
  return (
    <LazyViewportBlock minHeight={480} className={className}>
      <AutomationLabDynamic />
    </LazyViewportBlock>
  );
}

export function LazyIntegrationEcosystemVisualizer({
  className = "",
}: {
  className?: string;
}) {
  return (
    <LazyViewportBlock minHeight={420} className={className}>
      <IntegrationEcosystemDynamic />
    </LazyViewportBlock>
  );
}

export function LazyMtProcessSection({
  className = "", title, description,
}: {
  className?: string; title?: string; description?: string;
}) {
  return (
    <div className={className}>
      <MtProcessSection title={title} description={description} />
    </div>
  );
}

export function LazyMtPricingSection({
  pricing,
}: {
  pricing: PricingConfig;
}) {
  return (
    <MtPricingSection pricing={pricing} />
  );
}

export function LazyMtFaqAccordion({
  faqs,
  contactEmail, title, description,
}: {
  faqs: FaqItem[];
  contactEmail: string; title?: string; description?: string;
}) {
  return (
    <MtFaqAccordion faqs={faqs} contactEmail={contactEmail} title={title} description={description} />
  );
}

export function LazyWorkflowDiagram() {
  return (
    <LazyViewportBlock minHeight={360}>
      <WorkflowDiagramDynamic />
    </LazyViewportBlock>
  );
}

export function LazyInteractiveDemosHub({
  initialTab,
}: {
  initialTab?: DemoTabId;
}) {
  return <InteractiveDemosHubDynamic initialTab={initialTab} />;
}
