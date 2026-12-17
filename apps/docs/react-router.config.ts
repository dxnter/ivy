import { copyFile, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import type { Config } from "@react-router/dev/config";
import { runnerImport } from "vite";

import type { docsLlms, searchIndex, source } from "./app/lib/source.server.ts";
import { pageChunksFile } from "./lib/build-output.ts";
import type { PageChunks } from "./lib/build-output.ts";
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

/**
 * Removes the server build's stylesheet from the browser's assets. React
 * Router copies the server build's assets there, and with them the
 * stylesheet the server build wrote, unminified, which no page links: the
 * pages link the client build's. The build fails if a file of the site
 * names it, rather than leave that file pointing at nothing.
 */
async function removeServerStylesheet(client: string) {
  const assets = path.join(client, "assets");
  const unused = (await readdir(assets)).filter((file) =>
    /^server-build-[\w-]+\.css$/.test(file),
  );
  if (unused.length === 0) {
    return;
  }
  const files = await readdir(client, { recursive: true, withFileTypes: true });
  for (const file of files) {
    if (!file.isFile() || !/\.(?:html|data|js|css)$/.test(file.name)) {
      continue;
    }
    const where = path.join(file.parentPath, file.name);
    const text = await readFile(where, "utf8");
    const named = unused.find((name) => text.includes(name));
    if (named !== undefined) {
      throw new Error(
        `${path.relative(client, where)} names ${named}, the server build's stylesheet, which no page should load`,
      );
    }
  }
  for (const name of unused) {
    await rm(path.join(assets, name));
  }
}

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

    // Each page's HTML preloads the scripts of its own content, which the
    // route imports only once it runs, beside the route's own.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- lib/build-output.ts writes this file as PageChunks in the same build.
    const chunks = JSON.parse(
      await readFile(path.join(client, pageChunksFile), "utf8"),
    ) as PageChunks;
    await rm(path.join(client, path.dirname(pageChunksFile)), {
      recursive: true,
    });
    for (const page of pages.source.getPages()) {
      const files = chunks[page.path];
      if (files === undefined) {
        throw new Error(`No chunk for ${page.path}`);
      }
      const htmlFile = path.join(client, page.url, "index.html");
      const html = await readFile(htmlFile, "utf8");
      const have = new Set(
        [...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map(
          (link) => link[1],
        ),
      );
      const links = files
        .map((file) => `/${file}`)
        .filter((href) => !have.has(href))
        .map((href) => `<link rel="modulepreload" href="${href}"/>`)
        .join("");
      // At the end of the head, after the stylesheets: the page cannot
      // paint before they arrive, and these are needed only after the
      // route's scripts have run.
      const at = html.indexOf("</head>");
      if (at === -1) {
        throw new Error(`No </head> in ${htmlFile}`);
      }
      await writeFile(htmlFile, html.slice(0, at) + links + html.slice(at));
    }

    await removeServerStylesheet(client);
  },
} satisfies Config;
