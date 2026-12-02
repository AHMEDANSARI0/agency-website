import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,it,expect,vi} from 'vitest';
import {PinnedHero} from '@/components/sections/PinnedHero';
import fs from 'node:fs';
vi.mock('@/components/animations/InteractiveGlobeCanvas',()=>({InteractiveGlobeCanvas:()=> <div data-test="globe"/>}));
describe('Removed home globe',()=>{
 it('never renders globe or orbital halo regardless of saved visual preset or editor drag',()=>{
  for(const visualMode of ['quantum_sphere','horizon_arc','orbital_halo','halo_plus_globe'] as const) for(const layoutAlign of ['centered','split_left'] as const){
   const html=renderToStaticMarkup(<PinnedHero headlineOverride="Existing title" primaryCtaLabel="Existing CTA" primaryCtaHref="/contact" heroCanvas={{visualMode,layoutAlign}} canvasPositionDragMode/>);
   expect(html).not.toContain('data-test="globe"');expect(html).not.toContain('soale-hero-circle-wrapper');expect(html).toContain('Existing title');expect(html).toContain('Existing CTA');expect(html).toContain('href="/contact"');
  }
 });
 it('does not import the globe or offer globe-only settings',()=>{
  expect(fs.readFileSync('src/components/sections/PinnedHero.tsx','utf8')).not.toContain('InteractiveGlobeCanvas');const admin=fs.readFileSync('src/features/admin/page-builder/HeroGlobeStudioPanel.tsx','utf8');expect(admin).not.toContain('HERO_CANVAS_PRESETS');expect(admin).toContain('showCommandCenter');
 });
});
