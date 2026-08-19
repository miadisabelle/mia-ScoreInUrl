// Explicit (empty) PostCSS config so Vite does not walk up to the parent
// mia-ScoreInUrl repo's postcss.config.cjs / tailwind.config.cjs, which
// would otherwise try (and fail) to process this demo app's plain CSS
// through Tailwind.
export default {
  plugins: [],
};
