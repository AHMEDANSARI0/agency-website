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
