import { base, tests } from "./base.ts";
import type { Preset } from "./preset.ts";

/**
 * Lint rules for an app built on @dxnter/ui: `base` plus Ivy's interface
 * rules, and the StyleX import form Ivy's components use.
 */
export const recommended: Preset = {
  ...base,
  jsPlugins: [
    ...base.jsPlugins,
    {
      name: "ivy",
      specifier: import.meta.resolve("@dxnter/config/plugins/ivy"),
    },
  ],
  rules: {
    ...base.rules,
    // StyleX documents `import * as stylex`, and its compiler reads
    // `stylex.create` and `stylex.props` from that namespace. (Each change
    // to an inherited rule uses the inherited key: Oxlint treats `import-x/`
    // and `import/` as one rule, but not as one key.)
    "import-x/no-namespace": ["error", { ignore: ["@stylexjs/stylex"] }],
    "ivy/ampersand": "error",
    "ivy/chart-time-zone": "error",
    "ivy/color-literal": "error",
    "ivy/could-not": "error",
    "ivy/ellipsis": "error",
    "ivy/hover-behind-media": "error",
    "ivy/image-size": "error",
    "ivy/no-direct-font": "error",
    "ivy/no-export-all": "error",
    "ivy/no-raw-element": "error",
    "ivy/transition-all": "error",
    "ivy/xstyle-null-default": "error",
  },
  overrides: [
    ...base.overrides,
    {
      // A test renders pictures as fixtures, where nothing on a page moves.
      files: tests,
      rules: { "ivy/image-size": "off" },
    },
  ],
};
