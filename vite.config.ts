import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// This config is only used for the standalone demo app (`npm run dev` /
// `npm run build:app` / `npm run preview`). The publishable
// `@miadi/orpheus-score-editor` package is built separately by tsup (see
// tsup.config.ts) so that the two builds never contend for the same
// output directory or JSX-runtime handling.
export default defineConfig({
  plugins: [react()],
  build: {
    // Deliberately distinct from the package build's `dist/` output so
    // running `build:app` never clobbers the published package artifacts.
    outDir: "app-dist",
  },
});
