import type { Config } from "@react-router/dev/config";
import { fumadocsMdx } from "fumadocs-mdx/vite";
import { runnerImport } from "vite";

import type { docsLlms, source } from "./app/lib/source.ts";

// The site is static: every page, and the Markdown agents read, is rendered
// at build time and served as files.
export default {
  ssr: false,
  async prerender({ getStaticPaths }) {
    // React Router loads this config without the app's Vite plugins.
    const pages = (
      await runnerImport<{ source: typeof source; docsLlms: typeof docsLlms }>(
        "./app/lib/source.ts",
        { plugins: [fumadocsMdx()] },
      )
    ).module;
    const paths = new Set(getStaticPaths());
    for (const page of pages.source.getPages()) {
      paths.add(page.url);
    }
    for (const file of await pages.docsLlms.files()) {
      paths.add(
        file === "/llms.txt" || file === "/llms-full.txt"
          ? file
          : `/llms.mdx${file}`,
      );
    }
    return [...paths];
  },
} satisfies Config;
