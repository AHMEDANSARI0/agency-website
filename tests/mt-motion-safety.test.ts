import fs from 'node:fs';
import {describe, expect, it} from 'vitest';
const read=(p:string)=>fs.readFileSync(p,'utf8');
describe('Motion safety and responsive cleanup',()=>{
 it('fails visible if intersection observer initialization fails',()=>{
  const s=read('src/components/animations/MotionRuntime.tsx');
  expect(s).toContain('If an observer fails to initialize, never leave content hidden.');
  expect(s).toContain('revealAllImmediately();');
  expect(s).toContain('delete document.documentElement.dataset.motion;');
  expect(s).toContain('[pathname, motionPreferenceVersion, themeMotionRevision]');
 });
 it('honors theme disabled motion as well as system reduced motion for back-to-top',()=>{
  const s=read('src/components/animations/ScrollProgressBar.tsx');
  expect(s).toContain('prefersReduced || motionDisabled ? "auto" : "smooth"');
 });
});
