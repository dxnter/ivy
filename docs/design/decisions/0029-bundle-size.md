# Bundle size: a Vite helper, a lazy hold hint and budgets

An app that drew one Button shipped 109 KiB of CSS (22 KiB gzipped), the
same as an app that used every component, and 101 KiB of gzipped
JavaScript, a third of it a tooltip it never opened. This record sets how
Ivy keeps what an app ships close to what it uses, and how that is measured.

## Why every app shipped all of Ivy's CSS

StyleX's bundler plugin (`@stylexjs/unplugin` 0.19.2) keeps the rules of
every module it transforms and writes all of them at the end of the build.
Rolldown transforms every module a barrel re-exports before tree shaking
removes the unused ones, so importing `Button` from `@dxnter/ui` compiled all
of Ivy's modules, and the stylesheet held every component's rules.

Rolldown's lazy barrel (`build.rolldownOptions.experimental.lazyBarrel`)
loads a re-export of a side-effect-free barrel only when the app uses it.
With it on, an app compiles only the Ivy modules it imports, and its CSS
holds only their rules: 4.4 KiB gzipped for a Badge, 6.7 KiB for a Button,
7.9 KiB for a Dialog. No class the JavaScript names is missing from the CSS.

Lazy barrel alone left two gaps:

- `import * as ui from "@dxnter/ui"`, or `export * from "@dxnter/ui"` in the
  app, uses every export, so every module compiled and the app shipped all
  of Ivy's CSS again.
- A module the app reaches through another, rather than through the barrel,
  still compiles when tree shaking then drops its code. Button's imports
  load `tone`, `separator`, `visually-hidden` and `scroll-row`, and none of
  their code reaches the bundle, but their rules reached the stylesheet.

The option is also Rolldown's and experimental. Rolldown plans to make it
the default and remove the option; until then a Rolldown release could
change it.

## The helper keeps only the rules of code the bundle keeps

`ivy()` wraps the `generateBundle` and `writeBundle` hooks of StyleX's
plugin, which build and write the stylesheet. Before the plugin runs, the
wrapper narrows the rules it will read to:

- the rules of each module this build loaded that some output chunk holds
  code of (`renderedLength` above zero);
- the rules of every `.stylex.*` module this build loaded. The variables,
  constants and markers defined there are read by other modules' rules,
  while the bundle often keeps no code of the file itself;
- of a module the bundle keeps no code of, the keyframes, position-try and
  view-transition rules whose name the output's code or the kept rules
  still contain. Those three are named by a plain string a module can
  export, and a bundler that inlines constants (Rolldown's
  `optimization.inlineConst: true`) drops such a module while its names
  stay where they were used. StyleX's compiler rejects such a name in
  another module's `stylex.create`, so only code that passes the name at
  run time depends on this.

The filter applies to the app's own modules as well as Ivy's. A module
whose code the bundle dropped names no class any shipped code uses, so its
rules are dead whichever package it is in; one rule for every module is
simpler to reason about than a list of packages.

The rules keep the order StyleX gave them, and StyleX builds the layers
from them as it always does. The result is the stylesheet StyleX writes
when only those modules compile: an app that imports a Button through a
namespace or an `export *` ships the same bytes as one that imports it by
name. StyleX names its layers `priority1`, `priority2` and so on by the
groups present, so when every rule of a group goes, the later layers take
lower numbers; their order is unchanged, and nothing outside the
stylesheet names them.

The wrapper reaches into the plugin through two members of
`@stylexjs/unplugin` 0.19's plugin object, `__stylexGetSharedStore` and
`__stylexResetState`. For the call it puts only the kept rules in the
shared store and empties the plugin's own copy, then puts every rule back.
If a release of the plugin drops either member or makes the hooks objects,
the wrapper leaves the plugin as it is, and the benchmark's check below
fails. A change upstream that tells the plugin which modules survived would
let Ivy remove the wrapper.

Lazy barrel stays on with the filter. The CSS no longer depends on it, but
keeps the build small: a Button app's build compiles 252 modules where a
namespace import compiles 855, and Vite reported 0.3 against 1.3 seconds
for them on one machine.

## Rules from another build in the same process

StyleX's plugin keeps every module's rules in a store on `globalThis`,
shared by every build in the process, and its `buildStart` clears only the
plugin's own copy. A second build in one process, such as React Router's
server build after its client build, therefore wrote the rules of modules
only the first build compiled. In this site's build, the server build's
store held the rules of a module only the client build loaded,
`routes/page.tsx?__react-router-build-client-route`. The filter keeps only
modules the writing build loaded, from `this.getModuleIds()`, so each
build's stylesheet holds its own modules' rules, in either order.

## The settings ship as `@dxnter/ui/vite`

[0020](0020-publishing.md) kept the bundler settings in each README and
deferred a helper until a change to them had to reach every app. Lazy barrel
is that change. `@dxnter/ui/vite` exports `ivy()`, which returns two Vite
plugins: StyleX's, with Ivy's options (`useCSSLayers`, no runtime injection,
CommonJS module resolution) and the filter above on its output hooks, and
one whose `config` hook sets the rest:

- `optimizeDeps.include` for Base UI, and for Recharts when the app can
  resolve `@dxnter/charts`;
