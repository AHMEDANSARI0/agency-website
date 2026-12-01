import { afterEach, describe, expect, it, vi } from "vitest";
import { PUT, POST } from "@/app/api/admin/theme/route";
import { requireAdminApiAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";
import { buildThemeCssVariables, sanitizeDesignSystemTokens } from "@/features/themes/color-utils";
import { createDefaultThemeConfiguration } from "@/features/themes/presets";
import type { ThemeConfiguration, ThemeDesignTokens } from "@/types/theme";
import fs from "node:fs";
import path from "node:path";
vi.mock("@/lib/auth/server", () => ({ requireAdminApiAuth: vi.fn() }));
vi.mock("@/lib/cache/public-cache", () => ({ revalidateAllPublicContent: vi.fn() }));
afterEach(() => vi.restoreAllMocks());
const req = (method: string, data: unknown) => new Request("http://localhost/api/admin/theme", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
function fixture() {
 let stored = createDefaultThemeConfiguration();
 vi.mocked(requireAdminApiAuth).mockResolvedValue({ok:true,user:{id:"test",email:"test@example.invalid",role:"SUPER_ADMIN"}} as never);
 vi.spyOn(db,"getThemeConfig").mockImplementation(async()=>structuredClone(stored));
 vi.spyOn(db,"saveThemeConfig").mockImplementation(async next=>{stored=structuredClone(next);return structuredClone(next)});
 vi.spyOn(db,"recordAuditLog").mockResolvedValue(undefined as never);
 return {get:()=>stored};
}
function payload(c:ThemeConfiguration, bodyFont:unknown, publish=false){return {defaultMode:c.defaultMode,activePresetId:c.activePresetId,designSystem:{...c.designSystem,bodyFont},light:c.draft.light,dark:c.draft.dark,overrides:{},publish};}
describe("Phase 2C.2 body font control",()=>{
 it("preserves the existing default font stack and wires the body root over the Tailwind utility",()=>{
  const c=createDefaultThemeConfiguration();
  expect(buildThemeCssVariables(c)).toContain("--of-font-body: var(--font-sans), Inter, system-ui, -apple-system, sans-serif;");
  expect(buildThemeCssVariables({...c,designSystem:{...c.designSystem!,bodyFont:"sans"}})).toEqual(buildThemeCssVariables(c));
  expect(fs.readFileSync(path.join(process.cwd(),"src/app/layout.tsx"),"utf8")).toContain('className="of-theme-body font-sans antialiased"');
  expect(fs.readFileSync(path.join(process.cwd(),"src/styles/globals.css"),"utf8")).toContain("body.of-theme-body {");
 });
 it("only accepts known font choices and never inserts arbitrary CSS",()=>{
  expect(sanitizeDesignSystemTokens({bodyFont:"system"}).bodyFont).toBe("system");
  const unsafe="system; color:red" as ThemeDesignTokens["bodyFont"];
  expect(sanitizeDesignSystemTokens({bodyFont:unsafe}).bodyFont).toBeUndefined();
  const c=createDefaultThemeConfiguration();c.designSystem={...c.designSystem!,bodyFont:unsafe};
  expect(buildThemeCssVariables(c)).not.toContain("color:red");
 });
 it("keeps draft private, previews it, publishes and rolls back",async()=>{
  const f=fixture(), before=structuredClone(f.get()), css=buildThemeCssVariables(before);
  expect((await PUT(req("PUT",payload(before,"system")))).status).toBe(200);
  expect(f.get().draft.designSystem?.bodyFont).toBe("system");
  expect(buildThemeCssVariables(f.get())).toBe(css);
  expect(buildThemeCssVariables({published:f.get().draft,designSystem:f.get().designSystem})).toContain("--of-font-body: system-ui, -apple-system, sans-serif;");
  expect((await PUT(req("PUT",payload(f.get(),"system",true)))).status).toBe(200);
  expect(f.get().publishedRender?.designSystem?.bodyFont).toBe("system");
  expect(buildThemeCssVariables(f.get())).toContain("--of-font-body: system-ui, -apple-system, sans-serif;");
  expect((await POST(req("POST",{action:"rollback"}))).status).toBe(200);
  expect(buildThemeCssVariables(f.get())).toEqual(css);
 });
 it("rejects unlisted inputs without saving",async()=>{
  const f=fixture();expect((await PUT(req("PUT",payload(f.get(),"url(https://invalid.test)") ))).status).toBe(400);
  expect(vi.mocked(db.saveThemeConfig)).not.toHaveBeenCalled();
 });
 it("rejects unauthorized updates",async()=>{
  const f=fixture();vi.mocked(requireAdminApiAuth).mockResolvedValueOnce({ok:false,response:new Response(null,{status:403})} as never);
  expect((await PUT(req("PUT",payload(f.get(),"system")))).status).toBe(403);
  expect(vi.mocked(db.saveThemeConfig)).not.toHaveBeenCalled();
 });
});
