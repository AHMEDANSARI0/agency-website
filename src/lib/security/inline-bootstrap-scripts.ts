/**
 * Pre-paint inline bootstrap scripts rendered in the root <head>.
 *
 * These are the ONLY application-authored inline scripts that execute on
 * admin pages. The strict admin Content-Security-Policy (see admin-csp.ts)
 * allows them by SHA-256 hash instead of 'unsafe-inline', so the exact bytes
 * rendered must come from this module:
 *   - ThemeStyleTag renders buildThemeInitScript(mode)
 *   - src/app/layout.tsx renders MOTION_INIT_SCRIPT inline (its literal must
 *     stay inside <head> for legacy source tests; a Phase 5 guard test keeps
 *     that literal byte-identical to the constant below).
 *
 * Edge-safe: no Node.js APIs (hashing uses Web Crypto).
 */

export const THEME_INIT_MODES = ["light", "dark", "system"] as const;
export type ThemeInitMode = (typeof THEME_INIT_MODES)[number];

/** Unknown values behave exactly like "light" in the script, so normalising keeps behaviour identical while keeping the hash set finite. */
export function normalizeThemeInitMode(mode: unknown): ThemeInitMode {
  return THEME_INIT_MODES.includes(mode as ThemeInitMode) ? (mode as ThemeInitMode) : "light";
}

/** Zero-FOUC theme initializer: saved visitor preference → admin default → OS preference, before first paint. */
export function buildThemeInitScript(mode: unknown): string {
  const defaultMode = normalizeThemeInitMode(mode);
  return `(function(){try{var k='montolab-theme-mode';var s=localStorage.getItem(k);var d=${JSON.stringify(
    defaultMode
  )};var m=(s==='light'||s==='dark'||s==='system')?s:d;var r=m==='system'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):(m==='dark'?'dark':'light');var el=document.documentElement;el.setAttribute('data-theme',r);el.classList.toggle('dark',r==='dark');}catch(e){document.documentElement.setAttribute('data-theme','light');document.documentElement.classList.remove('dark');}})();`;
}

/** Pre-paint motion flag (honours prefers-reduced-motion and the --mt-motion-scale kill switch). */
export const MOTION_INIT_SCRIPT = `(function(){try{var d=document.documentElement;if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches){delete d.dataset.motion;return;}var s=getComputedStyle(d).getPropertyValue("--mt-motion-scale").trim();if(s!==""&&Number(s)<=0){delete d.dataset.motion;return;}d.dataset.motion="ready";try{if(location.pathname==="/"&&sessionStorage.getItem("of_hero_seen")!=="1"){d.dataset.ofIntro="play";setTimeout(function(){delete d.dataset.ofIntro;},1300);}}catch(e){}setTimeout(function(){if(!d.dataset.motionRuntime)delete d.dataset.motion;},5000);}catch(e){}})();`;

/** Every inline bootstrap script variant that can appear in the root layout. */
export function listInlineBootstrapScripts(): string[] {
  return [...THEME_INIT_MODES.map((mode) => buildThemeInitScript(mode)), MOTION_INIT_SCRIPT];
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary);
}

/** CSP source expression ('sha256-…') for one inline script body. */
export async function cspHashSource(script: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(script));
  return `'sha256-${bytesToBase64(new Uint8Array(digest))}'`;
}

let cachedHashes: Promise<string[]> | null = null;

/** Memoised per isolate/process: hashes never change for a given deployment. */
export function getInlineBootstrapScriptHashes(): Promise<string[]> {
  if (!cachedHashes) {
    cachedHashes = Promise.all(listInlineBootstrapScripts().map(cspHashSource)).catch((error) => {
      cachedHashes = null;
      throw error;
    });
  }
  return cachedHashes;
}
