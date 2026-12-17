import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { Plugin, Rollup } from "vite";

// Passes over the browser's build that neither Vite nor React Router
// makes. Each runs in the client environment only, after every other plugin
// has finished with the bundle.

/** Where `pageChunks` writes, within the client build, for buildEnd. */
export const pageChunksFile = ".vite/page-chunks.json";

/** Each page's MDX file, by its path in content/docs, and the scripts it needs. */
export type PageChunks = Record<string, Array<string>>;

/** The part of Lightning CSS this file calls. */
interface LightningCss {
  transform: (options: {
    filename: string;
    code: Uint8Array;
    minify: boolean;
  }) => { code: Uint8Array };
}

/**
 * Lightning CSS, the minifier Vite itself depends on, loaded from Vite so
 * that the docs need not depend on it too.
 */
const lightningcss = (): LightningCss =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- LightningCss is the part of the module this file calls; its types are Vite's dependency, not the docs'.
  createRequire(createRequire(import.meta.url).resolve("vite"))(
    "lightningcss",
  ) as LightningCss;

/**
 * Minifies the stylesheets. Vite minifies the CSS it collects, but StyleX
 * appends its rules to the root stylesheet afterward, in `generateBundle`,
 * as written: indented, a rule to a line. Each stylesheet that shrinks is
 * written again under the hash of what it now holds, and every reference to
 * the old name follows it, as StyleX does when it appends.
 */
function minifyStyles(): Plugin {
  return {
    name: "docs:minify-styles",
    apply: "build",
    enforce: "post",
    applyToEnvironment: (environment) => environment.name === "client",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const { transform } = lightningcss();
        for (const asset of Object.values(bundle)) {
          if (asset.type !== "asset" || !asset.fileName.endsWith(".css")) {
            continue;
          }
          const before =
            typeof asset.source === "string"
              ? Buffer.from(asset.source)
              : asset.source;
          const after = Buffer.from(
            transform({
              filename: asset.fileName,
              code: before,
              minify: true,
            }).code,
          ).toString();
          if (Buffer.byteLength(after) >= before.length) {
            continue;
          }
          const fileName = this.getFileName(
            this.emitFile({
              type: "asset",
              name: asset.names[0] ?? path.basename(asset.fileName),
              source: after,
            }),
          );
          if (fileName !== asset.fileName) {
            rename(bundle, asset.fileName, fileName);
            delete bundle[asset.fileName];
          }
        }
      },
    },
  };
}

/** Points every chunk and asset that names `from` at `to`. */
function rename(bundle: Rollup.OutputBundle, from: string, to: string) {
  for (const item of Object.values(bundle)) {
    if (item.type === "chunk") {
      item.code = item.code.replaceAll(from, to);
      const css = item.viteMetadata?.importedCss;
      if (css?.delete(from) === true) {
        css.add(to);
      }
    } else if (typeof item.source === "string") {
      item.source = item.source.replaceAll(from, to);
    }
  }
}

/**
 * Records, for each page's MDX, its chunk and every chunk that chunk
 * imports, for buildEnd in react-router.config.ts to preload in the page's
 * HTML. The page route loads its MDX with a dynamic import, which React
 * Router does not preload, so the examples' scripts would otherwise start
 * only once the route's have run.
 */
function pageChunks(): Plugin {
  const content = fileURLToPath(new URL("../content/docs", import.meta.url));
  return {
    name: "docs:page-chunks",
    apply: "build",
    enforce: "post",
    applyToEnvironment: (environment) => environment.name === "client",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const chunks = new Map(
          Object.values(bundle).flatMap((item) =>
            item.type === "chunk" ? [[item.fileName, item] as const] : [],
          ),
        );
        const closure = (fileName: string, seen: Set<string>) => {
          if (seen.has(fileName)) {
            return seen;
          }
          seen.add(fileName);
          for (const imported of chunks.get(fileName)?.imports ?? []) {
            closure(imported, seen);
          }
          return seen;
        };
        const pages: PageChunks = {};
        for (const chunk of chunks.values()) {
          const file = chunk.facadeModuleId?.split("?")[0];
          if (file?.startsWith(content + path.sep) && file.endsWith(".mdx")) {
            pages[path.relative(content, file).split(path.sep).join("/")] = [
              ...closure(chunk.fileName, new Set()),
            ];
          }
        }
        this.emitFile({
          type: "asset",
          fileName: pageChunksFile,
          source: JSON.stringify(pages),
        });
      },
    },
  };
}

/** The docs' own passes over the client build. */
export const buildOutput = (): Array<Plugin> => [minifyStyles(), pageChunks()];
