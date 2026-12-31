# @dxnter/config

## 0.25.0

No changes in this release.

## 0.24.0

No changes in this release.

## 0.23.1

No changes in this release.

## 0.23.0

### Patch Changes

- a24ab53: `ivy/button-label` now checks `UI.Button` when you import `* as UI` from `@dxnter/ui`. It also recognizes `UI.Badge`, `UI.Kbd` and `UI.ShortcutKeys` beside a label. If the rule flags a row with several parts, use `Pressable` and lay them out with `xstyle`.

## 0.22.1

No changes in this release.

## 0.22.0

### Minor Changes

- 38fc4f9: A new rule, `ivy/button-label`, flags a `Button` that holds two or more parts, such as a time beside a message, and points to `Pressable`. A `Button` keeps one label on one line and never shrinks, so such parts ran past its edge and widened the page. Text, a self-closing mark such as a logo or trailing icon, and a `Badge`, `Kbd` or `ShortcutKeys` are not parts.
  
  **Breaking:** `recommended` turns the rule on as an error, so an app on that preset sees new findings where a `Button` holds several parts. Move each to `Pressable` and lay the parts out with its `xstyle`, or suppress the line with the reason it stays a `Button`. `base` is unchanged.

## 0.21.2

### Patch Changes

- 846823d: The Oxfmt preset `format` skips every `CHANGELOG.md`. Changesets writes an entry of more than one paragraph with spacing Oxfmt rewrites, so `oxfmt --check` failed on the release commit of a repository that formats with the preset. A repository that listed `**/CHANGELOG.md` in its own `ignorePatterns` can drop it.

## 0.21.1

### Patch Changes

- f069ac3: Each package now includes its `CHANGELOG.md`, so `node_modules/@dxnter/<package>/CHANGELOG.md` lists what changed in every version, as the `adopt-dxnter-config` skill expects when it upgrades an app.
- b844d3e: `dxnter/no-browser-state-in-render` reports `Date.now`, `Math.random`, `performance.now` and `crypto.randomUUID` handed uncalled to a hook that calls them during render, as `useState(Date.now)`, `useReducer(reduce, null, Math.random)` or `useMemo(crypto.randomUUID, [])`. Like `useState(() => Date.now())`, which it already reported, each makes a prerendered page differ from the first client render. An app may see new findings on upgrade; fix them as the rule's page describes.

## 0.21.0

### Minor Changes

- 80a311f: **Breaking:** `recommended` adds `ivy/chart-time-zone`, so an app with charts of times sees new findings on upgrade. It flags a `TrendChart`, `TrendComparison` or `SmallMultiples` from `@dxnter/charts` with no `timeZone`. On a page rendered on a server or at build, such a chart writes its times in UTC and rewrites them in the reader's zone once the page hydrates.
  
  To migrate, pass `timeZone` to each chart the rule flags: `"UTC"` for times that belong to no place, a fixed zone such as `"Europe/Berlin"` for times of one place, or a zone the server knows, such as one stored with the account. A chart that spreads props, or whose own `formatTime` (and `formatTick`, on the trend charts) write every time it shows, is not flagged.
- 80a311f: **Breaking:** new default rules, so an app sees new findings on upgrade. Run the `adopt-dxnter-config` skill's upgrade steps, then fix each finding as below or suppress its line with the reason it holds.
  
  - `base` turns on `react/jsx-no-constructed-context-values`. It flags a context provider whose `value` is an object, array or function built in render, which re-renders every consumer whenever the provider renders. Wrap the value in `useMemo` on what it holds, and its functions in `useCallback`, or move a value that depends on nothing out of the component.
  - `recommended` adds `ivy/image-size`, outside tests. It flags an `Image` from `@dxnter/ui` with neither `height` nor `aspectRatio`, and an `<img>` without both `width` and `height`, which take no room until the picture arrives and move the content around them when it does. Give the `Image` an `aspectRatio` (or a `height`), and the `<img>` its `width` and `height` or a StyleX style that sets them; a picture in a fixed-size container takes a suppression that says so.
  - `base` adds `dxnter/no-browser-state-in-render`. It flags a component or hook that reads `window`, `document`, `navigator`, `location`, `screen`, storage, `matchMedia()` or the window's size while it renders, in its body, in a `useState`, `useReducer`, `useMemo` or `useRef` initializer, or one call into a function of the same file; and `Date.now()`, `new Date()`, `Math.random()`, `performance.now()` or `crypto.randomUUID()` in those initializers. A prerendered or server-rendered page and the first render in the browser differ there. Read the value with `useSyncExternalStore` and a server snapshot, or in an effect, and use `useId` for an id. A `typeof window` check does not count as a fix. An app that never renders on a server, with no prerendering, turns the rule off in an override with the reason; a read that cannot change what renders takes a suppression on its line.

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
