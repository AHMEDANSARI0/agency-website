import type { ThemeConfiguration } from "@/types/theme";
import { buildThemeCssVariables } from "./color-utils";
import { buildThemeInitScript } from "@/lib/security/inline-bootstrap-scripts";

interface ThemeStyleTagProps {
  themeConfig: ThemeConfiguration;
}

export function ThemeStyleTag({ themeConfig }: ThemeStyleTagProps) {
  const cssVariables = buildThemeCssVariables(themeConfig);
  const defaultMode = themeConfig.publishedRender?.defaultMode ?? themeConfig.defaultMode ?? "light";

  // Zero-FOUC inline initializer. The script body comes from the shared module so
  // the strict admin CSP can allow it by SHA-256 hash (no 'unsafe-inline').
  const initScript = buildThemeInitScript(defaultMode);

  return (
    <>
      <style id="montolab-theme-tokens" dangerouslySetInnerHTML={{ __html: cssVariables }} />
      <script dangerouslySetInnerHTML={{ __html: initScript }} />
    </>
  );
}
