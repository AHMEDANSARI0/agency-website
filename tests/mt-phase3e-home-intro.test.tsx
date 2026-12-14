import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,expect,it} from "vitest";
import fs from "node:fs";
import {StackLogoBar} from "@/components/sections/StackLogoBar";
import {BeforeAfterWorkflowCompare} from "@/components/sections/BeforeAfterWorkflowCompare";

describe("Homepage introductory outcomes area",()=>{
 it("keeps the published section title, subtitle, settings CTA, cards and comparison",()=>{
  const src=fs.readFileSync("src/features/page-sections/home-sections-view.tsx","utf8"); /* Phase 36: home sections moved out of page.tsx */const code=src.slice(src.indexOf('case "problems_outcomes":'),src.indexOf('case "case_studies_highlight":'));
  for(const text of ['section.title','section.subtitle','settings.primaryCtaHref','settings.primaryCtaLabel','OUTCOME_BENTO_CARDS.map','LazyBeforeAfterWorkflowCompare','mt-light-surface'])expect(code).toContain(text);
 });
 it("retains supported tools without claiming clients or partner logos",()=>{
  const html=renderToStaticMarkup(<StackLogoBar/>);expect(html).toContain('Supported business tools');expect(html).toContain('Works with your stack');expect(html).toContain('mt-light-surface');expect(html).not.toContain('Trusted by');
 });
 it("retains the keyboard-aware comparison and its three modes",()=>{
  const html=renderToStaticMarkup(<BeforeAfterWorkflowCompare/>);for(const value of ['Select business process to compare','Before and after comparison view mode','Manual (Before)','Automated (After)','Before vs. After'])expect(html).toContain(value);
 });
});
