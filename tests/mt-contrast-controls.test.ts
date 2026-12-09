import fs from 'node:fs';
import {describe,expect,it} from 'vitest';
describe('Primary control contrast',()=>{
 it('uses the admin-configured button surface for selected controls',()=>{
  for(const path of ['src/components/sections/ContactForm.tsx','src/components/sections/mt/MtPricingSection.tsx','src/components/sections/mt/MtProcessSection.tsx']){
   const src=fs.readFileSync(path,'utf8');
   // Phase 25: selected controls read the global Primary button colours (bg + text) from Admin → Theme.
   expect(src).toContain('bg-[var(--mt-button-primary-bg)] text-[color:var(--mt-button-primary-text)]');
   expect(src).not.toContain('bg-primary text-primary-foreground');
  }
 });
});
