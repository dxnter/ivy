import { reactRouter } from "@react-router/dev/vite";
import { unplugin as stylex } from "@stylexjs/unplugin";
import { defineConfig } from "vite";

import { mdx } from "./lib/mdx.ts";

export default defineConfig({
  // oxlint-disable-next-line typescript/no-unsafe-assignment -- @stylexjs/unplugin declares its Vite plugin as returning any.
  plugins: [
    mdx(),
    stylex.vite({
      useCSSLayers: true,
      runtimeInjection: false,
      unstable_moduleResolution: { type: "commonJS" },
      // The client build emits a stylesheet per route module; every page
      // links the root's, so the StyleX rules go there.
      cssInjectionTarget: (fileName: string) =>
        /(?:^|\/)root-[\w-]+\.css$/.test(fileName),
    }),
    reactRouter(),
  ],
  // @dxnter/ui is linked from the workspace; without this the dev server's
  // renderer and Ivy's components each load their own React.
  resolve: { dedupe: ["react", "react-dom"] },
});
