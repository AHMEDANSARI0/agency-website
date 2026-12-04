import fs from 'node:fs';
import {describe,expect,it} from 'vitest';
describe('Primary control contrast',()=>{
 it('uses the admin-configured button surface for selected controls',()=>{
  for(const path of ['src/components/sections/ContactForm.tsx','src/components/sections/mt/MtPricingSection.tsx','src/components/sections/mt/MtProcessSection.tsx']){
   const src=fs.readFileSync(path,'utf8');
   expect(src).toContain('bg-[var(--mt-btn-primary-bg,var(--mt-color-primary))] text-primary-foreground');
   expect(src).not.toContain('bg-primary text-primary-foreground');
  }
 });
});
