# @dxnter/config

## 0.4.1

### Patch Changes

- 92c1b31: `base` stops flagging code that is right as written. `jsx-a11y/prefer-tag-over-role` is off: what it flags is a live region, an SVG mark or a composite widget, where the element it names is the wrong one; delete its suppressions. In `.tsx`, where TypeScript checks every prop and rejects a bare `>` or `}`, `react/no-unknown-property` and `react/no-unescaped-entities` are off. `no-console` is off for command-line programs: `scripts/`, `bin/`, `cli.ts` and `*-cli.ts`. A test directory (`test/`, `tests/`, `e2e/`) now counts as tests, with Cloudflare's test relaxations, and tests may call a fixture's `use` without `react/rules-of-hooks`.

## 0.4.0

### Minor Changes

- 47ecf80: **Breaking:** the Biome configs are gone. `@dxnter/config` now ships Oxlint presets (`base` and `recommended` from `@dxnter/config/oxlint`) built on Cloudflare's preset, an Oxfmt preset (`format` from `@dxnter/config/oxfmt`), and the interface rules as an Oxlint plugin with fixes. Every rule is an error, type-aware rules run on `tsrs`, and a suppression needs a reason after `--`. New rules: `ivy/could-not` and `ivy/hover-behind-media`. Install `oxlint`, `oxfmt` and `tsrs` beside it, and follow the `adopt-dxnter-config` skill in the package to move a repository over.

## 0.3.0

No changes in this release.

## 0.2.0

### Patch Changes

- b28fd5c: Add a `base` Biome config for any TypeScript repository: spaces, Biome's recommended rules and import sorting, without Ivy's interface rules. `recommended` now extends it and is unchanged for apps.

## 0.1.1

No changes in this release.

## 0.1.0

### Minor Changes

- First release.
