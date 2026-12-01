import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SoaleServicesShowcase } from "@/components/sections/soale/SoaleServicesShowcase";
import { BrandMark } from "@/components/ui/BrandMark";
import { buildThemeCssVariables } from "@/features/themes/color-utils";
import { createDefaultThemeConfiguration } from "@/features/themes/presets";
import type { ServiceItem } from "@/types/content";
import type { BrandAssetConfig } from "@/types/brand";

const service = { id:"service-a", slug:"custom-service", title:"Edited service title", categoryName:"Category", isFlagshipPriority:true, badgeLabel:"Configured badge", shortSummary:"Edited summary", benefits:["First benefit"], processSteps:[{title:"First step",description:"Step description"}], order:1 } as ServiceItem;
const brand = {brandName:"Example",altText:"Example logo",lightLogoUrl:"/logo-light.png",darkLogoUrl:"/logo-dark.png",symbolUrl:null,showTextFallback:true} as BrandAssetConfig;
describe("Home services and light navbar", () => {
 it("renders editable section and service data, preserves service links and details",()=>{
  const html=renderToStaticMarkup(<SoaleServicesShowcase services={[service]} title="Edited section heading" description="Edited section description"/>);
  for(const content of ["Edited section heading","Edited section description","Edited service title","Edited summary","First benefit","First step","Step description",'/services/custom-service','/services','Flagship (1)','All 1 Services','Additional (0)','neuros-light-surface']) expect(html).toContain(content);
  expect(html).toContain('<details');expect(html).toContain('aria-pressed="true"');
 });
 it("chooses the correct uploaded logo for the light header and dark contact panel",()=>{
  const light=renderToStaticMarkup(<BrandMark brand={brand} tone="light"/>), dark=renderToStaticMarkup(<BrandMark brand={brand} tone="inverse"/>);
  expect(light).toContain('/logo-light.png');expect(light).not.toContain('/logo-dark.png');
  expect(dark).toContain('/logo-dark.png');expect(dark).not.toContain('/logo-light.png');
 });
 it("emits a light surface from published tokens, not draft tokens",()=>{
  const config=createDefaultThemeConfiguration();config.published.light.colors.surfaceMuted="#ABCDEF";config.draft.light.colors.surfaceMuted="#123456";
  const css=buildThemeCssVariables(config), scoped=css.split('.neuros-light-surface {')[1];
  expect(scoped).toContain('--of-color-surface-muted: #ABCDEF');expect(scoped).not.toContain('#123456');
 });
});
