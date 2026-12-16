# @dxnter/config

## 0.20.0

### Minor Changes

- 5ca5e99: Add `ivy/no-direct-font` to `recommended`. It flags a side-effect import of a `@fontsource` package, which adds a face without the fallback `@dxnter/ui/fonts` pairs with it. Import `@dxnter/ui/fonts` instead.

## 0.19.0

No changes in this release.

## 0.18.0

No changes in this release.

## 0.17.0

No changes in this release.

## 0.16.1

No changes in this release.

## 0.16.0

### Minor Changes

- c50be05: Add `ivy/xstyle-null-default` to `recommended`. It flags a `default: null` in a style passed as `xstyle`, which removes the component's own value for that property rather than keeping it.

## 0.15.0

No changes in this release.

## 0.14.1

No changes in this release.

## 0.14.0

No changes in this release.

## 0.13.0

### Minor Changes

- 8ad43f5: Add four opt-in Oxlint rules for test sleeps, fetch cancellation, restricted imports and page transitions. Both presets keep their current defaults.

## 0.12.3

No changes in this release.

## 0.12.2

### Patch Changes

- a3356b1: `ivy/ellipsis` leaves three periods alone when they start spread or rest syntax (`...rows`, `...[a]`, `...{ a }`, `...(a)`). A string that holds code, such as a snippet or a generated declaration, used to be rewritten into code that no longer runs, and `oxlint --fix` applied that without a prompt.

## 0.12.1

No changes in this release.

## 0.12.0

No changes in this release.

## 0.11.0

### Minor Changes

- fa454d2: Add `Pressable`, a quiet button for content a `Button`'s one line cannot hold, such as an icon over its name or a title over a line of detail. `ivy/no-raw-element` now suggests it beside `Button` for a raw `<button>`.

## 0.10.0

No changes in this release.

## 0.9.0

### Minor Changes

- 94a8534: A new rule, `ivy/no-raw-element`, flags a JSX element that `@dxnter/ui` has a component for, such as `<button>`, `<a>` or `<input type="checkbox">`, and names the component to use. A hidden input is allowed.
  
  **Breaking:** `recommended` turns the rule on as an error, so an app on that preset sees new findings where it writes those elements. Replace each with the component the message names, or suppress the line with the reason it stays an element. `base` is unchanged.

## 0.8.2

No changes in this release.

## 0.8.1

No changes in this release.

## 0.8.0

No changes in this release.

## 0.7.0

No changes in this release.

## 0.6.0

No changes in this release.

## 0.5.0

### Patch Changes

- fac720a: The interface rules catch what they missed and stop flagging what is right. `ivy/color-literal` passes a link target or id spelled in hex letters, such as `#add`, an order number such as `#1042`, a selector such as `#add-row`, an SVG reference such as `url(#fade)`, and prose such as "Pick a color(s)"; a hex of letters only or digits only still counts when it is a gray, sits among other CSS or is the value of a color property, and a color function counts only when it opens onto a color's value. `ivy/could-not` flags a failure that starts with "Failed to", a passive with a common irregular participle such as "could not be sent" or "could not be found", and a title ending in "failed!". `ivy/transition-all` checks every entry of a comma-separated transition, so `"opacity 150ms, all 300ms"` is flagged. Each rule's documentation link opens its page on the docs site.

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
