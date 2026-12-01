import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SoaleWorkShowcase } from "@/components/sections/soale/SoaleWorkShowcase";
import { Footer } from "@/components/layout/Footer";
import { buildThemeCssVariables } from "@/features/themes/color-utils";
import { createDefaultThemeConfiguration } from "@/features/themes/presets";
import type { CaseStudyItem, SiteSettings } from "@/types/content";
import type { BrandAssetConfig } from "@/types/brand";
const study={id:"a",slug:"cms-work",title:"CMS study title",workType:"concept_demo",industry:"Retail",businessType:"Small business",problemSummary:"CMS problem",proposedAutomation:"CMS automation",automatedWorkflowAfter:["Intake","Review"],relatedServiceSlugs:["workflow-automation"],technologiesUsed:["Configured Tool"],projectDuration:null} as CaseStudyItem;
const brand={brandName:"Acme",altText:"Acme logo",lightLogoUrl:"/light.svg",darkLogoUrl:"/dark.svg",symbolUrl:null,showTextFallback:false} as BrandAssetConfig;
const item=(id:string,label:string,href:string,order:number,isVisible=true)=>({id,label,href,order,isVisible});
const settings={companyName:"Acme",positioning:"Edited positioning",tagline:"Edited tagline",founderName:"Founder",targetMarkets:["Region"],contactEmail:"owner@example.org",secondaryCtaHref:"/demos",secondaryCtaLabel:"See demos",primaryCtaHref:"/contact",primaryCtaLabel:"Get in touch",footerLinks:{services:[item("b","Service B","/b",2),item("a","Service A","/a",1),item("hidden","Hidden service","/hidden",0,false)],company:[item("about","About","/about",1)],legal:[item("privacy","Privacy","/privacy-policy",1)]}} as SiteSettings;
describe("Homepage work and dark footer",()=>{
 it("preserves editable project data and honest concept label",()=>{
  const html=renderToStaticMarkup(<SoaleWorkShowcase caseStudies={[study]} title="Edited project heading" description="Edited project subtitle"/>);
  for(const value of ["Edited project heading","Edited project subtitle","CMS study title","Concept Architecture","CMS problem","Intake","Configured Tool",'/case-studies/cms-work','/case-studies']) expect(html).toContain(value);
  expect(html).not.toContain('Completed projects');expect(html).toContain('neuros-dark-surface');
 });
 it("keeps configured links, order, contact, legal and both CTAs",()=>{
  const html=renderToStaticMarkup(<Footer brand={brand} settings={settings}/>);
  for(const value of ["Edited positioning","Edited tagline",'/dark.svg','/demos','/contact','mailto:owner@example.org','/privacy-policy','/feed.xml','Cookie preferences'])expect(html.toLowerCase()).toContain(value.toLowerCase());
  expect(html.indexOf('Service A')).toBeLessThan(html.indexOf('Service B'));expect(html).not.toContain('Hidden service');
 });
 it("derives dark panels from published dark tokens rather than draft",()=>{
  const config=createDefaultThemeConfiguration();config.published.dark.colors.background="#ABCDEF";config.draft.dark.colors.background="#123456";
  const dark=buildThemeCssVariables(config).split('.neuros-dark-surface {')[1];expect(dark).toContain('--of-color-bg: #ABCDEF');expect(dark).not.toContain('#123456');
 });
});
