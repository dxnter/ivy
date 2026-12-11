# @dxnter/config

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
