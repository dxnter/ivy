import { createRequire } from "node:module";
import path from "node:path";

import type { Plugin, Rollup } from "vite";

// Passes over the browser's build that neither Vite nor React Router
// makes. Each runs in the client environment only, after every other plugin
// has finished with the bundle.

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

/** The docs' own passes over the client build. */
export const buildOutput = (): Array<Plugin> => [minifyStyles()];
