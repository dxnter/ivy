/// <reference types="node" />
import { createRequire } from "node:module";
import path from "node:path";

import { unplugin as stylex } from "@stylexjs/unplugin";
import type { UserOptions } from "@stylexjs/unplugin";
import type { Plugin, Rollup, UserConfig } from "vite";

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

/** A rule as StyleX's compiler records it: its key, its CSS and priority. */
type Rule = [string, { ltr: string; rtl?: string | null }, number];

/**
 * The parts of `@stylexjs/unplugin` 0.19's Vite plugin the filter below
 * reaches into. Its stylesheet is made from a store shared by every build
 * in the process, keyed by module ID, merged with a copy of the plugin's
 * own that `__stylexResetState` empties.
 */
interface StyleXPlugin extends Plugin {
  __stylexGetSharedStore?: () => { rulesById: Map<string, Array<Rule>> };
  __stylexResetState?: () => void;
}

/** `generateBundle` or `writeBundle`, which see a build's whole output. */
type OutputHook<Rest extends Array<unknown>> = (
  this: Rollup.PluginContext,
  options: Rollup.NormalizedOutputOptions,
  bundle: Rollup.OutputBundle,
  ...rest: Rest
) => void | Promise<void>;

/**
 * A StyleX define file, which holds the variables, constants and markers
 * that other modules' rules read. The bundle may keep none of its code.
 */
const defineFile = /\.stylex\.[cm]?[jt]sx?$/;

/**
 * A rule StyleX names with a plain string a module exports: keyframes, a
 * position-try fallback or a view-transition class. Its key is that name.
 */
const namedRule = /^(?:@keyframes|@position-try|::view-transition)/;

/**
 * The rules of `store` the output in `bundle` needs, in the store's order:
 * every rule of a module this build loaded and kept code of, and of every
 * `.stylex.*` file it loaded. Of a module the bundle holds no code of, it
 * keeps only the named rules whose name the output's code or kept rules
 * still hold. A bundler that inlines constants drops a module that exported
 * nothing but such names, and leaves the names where they were used.
 */
function rulesInOutput(
  store: ReadonlyMap<string, Array<Rule>>,
  loaded: ReadonlySet<string>,
  bundle: Rollup.OutputBundle,
): Map<string, Array<Rule>> {
  const rendered = new Set<string>();
  const code: Array<string> = [];
  for (const output of Object.values(bundle)) {
    if (output.type === "chunk") {
      code.push(output.code);
      for (const [id, module] of Object.entries(output.modules)) {
        if (module.renderedLength > 0) {
          rendered.add(id);
        }
      }
    }
  }
  const kept = new Map<string, Array<Rule>>();
  const dropped = new Map<string, Array<Rule>>();
  for (const [id, rules] of store) {
    if (!loaded.has(id)) {
      continue;
    }
    if (rendered.has(id) || defineFile.test(id.split("?")[0] ?? id)) {
      kept.set(id, rules);
    } else {
      dropped.set(id, rules);
    }
  }
  let text: string | undefined;
  for (const [id, rules] of dropped) {
    const named = rules.filter(([name, css]) => {
      if (!namedRule.test(css.ltr)) {
        return false;
      }
      text ??= [
        ...code,
        ...[...kept.values()].flat().map(([, rule]) => rule.ltr),
      ].join("\n");
      return text.includes(name);
    });
    if (named.length > 0) {
      kept.set(id, named);
    }
  }
  // StyleX's compiler cannot write a stylesheet of constants alone, which
  // hold no CSS, and fails the build. An output that keeps no rule with CSS,
  // such as an app that draws only a DialogClose, gets no stylesheet.
  if (![...kept.values()].flat().some(([, css]) => css.ltr !== "")) {
    return new Map();
  }
  // Back in the store's order, which StyleX keeps among rules of equal
  // priority.
  return new Map(
    [...store].flatMap(([id]) => {
      const rules = kept.get(id);
      return rules === undefined ? [] : [[id, rules] as const];
    }),
  );
}

/**
 * Wraps one of the StyleX plugin's output hooks so the stylesheet it writes
 * holds only `rulesInOutput`. For the call, the shared store holds just
 * those rules and the plugin's own copy is emptied; then the store gets
 * every rule back, for the next output and for other builds in the process.
 * The plugin reads the store before its first await, so restoring it when
 * the hook returns, rather than when its promise settles, is enough.
 */
function withRulesInOutput<Rest extends Array<unknown>>(
  compiler: StyleXPlugin,
  hook: OutputHook<Rest>,
): OutputHook<Rest> {
  return function (options, bundle, ...rest) {
    const store = compiler.__stylexGetSharedStore?.().rulesById;
    if (store === undefined || compiler.__stylexResetState === undefined) {
      return hook.call(this, options, bundle, ...rest);
    }
    const all = [...store];
    const kept = rulesInOutput(store, new Set(this.getModuleIds()), bundle);
    store.clear();
    for (const [id, rules] of kept) {
      store.set(id, rules);
    }
    compiler.__stylexResetState();
    try {
      return hook.call(this, options, bundle, ...rest);
    } finally {
      store.clear();
      for (const [id, rules] of all) {
        store.set(id, rules);
      }
    }
  };
}

/**
 * The Vite settings an app on Ivy needs, as plugins: put them before the
 * framework's own, such as `react()` or `reactRouter()`.
 *
 * - StyleX's compiler, which builds Ivy's styles and the app's into one
 *   stylesheet with CSS layers. In a build, that stylesheet holds the rules
 *   of the modules whose code the bundle keeps, and of every `.stylex.*`
 *   file, so an app ships the styles of the components it uses however it
 *   imports them.
 * - Pre-bundling for the dev server of Base UI, and of Recharts when the app
 *   has `@dxnter/charts`, whose own dependencies include CommonJS.
 * - Rolldown's lazy barrel, so a build compiles only the Ivy modules the app
 *   imports, which keeps it fast.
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
  }) as StyleXPlugin;
  // StyleX writes the rules of every module it compiled, including those
  // tree shaking removed (decision 0029). Both hooks are plain functions in
  // @stylexjs/unplugin 0.19; any other shape is left as it is.
  const { generateBundle, writeBundle } = compiler;
  if (typeof generateBundle === "function") {
    compiler.generateBundle = withRulesInOutput(compiler, generateBundle);
  }
  if (typeof writeBundle === "function") {
    compiler.writeBundle = withRulesInOutput(compiler, writeBundle);
  }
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
