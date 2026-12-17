/// <reference types="node" />
import { createRequire } from "node:module";
import path from "node:path";

import { unplugin as stylex } from "@stylexjs/unplugin";
import type { UserOptions } from "@stylexjs/unplugin";
import type { Plugin, UserConfig } from "vite";

/**
 * Options for StyleX's compiler. Ivy's settings apply first, and any given
 * here replace them, such as `cssInjectionTarget` for an app whose build
 * writes a stylesheet per route.
 */
export type IvyOptions = Partial<UserOptions>;

/** Whether the app at `root` can import `name`. */
function installed(root: string, name: string): boolean {
  try {
    createRequire(path.join(root, "package.json")).resolve(
      `${name}/package.json`,
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * The Vite settings an app on Ivy needs, as plugins: put them before the
 * framework's own, such as `react()` or `reactRouter()`.
 *
 * - StyleX's compiler, which builds Ivy's styles and the app's into one
 *   stylesheet with CSS layers.
 * - Pre-bundling for the dev server of Base UI, and of Recharts when the app
 *   has `@dxnter/charts`, whose own dependencies include CommonJS.
 * - Rolldown's lazy barrel, so a build compiles only the Ivy modules the app
 *   imports. StyleX writes the styles of every module it compiles, so
 *   without it an app ships the CSS of every component.
 * - For Vitest, Ivy's packages compiled with the app's code rather than
 *   loaded as they are, since their styles need the compiler.
 */
export function ivy(options: IvyOptions = {}): Array<Plugin> {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- @stylexjs/unplugin declares its Vite plugin as returning any.
  const compiler = stylex.vite({
    useCSSLayers: true,
    runtimeInjection: false,
    unstable_moduleResolution: { type: "commonJS" },
    ...options,
  }) as Plugin;
  const settings: Plugin = {
    name: "ivy",
    config(config) {
      const root = path.resolve(config.root ?? process.cwd());
      const settings: UserConfig & {
        test?: { server: { deps: { inline: Array<RegExp> } } };
      } = {
        optimizeDeps: {
          include: [
            "@dxnter/ui > @base-ui/react",
            ...(installed(root, "@dxnter/charts")
              ? ["@dxnter/charts > recharts"]
              : []),
          ],
        },
        build: { rolldownOptions: { experimental: { lazyBarrel: true } } },
        test: { server: { deps: { inline: [/@dxnter\/(?:ui|charts)\b/] } } },
      };
      return settings;
    },
  };
  return [compiler, settings];
}
