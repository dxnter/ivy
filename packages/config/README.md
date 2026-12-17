# @dxnter/config

Oxlint and Oxfmt presets and a TypeScript base: one lint preset for any
TypeScript repository, and one that adds Ivy's interface rules for apps built
on `@dxnter/ui`.

> [!NOTE]
> Ivy is the design system I build all of my apps on, and its look suits
> them. Install it as it is, fork it, or take the parts you want. I don't
> offer support or keep a roadmap, issues are turned off, and any release may
> change whatever my apps need changed.

## Install

```sh
pnpm add -D @dxnter/config oxlint oxfmt tsrs
```

`tsrs` is the TypeScript checker Oxlint's type-aware rules run on.

## Oxlint

An app built on `@dxnter/ui` extends `recommended` in `oxlint.config.ts`:

```ts
import { recommended } from "@dxnter/config/oxlint";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [recommended],
  env: recommended.env,
  ignorePatterns: recommended.ignorePatterns,
});
```

Any other TypeScript repository extends `base` the same way. Oxlint reads
`env` and `ignorePatterns` only from the config it was started with, so both
are passed on by hand; every other setting comes through `extends`.

`base` is [Cloudflare's preset](https://github.com/cloudflare/oxlint-config),
which builds on [`@nkzw/oxlint-config`](https://github.com/nkzw-tech/oxlint-config),
with these changes:

- **Every rule is an error.** Rule categories stay off, so an Oxlint upgrade
  turns nothing on, and `denyWarnings` fails the run on a rule a repository
  adds at `warn`.
- **Type-aware rules run**, on `tsrs`, so the checker sees the same types
  `tsc` does.
- **A suppression must say why and must still suppress something.** See
  [Exceptions](#exceptions).
- **Hydration:** [`dxnter/no-browser-state-in-render`](#dxnterno-browser-state-in-render)
  catches a render that a server cannot reproduce.
- **Accessibility:** the `jsx-a11y` rules a screen reader or keyboard user
  would notice. `prefer-tag-over-role` stays off: what it flags is a live
  region, an SVG mark or a composite widget, where the element it names is
  the wrong one.
- **Also added:** `import/no-cycle`,
  `react/jsx-no-constructed-context-values`, `react/no-array-index-key`,
  `typescript/no-deprecated` and `vitest/no-disabled-tests`.
- **Relaxed:** `eqeqeq` allows `== null`; `@nkzw/no-instanceof` is off, since
  `instanceof` is how DOM nodes, errors and dates are told apart;
  `quality/no-conditional-empty-object-spread` is off, since under
  `exactOptionalPropertyTypes` a conditional spread is how an object leaves a
  property out; an async function may be a JSX event handler; in `.tsx`,
  where TypeScript checks every prop and rejects a bare `>` or `}`,
  `react/no-unknown-property` and `react/no-unescaped-entities` are off; a
  command-line program (`scripts/`, `bin/`, `cli.ts`, `*-cli.ts`) may print
  with `console`; and tests may assert types, keep helpers beside the test
  that uses them and call a fixture's `use`. A test directory (`test/`,
  `tests/`, `e2e/`) counts as tests, with Cloudflare's test relaxations.

`recommended` is `base` plus the [interface rules](#interface-rules), and lets
`@stylexjs/stylex` be imported as a namespace, as StyleX documents.

### Optional rules

Both presets leave these rules off. Add an override for the files that
follow each convention. The three `dxnter` rules work with either preset.
The navigation rule needs the `ivy` plugin, which `recommended` loads.

- [`dxnter/no-test-sleep`](https://ivy.foster.sh/config/no-test-sleep) catches fixed waits in tests.
- [`dxnter/require-fetch-signal`](https://ivy.foster.sh/config/require-fetch-signal) checks outbound requests for a cancellation signal.
- [`dxnter/restricted-runtime-imports`](https://ivy.foster.sh/config/restricted-runtime-imports) reserves modules for the files that own them.
- [`ivy/no-direct-view-transition`](https://ivy.foster.sh/config/no-direct-view-transition) directs page changes through `startNavigation`.

```ts
overrides: [
  { files: ["**/*.spec.ts"], rules: { "dxnter/no-test-sleep": "error" } },
  { files: ["src/api/**"], rules: { "dxnter/require-fetch-signal": "error" } },
  { files: ["src/pages/**"], rules: { "ivy/no-direct-view-transition": "error" } },
],
```

### An interface without Ivy

A React app not on `@dxnter/ui` extends `base` and turns on the interface
rules that hold without Ivy. `ivy/color-literal`, `ivy/hover-behind-media`,
`ivy/no-raw-element` and `ivy/xstyle-null-default` assume Ivy's tokens, its
StyleX `media.hover` and its components, so they wait until the app moves to `@dxnter/ui` and
`recommended`:

```ts
import { base } from "@dxnter/config/oxlint";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [base],
  env: base.env,
  ignorePatterns: base.ignorePatterns,
  jsPlugins: [
    {
      name: "ivy",
      specifier: import.meta.resolve("@dxnter/config/plugins/ivy"),
    },
  ],
  rules: {
    "ivy/ampersand": "error",
    "ivy/could-not": "error",
    "ivy/ellipsis": "error",
    "ivy/transition-all": "error",
  },
});
```

### Interface code only

Interface rules belong to interface code. In a repository that also holds a
server, turn them off there with an override:

```ts
overrides: [
  {
    files: ["server/**"],
    rules: { "ivy/could-not": "off", "ivy/color-literal": "off" },
  },
],
```

Requires Oxlint 1.97 or later.

## Oxfmt

In `oxfmt.config.ts`:

```ts
import { format } from "@dxnter/config/oxfmt";
import { defineConfig } from "oxfmt";

export default defineConfig({
  ...format,
  ignorePatterns: [...format.ignorePatterns, "src/generated/**"],
});
```

Oxfmt's defaults, which match Prettier's, wrapped at 80 columns with imports
sorted. It formats JSON, CSS, Markdown and YAML as well as code, and reads
`.gitignore`. It skips every `CHANGELOG.md`: Changesets writes those, and
Oxfmt would otherwise rewrite their spacing after each release, failing
`oxfmt --check` on the release commit. Requires Oxfmt 0.82 or later.

A repository runs both, formatting first:

```json
{
  "scripts": {
    "check": "oxfmt --check && oxlint",
    "format": "oxfmt && oxlint --fix && oxfmt"
  }
}
```

## Exceptions

Mark a deliberate exception on the line before it, with the reason after
`--`:

```ts
// oxlint-disable-next-line ivy/color-literal -- mask layers take an opaque color, not a token
```

In JSX children the comment goes in braces, `{/* … */}`. A whole file that is
the exception opens with `/* oxlint-disable <rule> -- <reason> */`. Oxlint
reports most JSX findings on the attribute, not the element, so the comment
sits above the attribute.

### `dxnter/require-suppression-reason`

A suppression without a reason after `--`. The reason is what tells the next
reader, often an agent, that the exception was meant and why it is right.

## Rendering

### `dxnter/no-browser-state-in-render`

A component or hook that reads the browser while it renders: a property of
`window`, `document`, `navigator`, `location`, `screen`, `localStorage` or
`sessionStorage`, `matchMedia()`, or a bare `innerWidth`, `innerHeight` or
`devicePixelRatio`, in its body or in a `useState`, `useReducer`,
`useMemo` or `useRef` initializer. In those initializers it also flags
`Date.now()`, `new Date()`, `Math.random()`, `performance.now()` and
`crypto.randomUUID()` where `react/purity` does not. It follows one call
into a function of the same file. A server or a prerender cannot read any
of these, so the page it renders and the first render in the browser
differ. Read the value with `useSyncExternalStore` and a server snapshot,
or in an effect; use `useId` for an id. A `typeof window` check does not
exempt a read. An app that never renders on a server turns the rule off
in an override, with the reason.

## Interface rules

### `ivy/color-literal`

A hex color or a color function (`rgb()`, `oklch()` and the rest) in a string
or template. Colors come from the tokens in `@dxnter/ui/tokens.stylex`, so a
theme changes every surface at once.

### `ivy/no-direct-font`

A side-effect import of a `@fontsource` package. Faces come from
`@dxnter/ui/fonts`, which pairs the interface face with a fallback of the
same size, so text does not move when the face arrives. Importing a font
file for its URL or bytes, as an image renderer does, is fine.

### `ivy/ellipsis`

Three periods where the ellipsis character `…` belongs, in visible text,
strings and templates. Fixable. Three periods that start spread or rest
syntax (`...rows`, `...[a]`) are left alone, so a string that holds code
stays code.

### `ivy/ampersand`

A standalone `&` in visible text, an accessible name or a label. Screen
readers read it inconsistently; write "and". Fixable.

### `ivy/could-not`

A failure written passively or as a title: "Unable to save", "Cannot save",
"Failed to save", "The file could not be saved", "Export failed". Write "Could
not save", which names the action that did not happen.

### `ivy/transition-all`

A `transition` or `transitionProperty` of `all`. Name the properties, so a
layout or color change elsewhere does not animate by accident.

### `ivy/no-raw-element`

A JSX element in lower case where `@dxnter/ui` exports a component for it:
`<button>` for `Button` or `Pressable`, `<a>` for `Link`,
`<input type="checkbox">` for `Checkbox`, and the rest of the list on its
[page](https://ivy.foster.sh/config/no-raw-element). The message names the
component. A hidden input is allowed.

### `ivy/button-label`

A `Button` from `@dxnter/ui` that holds two or more parts: elements with
content of their own, such as a time beside a message. A `Button` keeps one
label on one line and never shrinks, so the parts run past its edge; use
`Pressable` and lay them out with its `xstyle`. Text, self-closing marks
(a logo, a trailing icon) and a `Badge`, `Kbd` or `ShortcutKeys` are not
parts. See its [page](https://ivy.foster.sh/config/button-label).

### `ivy/hover-behind-media`

A StyleX `:hover` style that is not behind `media.hover`. A phone fakes
hover on the element last tapped, so the hover style sticks:

```ts
backgroundColor: {
  default: color.surface,
  ":hover": { default: null, [media.hover]: color.surfaceHover },
},
```

A `:hover` that repeats its `default`, to cancel an inherited hover, is
allowed.

### `ivy/image-size`

An `Image` from `@dxnter/ui` with neither `height` nor `aspectRatio`, or an
`<img>` without both `width` and `height`. A picture without a size takes no
room until it arrives, then moves the content around it. A StyleX style in
the same file that sizes an `<img>` counts; a picture inside a `*Media`
component, given as a component's `media`, or returned by `renderImage`
is sized by its frame. Tests are exempt.

### `ivy/chart-time-zone`

A `TrendChart`, `TrendComparison` or `SmallMultiples` from `@dxnter/charts`
with no `timeZone`. Without one, a page rendered on a server or at build
writes the chart's times in UTC, then rewrites them in the reader's zone
once it hydrates. Name the zone: `"UTC"`, a fixed zone, or one the server
knows. A chart that spreads props, or whose own `formatTime` (and
`formatTick`, on the trend charts) write every time it shows, is left
alone.

### `ivy/xstyle-null-default`

A `default: null` in a StyleX style the same file passes to a component as
`xstyle`. The component merges `xstyle` after its own styles, and StyleX
reads a null as "remove", so the component's value for that property is
dropped rather than kept:

```ts
// The Button's own padding is lost on a wide screen.
trigger: { paddingInline: { default: null, [narrow]: 0 } },
// Fine: the value at rest is written out.
trigger: { paddingInline: { default: 12, [narrow]: 0 } },
```

Write the component's value, or the property's initial value when the
component sets none.

## TypeScript

```json
{
  "extends": "@dxnter/config/tsconfig"
}
```

Strict, with `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess`,
for code compiled by a bundler (`moduleResolution: "Bundler"`, no emit).

## Adopting

`skills/adopt-dxnter-config` in this package is an agent skill that moves a
repository onto these presets, from Biome, ESLint or Prettier, one rule at a
time.

## Versions

Before 1.0, any minor version may break.
