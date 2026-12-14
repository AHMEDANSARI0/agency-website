import React from "react";
import fs from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi, afterEach } from "vitest";
import { HomeTeamPreview } from "@/components/sections/HomeTeamPreview";
import { MtProcessSection } from "@/components/sections/mt/MtProcessSection";
import { MtFaqAccordion } from "@/components/sections/mt/MtFaqAccordion";
import { PinnedHero } from "@/components/sections/PinnedHero";
import { PUT } from "@/app/api/admin/pages/route";
import { db } from "@/lib/database";
import { requireAdminApiAuth } from "@/lib/auth/server";
import type { TeamMember } from "@/types/content";
vi.mock("@/components/animations/InteractiveGlobeCanvas",()=>({InteractiveGlobeCanvas:()=> <div data-test="globe" />}));
vi.mock("@/lib/auth/server",()=>({requireAdminApiAuth:vi.fn()}));
vi.mock("@/lib/auth/rbac",()=>({hasPermission:vi.fn(()=>true)}));
vi.mock("@/lib/cache/public-cache",()=>({revalidateAllPublicContent:vi.fn()}));
afterEach(()=>vi.restoreAllMocks());
const member=(over:Partial<TeamMember>={}):TeamMember=>({id:"a",name:"Real Member",role:"Founder",isFounder:true,bio:"Bio",focusAreas:[],regionsServed:[],avatarUrl:null,linkedinUrl:null,order:1,isPublished:true,...over});
describe("Combined homepage changes",()=>{
 it("shows published team members only, sorts and avoids unsafe photo URLs",()=>{
  const html=renderToStaticMarkup(<HomeTeamPreview title="Edited team heading" description="Edited subtitle" members={[member({id:"b",name:"Second",order:2,avatarUrl:"javascript:alert(1)"}),member({id:"a",name:"First",order:1,avatarUrl:"/real-portrait.jpg"}),member({id:"h",name:"Hidden",isPublished:false})]}/>);
  expect(html).toContain("Edited team heading");expect(html).toContain("Edited subtitle");expect(html.indexOf("First")).toBeLessThan(html.indexOf("Second"));expect(html).toContain('/real-portrait.jpg');expect(html).not.toContain('javascript:');expect(html).not.toContain('Hidden');expect(html).toContain('href="/team"');
  expect(renderToStaticMarkup(<HomeTeamPreview members={[member({isPublished:false})]}/>)).toBe("");
 });
 it("retains section title editing and key process/FAQ controls",()=>{
  const process=renderToStaticMarkup(<MtProcessSection title="My process" description="My description"/>);expect(process).toContain('My process');expect(process).toContain('My description');expect(process).toContain('/how-it-works');
  const faq=renderToStaticMarkup(<MtFaqAccordion title="My questions" description="My FAQ description" contactEmail="" faqs={[{id:'x',question:'Question',answer:'Answer',category:'General',order:1,isPublished:true}]}/>);for(const v of ['My questions','My FAQ description','Question','Answer','/faq'])expect(faq).toContain(v);
 });
 it("keeps configured CTA wording, media decorative and globe",()=>{
  const html=renderToStaticMarkup(<PinnedHero headlineOverride="My title" primaryCtaLabel="Book discovery" primaryCtaHref="/contact" secondaryCtaLabel="Explore demos" secondaryCtaHref="/demos"/>);for(const v of ['Book discovery','Explore demos','/contact','/demos','aria-hidden="true"'])expect(html).toContain(v);
  expect(html).not.toContain('aria-label="Play video"');
 });
 it("accepts team section as draft without changing published blocks",async()=>{
  const existing={id:'home-id',slug:'home',title:'Home',status:'published',sections:[{id:'old',type:'hero',title:'Old',isVisible:true,order:1,config:{}}],draftSections:[],seo:{},scheduledFor:null};
  vi.mocked(requireAdminApiAuth).mockResolvedValue({ok:true,user:{id:'admin',name:'Admin',email:'x@example.invalid',role:'SUPER_ADMIN'},settings:{rolePolicies:{}}} as never);
  vi.spyOn(db,'getPageBySlug').mockResolvedValue(existing as never);const save=vi.spyOn(db,'savePage').mockImplementation(async p=>p);vi.spyOn(db,'recordAuditLog').mockResolvedValue(undefined as never);
  const section={id:'team',type:'team_preview',title:'New team',subtitle:'Hello',isVisible:false,order:1,config:{}};const req=new Request('http://localhost/api/admin/pages',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({slug:'home',title:'Home',publish:false,sections:[section]})});
  const response=await PUT(req);expect(response.status).toBe(200);const saved=save.mock.calls[0][0];expect(saved.sections).toEqual(existing.sections);expect(saved.draftSections[0].type).toBe('team_preview');expect(saved.draftSections[0].isVisible).toBe(false);
 });
 it("keeps existing home ordering/visibility and original image bundled locally",()=>{
  const src=['src/app/(website)/page.tsx','src/features/page-sections/home-sections-view.tsx','src/features/page-sections/home-section-order.ts'].map((p)=>fs.readFileSync(p,'utf8')).join('\n'); /* Phase 36: shared section views */for(const v of ['.filter((s) => s.isVisible)', '.sort((a, b) => a.order - b.order)', 'visibleTypes.has("team_preview")', 'section.subtitle', 'mt-light-surface'])expect(src).toContain(v);
  expect(fs.statSync('public/images/mt-workflow-tubes.jpg').size).toBeLessThan(200000);
 });
});
