---
"@dxnter/ui": minor
---

Add `@dxnter/ui/vite`. Its `ivy()` returns StyleX's Vite plugin with Ivy's settings and a plugin that pre-bundles Base UI (and Recharts when the app has `@dxnter/charts`), inlines Ivy's packages for Vitest, and turns on Rolldown's lazy barrel, so a build compiles only the Ivy modules the app imports. An app that draws a Button now ships 6.7 KiB of gzipped CSS rather than the 21.8 KiB of every component. To move to it, replace the StyleX plugin and `optimizeDeps` in `vite.config.ts` with `plugins: [ivy(), react()]`; options passed to `ivy()` go to StyleX. It needs Vite 8. Import components by name: `import * as` or `export *` from `@dxnter/ui` uses every module and brings all the CSS back.
