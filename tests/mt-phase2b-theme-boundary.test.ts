import { afterEach, describe, expect, it, vi } from 'vitest';
import { PUT, POST } from '@/app/api/admin/theme/route';
import { requireAdminApiAuth } from '@/lib/auth/server';
import { db } from '@/lib/database';
import { buildThemeCssVariables } from '@/features/themes/color-utils';
import { createDefaultThemeConfiguration, normalizeStoredThemeConfig, MONTOLAB_INSPIRED_PRESET_ID, BUILT_IN_THEME_PRESETS } from '@/features/themes/presets';
import type { ThemeConfiguration } from '@/types/theme';
vi.mock('@/lib/auth/server', () => ({ requireAdminApiAuth: vi.fn() }));
vi.mock('@/lib/cache/public-cache', () => ({ revalidateAllPublicContent: vi.fn() }));
const req=(method:string,payload:unknown)=>new Request('http://localhost/api/admin/theme',{method,headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
afterEach(()=>vi.restoreAllMocks());
function fixture(){
 let stored=createDefaultThemeConfiguration();
 stored.designSystem={...stored.designSystem!,animationIntensity:'full'};
 stored.defaultMode='dark';
 vi.mocked(requireAdminApiAuth).mockResolvedValue({ok:true,user:{id:'test',email:'admin@example.invalid',role:'SUPER_ADMIN'}} as never);
 vi.spyOn(db,'getThemeConfig').mockImplementation(async()=>structuredClone(stored));
 vi.spyOn(db,'saveThemeConfig').mockImplementation(async next=>{stored=structuredClone(next);return structuredClone(next)});
 vi.spyOn(db,'recordAuditLog').mockResolvedValue(undefined as never);
 return {get:()=>stored};
}
function payload(c:ThemeConfiguration,publish=false){return {defaultMode:'light',activePresetId:c.activePresetId,designSystem:{...c.designSystem,animationIntensity:'minimal'},light:c.draft.light,dark:c.draft.dark,overrides:{},publish};}
describe('Montolab Phase 2B published theme boundary',()=>{
 it('keeps legacy public output unchanged when saving a new draft, including default mode',async()=>{
  const f=fixture(), before=structuredClone(f.get()), css=buildThemeCssVariables(before);
  expect((await PUT(req('PUT',payload(before)))).status).toBe(200);
  const after=f.get();expect(after.published).toEqual(before.published);
  expect(after.defaultMode).toBe('light');expect(after.publishedRender?.defaultMode).toBe('dark');
  expect(buildThemeCssVariables(after)).toEqual(css);
  expect(after.draft.designSystem?.animationIntensity).toBe('minimal');
 });
 it('publishes mode and design then restores previous mode/design on rollback',async()=>{
  const f=fixture(),before=structuredClone(f.get()),beforeCss=buildThemeCssVariables(before);
  expect((await PUT(req('PUT',payload(before,true)))).status).toBe(200);
  expect(f.get().publishedRender?.defaultMode).toBe('light');
  expect(buildThemeCssVariables(f.get())).toContain('--mt-motion-scale: 0;');
  expect((await POST(req('POST',{action:'rollback'}))).status).toBe(200);
  expect(f.get().publishedRender?.defaultMode).toBe('dark');
  expect(f.get().defaultMode).toBe('dark');
  expect(f.get().designSystem?.animationIntensity).toBe('full');
  expect(buildThemeCssVariables(f.get())).toEqual(beforeCss);
 });
 it('applying, resetting, duplicating, restoring a preset draft and saving a preset do not change public output',async()=>{
  const f=fixture(), css=buildThemeCssVariables(f.get()), mode=f.get().defaultMode;
  // Phase 25: Classic Light is the only built-in preset, so the draft actions target it.
  const alt=BUILT_IN_THEME_PRESETS.find(p=>p.id!==f.get().activePresetId)??BUILT_IN_THEME_PRESETS[0];
  for (const action of [
   {action:'apply_preset',presetId:alt.id,publish:false},
   {action:'reset_preset_defaults',presetId:alt.id,publish:false},
   {action:'duplicate_preset',presetId:alt.id,activate:true},
   {action:'restore_archived_theme',publish:false},
   {action:'save_custom_preset',name:'Boundary test'},
  ]){
   expect((await POST(req('POST',action))).status, action.action).toBe(200);
   expect(buildThemeCssVariables(f.get()),action.action).toEqual(css);
   expect(f.get().publishedRender?.defaultMode,action.action).toBe(mode);
  }
 });
 it('preserves a legacy system theme with a previous published snapshot',()=>{
  const current=createDefaultThemeConfiguration();
  const legacy={...current,activePresetId:MONTOLAB_INSPIRED_PRESET_ID,updatedBy:'system',previousPublished:structuredClone(current.published)};
  const result=normalizeStoredThemeConfig(legacy);
  expect(result.upgraded).toBe(false);expect(result.config.previousPublished).toEqual(legacy.previousPublished);
 });
 it('still denies an unauthorized theme write',async()=>{
  vi.mocked(requireAdminApiAuth).mockResolvedValueOnce({ok:false,response:new Response(null,{status:403})} as never);
  const save=vi.spyOn(db,'saveThemeConfig');expect((await PUT(req('PUT',{}))).status).toBe(403);expect(save).not.toHaveBeenCalled();
 });
});
