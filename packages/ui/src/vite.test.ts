// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";

import { ivy } from "./vite.ts";

type Rule = [
  string,
  { ltr: string; rtl: null; constKey?: string; constVal?: string },
  number,
];

/** The parts of a build's output the filter and StyleX's plugin read. */
type Output =
  | { type: "asset"; fileName: string; source: string }
  | {
      type: "chunk";
      code: string;
      modules: Record<string, { renderedLength: number }>;
    };

/** What the test reaches of StyleX's plugin, as `ivy()` returns it. */
interface Compiler {
  __stylexGetSharedStore: () => { rulesById: Map<string, Array<Rule>> };
  generateBundle: (
    this: unknown,
    options: unknown,
    bundle: Record<string, Output>,
  ) => void;
}

const color = (name: string, value: string): Rule => [
  name,
  { ltr: `.${name}{color:${value}}`, rtl: null },
  3000,
];
const keyframes = (name: string): Rule => [
  name,
  { ltr: `@keyframes ${name}{from{opacity:0}to{opacity:1}}`, rtl: null },
  0,
];

function compiler(): Compiler {
  const [plugin] = ivy();
  // oxlint-disable-next-line quality/no-chained-type-assertions -- Vite's Plugin type does not declare the members of @stylexjs/unplugin 0.19's plugin that vite.ts wraps.
  return plugin as unknown as Compiler;
}

/**
 * Runs the plugin's generateBundle over a build that loaded `loaded`, whose
 * one chunk holds `code` and the code of `rendered`, and returns the
 * stylesheet StyleX appended to the build's CSS asset.
 */
function build(
  plugin: Compiler,
  {
    loaded,
    rendered,
    code = "",
  }: { loaded: Array<string>; rendered: Array<string>; code?: string },
): string {
  const css = {
    type: "asset" as const,
    fileName: "assets/index.css",
    source: "",
  };
  const modules = Object.fromEntries(
    loaded.map((id) => [id, { renderedLength: rendered.includes(id) ? 1 : 0 }]),
  );
  const context = {
    getModuleIds: () => loaded.values(),
    emitFile: () => "css",
    getFileName: () => css.fileName,
  };
  plugin.generateBundle.call(
    context,
    {},
    {
      [css.fileName]: css,
      "assets/index.js": { type: "chunk", code, modules },
    },
  );
  return css.source;
}

describe("ivy()", () => {
  const plugin = compiler();
  const store = plugin.__stylexGetSharedStore().rulesById;

  beforeEach(() => {
    store.clear();
    store.set("/app/kept.tsx", [color("xkept", "red")]);
    store.set("/app/dropped.tsx", [color("xdropped", "blue")]);
    store.set("/app/tokens.stylex.ts", [
      ["xtokens", { ltr: ":root, .xtokens{--xaccent:green;}", rtl: null }, 0],
    ]);
  });

  it("writes the rules of modules with code in the bundle and of .stylex files", () => {
    const css = build(plugin, {
      loaded: ["/app/kept.tsx", "/app/dropped.tsx", "/app/tokens.stylex.ts"],
      rendered: ["/app/kept.tsx"],
    });
    expect(css).toContain(".xkept");
    expect(css).toContain("--xaccent");
    expect(css).not.toContain(".xdropped");
  });

  it("leaves out the rules of modules another build loaded", () => {
    const css = build(plugin, {
      loaded: ["/app/kept.tsx"],
      rendered: ["/app/kept.tsx"],
    });
    expect(css).toContain(".xkept");
    expect(css).not.toContain("--xaccent");
    expect(css).not.toContain(".xdropped");
  });

  it("keeps a dropped module's keyframes only while the output names them", () => {
    store.set("/app/motion.ts", [keyframes("xfade-B"), keyframes("xspin-B")]);
    const css = build(plugin, {
      loaded: ["/app/kept.tsx", "/app/motion.ts"],
      rendered: ["/app/kept.tsx"],
      code: 'el.style.animationName = "xfade-B";',
    });
    expect(css).toContain("@keyframes xfade-B");
    expect(css).not.toContain("xspin-B");
  });

  it("writes no stylesheet when the rules it keeps are constants alone", () => {
    const hover = "@media (hover: hover)";
    store.set("/app/media.stylex.ts", [
      [
        "xhover",
        { constKey: "xhover", constVal: hover, ltr: "", rtl: null },
        0,
      ],
    ]);
    const css = build(plugin, {
      loaded: ["/app/dropped.tsx", "/app/media.stylex.ts"],
      rendered: [],
    });
    expect(css).toBe("");
  });

  it("gives the store back every rule after it writes", () => {
    build(plugin, { loaded: ["/app/kept.tsx"], rendered: ["/app/kept.tsx"] });
    expect([...store.keys()]).toEqual([
      "/app/kept.tsx",
      "/app/dropped.tsx",
      "/app/tokens.stylex.ts",
    ]);
  });
});
