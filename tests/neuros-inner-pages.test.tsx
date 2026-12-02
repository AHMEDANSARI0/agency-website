import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageConversionBanner } from '@/components/sections/PageConversionBanner';
import { getCachedPageBySlug } from '@/lib/cache/public-cache';
vi.mock('@/lib/cache/public-cache',()=>({getCachedPageBySlug:vi.fn()}));
const header={breadcrumbs:[{label:'Contact'}],title:'Default heading',description:'Default description',pageSlug:'contact',variant:'image' as const};
const banner={pageSlug:'contact',onlyExplicitCta:true,title:'Default CTA',description:'Description',primaryLabel:'Get in touch',primaryHref:'/contact'};
const block=(v:Record<string,unknown>)=>({id:'id',type:'hero',title:'Published title',subtitle:'Published subtitle',isVisible:true,order:1,config:{},...v});
beforeEach(()=>vi.resetAllMocks());
describe('Inner pages published content',()=>{
 it('renders published header and explicit CTA, not draft',async()=>{vi.mocked(getCachedPageBySlug).mockResolvedValue({sections:[block({config:{ctaLabel:'Custom action',ctaHref:'/demos'}})],draftSections:[block({title:'Private draft'})]} as never);const html=renderToStaticMarkup(await PageHeader(header));expect(html).toContain('Published title');expect(html).toContain('Published subtitle');expect(html).toContain('Custom action');expect(html).toContain('href="/demos"');expect(html).not.toContain('Private draft');expect(html).toContain('neuros-inner-header-image');});
 it('honors hidden hero and default header fallback',async()=>{vi.mocked(getCachedPageBySlug).mockResolvedValueOnce({sections:[block({isVisible:false})]} as never).mockResolvedValueOnce(null);expect(await PageHeader(header)).toBeNull();const html=renderToStaticMarkup(await PageHeader(header));expect(html).toContain('Default heading');expect(html).toContain('Default description');});
 it('renders ordered visible editorial blocks, omits missing/hidden CTA',async()=>{vi.mocked(getCachedPageBySlug).mockResolvedValue({sections:[block({id:'two',type:'rich_text',title:'Second',order:2}),block({id:'hidden',type:'rich_text',title:'Invisible',order:0,isVisible:false}),block({id:'one',type:'rich_text',title:'First',order:1}),block({type:'cta_banner',isVisible:false,title:'Hidden CTA'})]} as never);const html=renderToStaticMarkup(await PageConversionBanner(banner));expect(html.indexOf('First')).toBeLessThan(html.indexOf('Second'));expect(html).not.toContain('Invisible');expect(html).not.toContain('Hidden CTA');expect(html).not.toContain('Default CTA');});
 it('renders explicitly enabled CTA and keeps legacy default for other pages',async()=>{vi.mocked(getCachedPageBySlug).mockResolvedValueOnce({sections:[block({type:'cta_banner',title:'Visible CTA',config:{ctaLabel:'See demos',ctaHref:'/demos'}})]} as never).mockResolvedValueOnce(null);let html=renderToStaticMarkup(await PageConversionBanner(banner));expect(html).toContain('Visible CTA');expect(html).toContain('See demos');expect(html).toContain('href="/demos"');html=renderToStaticMarkup(await PageConversionBanner({...banner,onlyExplicitCta:false}));expect(html).toContain('Default CTA');});
});
