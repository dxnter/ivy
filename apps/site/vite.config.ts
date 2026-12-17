import { ivy } from "@dxnter/ui/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(async ({ mode }) => ({
  ...(mode === "sweep" && {
    base: "/workbench/",
    build: { outDir: "dist/sweep", rolldownOptions: { input: "sweep.html" } },
  }),
  plugins: [
    ivy(),
    react(),
    mode === "sweep" && (await import("../docs/lib/mdx.ts")).workbenchMdx(),
  ],
}));
