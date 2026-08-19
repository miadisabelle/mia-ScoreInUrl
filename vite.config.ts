import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const rootDir = dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  if (mode !== "library") {
    return { plugins: [react()] };
  }

  return {
    plugins: [react()],
    build: {
      emptyOutDir: true,
      lib: {
        entry: resolve(rootDir, "src/index.ts"),
        name: "Ava8ScoreEditor",
        fileName: "ava8-score-editor",
        formats: ["es"],
      },
      rollupOptions: {
        external: ["react", "react-dom", /^@codemirror\//, "codemirror", "abcjs"],
      },
    },
  };
});
