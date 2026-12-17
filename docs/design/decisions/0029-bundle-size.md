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

Two things undo it:

- `import * as ui from "@dxnter/ui"`, or `export * from "@dxnter/ui"` in the
  app, uses every export, so every module compiles. The documentation tells
  apps to import components by name.
- The option is Rolldown's and experimental. Rolldown plans to make it the
  default and remove the option; until then a Rolldown release could change
  it, and the benchmark below is what would show that.

## The settings ship as `@dxnter/ui/vite`

[0020](0020-publishing.md) kept the bundler settings in each README and
deferred a helper until a change to them had to reach every app. Lazy barrel
is that change. `@dxnter/ui/vite` exports `ivy()`, which returns two Vite
plugins: StyleX's, with Ivy's options (`useCSSLayers`, no runtime injection,
CommonJS module resolution), and one whose `config` hook sets the rest:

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
helper: React alone, Ivy's setup alone, a Button, a held Button, a Badge,
a Dialog, a Select, a Table, a Tooltip, a SortableList, a Board, a
Sparkline, a BarChart and every export of `@dxnter/ui`. `pnpm bench` prints
each app's JavaScript (what loads before render and what loads later) and
CSS, minified and gzipped. `--from <dir>` measures other tarballs, such as a
published release, and `--exports` measures each export alone.

`apps/bench/budgets.ts` holds a budget per scenario a little above its last
measurement, and CI runs `pnpm bench --check` after the build. The check
also fails when an app's JavaScript names a StyleX class its CSS does not
define, which is how a lazy-barrel regression would show.

Measured against 0.20.0 as its README configured it, in KiB gzipped:

| Scenario   | JS before | JS after | CSS before | CSS after |
| ---------- | --------- | -------- | ---------- | --------- |
| Button     | 101.1     | 76.0     | 21.8       | 6.7       |
| Badge      | 68.5      | 68.3     | 21.8       | 4.4       |
| Dialog     | 124.6     | 109.8    | 21.8       | 7.9       |
| Sparkline  | 70.0      | 69.8     | 23.0       | 3.7       |
| Everything | 366.9     | 368.1    | 21.8       | 21.8      |

React alone is 65.8 KiB of that JavaScript.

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
