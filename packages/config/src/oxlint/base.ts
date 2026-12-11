import cloudflare from "@cloudflare/oxlint-config";

import type { Preset } from "./preset.ts";

const tests = [
  "**/*.{test,spec}.{ts,tsx,mts,cts,js,jsx,mjs,cjs}",
  "**/__tests__/**",
];

/**
 * Lint rules for any TypeScript repository: Cloudflare's preset, which builds
 * on @nkzw/oxlint-config, with the changes below. Every rule is an error,
 * rule categories stay off so an Oxlint upgrade cannot turn rules on, and a
 * suppression that no longer suppresses anything is itself an error.
 *
 * Oxlint reads `env` and `ignorePatterns` only from the root config, so a
 * repository passes them on: `env: base.env, ignorePatterns: base.ignorePatterns`.
 */
export const base: Preset = {
  ...cloudflare,
  ignorePatterns: [
    ...cloudflare.ignorePatterns,
    "**/dist/**",
    // Coding agents keep worktrees, skills and settings here: copies of the
    // repository or tooling that is not the repository's own source.
    "**/.agents/**",
    "**/.claude/**",
    "**/.codex/**",
    "**/.cursor/**",
  ],
  jsPlugins: [
    ...(cloudflare.jsPlugins ?? []),
    {
      name: "dxnter",
      specifier: import.meta.resolve("@dxnter/config/plugins/dxnter"),
    },
  ],
  options: {
    ...cloudflare.options,
    // A warning is a finding nobody has to fix. Nothing here warns, and a
    // rule a repository adds at "warn" fails the run all the same.
    denyWarnings: true,
  },
  rules: {
    ...cloudflare.rules,

    // Changes to Cloudflare's preset.

    // `== null` is the one comparison that covers null and undefined
    // together; spelling it out twice adds nothing a reader needs.
    eqeqeq: ["error", "always", { null: "ignore" }],
    // `instanceof` is how DOM nodes, errors, dates and promises are told
    // apart; the alternatives are less precise.
    "@nkzw/no-instanceof": "off",
    // @dxnter/config/tsconfig turns on `exactOptionalPropertyTypes`, under
    // which a conditional spread is how an object leaves a property out.
    "quality/no-conditional-empty-object-spread": "off",

    // Additions.

    "dxnter/require-suppression-reason": "error",
    "import/no-cycle": "error",
    "react/no-array-index-key": "error",
    "typescript/no-deprecated": "error",
    "vitest/no-disabled-tests": "error",

    // Accessibility, as Biome's recommended rules held it before.
    "jsx-a11y/anchor-has-content": "error",
    "jsx-a11y/anchor-is-valid": "error",
    "jsx-a11y/aria-activedescendant-has-tabindex": "error",
    "jsx-a11y/aria-props": "error",
    "jsx-a11y/aria-proptypes": "error",
    "jsx-a11y/aria-role": "error",
    "jsx-a11y/aria-unsupported-elements": "error",
    "jsx-a11y/autocomplete-valid": "error",
    "jsx-a11y/click-events-have-key-events": "error",
    "jsx-a11y/heading-has-content": "error",
    "jsx-a11y/html-has-lang": "error",
    "jsx-a11y/iframe-has-title": "error",
    "jsx-a11y/img-redundant-alt": "error",
    "jsx-a11y/interactive-supports-focus": "error",
    "jsx-a11y/label-has-associated-control": "error",
    "jsx-a11y/lang": "error",
    "jsx-a11y/media-has-caption": "error",
    "jsx-a11y/mouse-events-have-key-events": "error",
    "jsx-a11y/no-access-key": "error",
    "jsx-a11y/no-aria-hidden-on-focusable": "error",
    // A component's own `autoFocus` prop is an API, used where a dialog or
    // a new row takes focus; only an element grabbing focus is flagged.
    "jsx-a11y/no-autofocus": ["error", { ignoreNonDOM: true }],
    "jsx-a11y/no-distracting-elements": "error",
    "jsx-a11y/no-interactive-element-to-noninteractive-role": "error",
    "jsx-a11y/no-noninteractive-element-to-interactive-role": "error",
    "jsx-a11y/no-noninteractive-tabindex": "error",
    "jsx-a11y/no-redundant-roles": "error",
    "jsx-a11y/no-static-element-interactions": "error",
    "jsx-a11y/prefer-tag-over-role": "error",
    "jsx-a11y/role-has-required-aria-props": "error",
    "jsx-a11y/role-supports-aria-props": "error",
    "jsx-a11y/scope": "error",
    "jsx-a11y/tabindex-no-positive": "error",
  },
  overrides: [
    ...(cloudflare.overrides ?? []),
    {
      // React ignores what an event handler returns, so an async handler is
      // how a click starts async work. `no-floating-promises` still catches
      // a promise the handler drops.
      files: ["**/*.{tsx,jsx}"],
      rules: {
        "@typescript-eslint/no-misused-promises": [
          "error",
          { checksVoidReturn: { attributes: false } },
        ],
      },
    },
    {
      // A test asserts the type of what it rendered or built itself, and
      // fails at once when that is wrong; and a helper reads best beside the
      // test that uses it.
      files: tests,
      rules: {
        "typescript/no-unsafe-type-assertion": "off",
        "unicorn/consistent-function-scoping": "off",
      },
    },
  ],
};