- `build.rolldownOptions.experimental.lazyBarrel`;
- `test.server.deps.inline` for Ivy's packages, which Vitest reads from the
  same config, so a test that renders a component compiles its styles.

Options passed to `ivy()` go to StyleX's plugin after Ivy's own, which is
how an app on React Router sets `cssInjectionTarget`. The helper is a subpath
of its own and the main barrel does not reach it, so components never import
Node or Vite. `@stylexjs/unplugin` and `vite` are optional peer
dependencies, since an app on another bundler does not need them. The docs
site and the workbench use the helper themselves.

## Button loads its hold hint on demand

Button imported Tooltip for one feature: the hint a `hold` button shows
after a tap. That put Base UI's tooltip and four Floating UI packages into
every app that drew a Button, and into the dozens of Ivy modules that
import `button.tsx`.

The hint now lives in `hold-hint.tsx`, which Button loads with `import()`.
Button renders the same element in either case, with the hint beside it
rather than around it, so the server's HTML and the first render in the
browser match and the button never remounts. The hint is placed against the
button through the positioner's `anchor` and looks and behaves as before:
above the button, opened only by a tap, described to assistive technology
by the same hidden text. Loading starts when the browser is idle after a
hold button mounts, and at once on the button's first press, focus or key,
so the hint is there before a tap ends. On a slow network a hint can open
up to one round trip late; the button acts the same either way.

The button's markup loses two attributes Base UI's tooltip trigger added,
its generated `id` and `data-base-ui-tooltip-trigger`, which nothing else
referenced.

An override of `dxnter/restricted-runtime-imports` in the root Oxlint config
keeps the primitives most modules build on (Button, Badge, Icon, Link,
Toolbar and the like) from importing an overlay module at runtime again.
Type imports stay allowed.

## A benchmark with budgets

`apps/bench` builds both packages, packs them as npm would publish them,
and builds a small app per scenario against the packed files with the
helper: React alone, Ivy's setup alone, a Button, a held Button, a Button
through a namespace import, a Button through an app module that writes
`export * from "@dxnter/ui"`, a Badge, a Dialog, a Select, a Table, a
Tooltip, a SortableList, a Board, a Sparkline, a BarChart and every export
of `@dxnter/ui`. `pnpm bench` prints
each app's JavaScript (what loads before render and what loads later) and
CSS, minified and gzipped. `--from <dir>` measures other tarballs, such as a
published release, and `--exports` measures each export alone.

`apps/bench/budgets.ts` holds a budget per scenario a little above its last
measurement, and CI runs `pnpm bench --check` after the build. The check
also fails when an app's JavaScript names a StyleX class, or its JavaScript
or CSS a StyleX keyframes, that its CSS does not define, which is how a
filter that dropped too much would show. It fails as well when the
namespace or `export *` Button ships CSS that differs by a byte from the
plain Button's, which is how a filter that stopped working would show:
without it both ship all of Ivy's CSS.

Whether a scenario ships a rule of a component it does not render is not
checked rule by rule. StyleX's classes are atomic and shared: the class for
`display: flex` belongs to dozens of components, so no class name marks a
component reliably. The byte comparison of the two Button scenarios against
the plain one stands in for it.

Measured against 0.20.0 as its README configured it, in KiB gzipped:

| Scenario   | JS before | JS after | CSS before | CSS after |
| ---------- | --------- | -------- | ---------- | --------- |
| Button     | 101.1     | 76.0     | 21.8       | 6.7       |
| Badge      | 68.5      | 68.3     | 21.8       | 4.4       |
| Dialog     | 124.6     | 109.8    | 21.8       | 7.9       |
| Sparkline  | 70.0      | 69.8     | 23.0       | 3.7       |
| Everything | 366.9     | 368.1    | 21.8       | 21.8      |

React alone is 65.8 KiB of that JavaScript.

The filter, measured later with lazy barrel on in both columns, changed no
JavaScript. CSS in KiB gzipped:

| Scenario         | CSS lazy barrel only | CSS with the filter |
| ---------------- | -------------------- | ------------------- |
| Button           | 7.3                  | 6.8                 |
| Button namespace | 22.5                 | 6.8                 |
| Button export \* | 22.5                 | 6.8                 |
| Dialog           | 8.5                  | 8.0                 |
| Select           | 6.4                  | 6.2                 |
| SortableList     | 9.3                  | 7.7                 |
| Board            | 9.5                  | 8.1                 |
| BarChart         | 8.5                  | 7.3                 |
| Everything       | 22.5                 | 22.5                |

The docs site, which renders nearly every component, writes the same root
stylesheet byte for byte with and without the filter.

## Consequences

- An app moves to the helper by replacing the StyleX plugin and
  `optimizeDeps` in its Vite config with `ivy()`. Later changes to the
  settings arrive with Ivy's version.
- The helper needs Vite 8, whose bundler is Rolldown. A Next app still needs
  the settings in the notes' Distribution section.
- A change that grows a scenario fails CI until its budget is raised in the
  same commit, with the reason in the commit message. A change that shrinks
  one lowers its budget so the saving holds.
- A primitive that needs an overlay for part of its behavior loads it on
  demand, as Button's hint does.
- The filter depends on internals of `@stylexjs/unplugin` 0.19. An upgrade
  of it lands only with `pnpm bench --check` passing, whose byte comparison
  fails if the filter stops applying.
