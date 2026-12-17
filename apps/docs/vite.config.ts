import { ivy } from "@dxnter/ui/vite";
import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";

import { buildOutput } from "./lib/build-output.ts";
import { mdx } from "./lib/mdx.ts";

export default defineConfig({
  plugins: [
    mdx(),
    ivy({
      // The client build emits a stylesheet per route module; every page
      // links the root's, so the StyleX rules go there.
      cssInjectionTarget: (fileName: string) =>
        /(?:^|\/)root-[\w-]+\.css$/.test(fileName),
    }),
    reactRouter(),
    buildOutput(),
  ],
  // @dxnter/ui is linked from the workspace; without this the dev server's
  // renderer and Ivy's components each load their own React.
  resolve: { dedupe: ["react", "react-dom"] },
});
