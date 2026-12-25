import { defineConfig } from "tsup";

export default defineConfig({
  entry: { "orpheus-score-editor": "src/index.ts" },
  format: ["esm"],
  dts: true,
  clean: true,
  sourcemap: true,
  minify: true,
  splitting: false,
  external: ["react", "react-dom", "react/jsx-runtime", "abcjs"],
  esbuildOptions(options) {
    // Force the production automatic JSX runtime (jsx/jsxs from
    // react/jsx-runtime). Without this, esbuild's default dev-mode
    // detection can emit jsxDEV calls from react/jsx-dev-runtime, which
    // breaks in consumer apps running with NODE_ENV=production.
    options.jsx = "automatic";
    options.jsxDev = false;
  },
});
