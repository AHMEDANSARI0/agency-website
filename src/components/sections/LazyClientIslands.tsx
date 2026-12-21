"use client";

import React from "react";
import dynamic from "next/dynamic";
import { LazyViewportBlock } from "@/components/ui/LazyViewportBlock";
import type { DemoTabId } from "@/features/demos/engine";
import { MtProcessSection, type ProcessStripContent } from "@/components/sections/mt/MtProcessSection";
import { MtFaqAccordion } from "@/components/sections/mt/MtFaqAccordion";

const BeforeAfterDynamic = dynamic(
  () =>
    import("@/components/sections/BeforeAfterWorkflowCompare").then(
      (m) => m.BeforeAfterWorkflowCompare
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

export function LazyMtProcessSection({
  className = "", title, description, content,
}: {
  className?: string; title?: string; description?: string;
  content?: ProcessStripContent;
}) {
  return (
    <div className={className}>
      <MtProcessSection title={title} description={description} content={content} />
    </div>
  );
}

export function LazyMtFaqAccordion(
  props: React.ComponentProps<typeof MtFaqAccordion>
) {
  return <MtFaqAccordion {...props} />;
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
