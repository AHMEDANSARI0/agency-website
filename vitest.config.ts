import { defineConfig, configDefaults } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  // Vitest 4 runs on Vite 8 (Oxc transformer). tsconfig keeps `"jsx": "preserve"`
  // for Next.js, so tests must opt into the automatic React runtime explicitly.
  oxc: {
    jsx: { runtime: "automatic", importSource: "react" },
  },
  test: {
    environment: "node",
    // Windows + antivirus make process spawns and big folder copies (preflight
    // tests copy the whole src/) several times slower than Linux CI. The 5 s
    // default timed out at 5.4 s on the owner's PC, so allow up to 30 s.
    testTimeout: 30_000,
    hookTimeout: 30_000,
    setupFiles: [fileURLToPath(new URL("./tests/setup-env.ts", import.meta.url))],
    globals: false,
    // Retain Vitest's default test discovery, but never execute saved backups.
    exclude: [
      ...configDefaults.exclude,
      "**/.patch-backups/**",
      "**/navbar-backup-*/**",
      "**/navbar-background-backup-*/**",
    ],
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
