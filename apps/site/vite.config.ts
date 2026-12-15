import { unplugin as stylex } from "@stylexjs/unplugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(async ({ mode }) => ({
  ...(mode === "sweep" && {
    base: "/workbench/",
    build: { outDir: "dist/sweep", rolldownOptions: { input: "sweep.html" } },
  }),
  // oxlint-disable-next-line typescript/no-unsafe-assignment -- @stylexjs/unplugin declares its Vite plugin as returning any.
  plugins: [
    stylex.vite({
      useCSSLayers: true,
      runtimeInjection: false,
      unstable_moduleResolution: { type: "commonJS" },
    }),
    react(),
    mode === "sweep" && (await import("../docs/lib/mdx.ts")).workbenchMdx(),
  ],
}));
