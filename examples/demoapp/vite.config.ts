import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Minimal standalone consumer app used to sanity-check that the published
// @miadi/orpheus-score-editor package works end-to-end (dev AND production
// build) outside of any other project.
export default defineConfig({
  plugins: [react()],
  server: {
    // Proxy the save/load API to the tiny Express server (see server.mjs)
    // so `npm run dev` also exercises the real save/load round trip.
    proxy: {
      "/api": "http://localhost:4174",
    },
  },
});
