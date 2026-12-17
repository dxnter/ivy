import { copyFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type { Config } from "@react-router/dev/config";
import { runnerImport } from "vite";

import type { docsLlms, searchIndex, source } from "./app/lib/source.server.ts";
import { mdx } from "./lib/mdx.ts";

type Pages = {
  source: typeof source;
  docsLlms: typeof docsLlms;
  searchIndex: typeof searchIndex;
};

// React Router loads this config without the app's Vite plugins.
const loadPages = async () =>
  (
    await runnerImport<Pages>("./app/lib/source.server.ts", {
      plugins: [mdx()],
    })
  ).module;

// The site is static: every page, and the Markdown agents read, is rendered
// at build time and served as files.
export default {
  ssr: false,
  async prerender({ getStaticPaths }) {
    const pages = await loadPages();
    const paths = new Set(getStaticPaths());
    for (const page of pages.source.getPages()) {
      paths.add(page.url);
      // The page's social image, from routes/og.tsx.
      paths.add(`/og${page.url === "/" ? "/index" : page.url}.png`);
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
  async buildEnd({ reactRouterConfig }) {
    const client = path.join(reactRouterConfig.buildDirectory, "client");
    // Vercel answers an address with no file with 404.html, so it gets the
    // app's shell: the app starts, finds no page and shows its not-found
    // page.
    await copyFile(
      path.join(client, "__spa-fallback.html"),
      path.join(client, "404.html"),
    );

    const pages = await loadPages();
    // The search index the palette fetches, at the address the pages give.
    const index = await pages.searchIndex();
    await writeFile(path.join(client, index.href), index.body);
  },
} satisfies Config;
