# Charts

`@dxnter/charts` is built on Recharts 3.11.3 for the cartesian charts and the
sankey, and draws the rest itself. Four new tokens serve it: a diverging pair,
a reserved "other" color, a sequential ramp and a micro text size. Every chart
reports the inspected mark in a readout line under the plot, not in a
floating tooltip.

## Library and package shape

- **Recharts 3.11.3, pinned exactly**, as a dependency of `packages/charts`
  only. The 3.x line supports React 19, and most charts in the apps already
  use Recharts. `react-is`, a peer of Recharts, is pinned beside it at 19.3.1 to match React.
- The package mirrors `@dxnter/ui`: source exports, `sideEffects: false`, the
  same TypeScript settings, Vitest with happy-dom, and the same scripts. That
  way `pnpm -r typecheck` and `pnpm -r test` cover it. `@dxnter/ui`,
  `@stylexjs/stylex`, `react` and `react-dom` are peers, as
  [0004](0004-charts-are-an-optional-package.md) set out.
- **Recharts draws** `SeriesChart`, `BarChart`, `DivergingBarChart` and
  `Sankey`. Its accessibility layer, tooltip and animation are off: Ivy owns
  the keyboard and the readout. It drives Recharts' tooltip index with
  `active` and `defaultIndex` to place the hover band, and renders the
  tooltip itself as nothing.
- **Ivy draws** `DonutChart`, `Sparkline`, `TrendChart`, `TrendComparison`,
  `DotMatrix`, `Treemap` and `CalendarHeatmap`, plus the list charts
  `SmallMultiples` and `RangeRows`. Their marks need things Recharts does not
  give:
  - real roles and one roving tab stop, such as the ARIA grid pattern for the
    dot matrix and calendar;
  - a squarified treemap whose tiles are focusable list items;
  - a calendar that shows its latest weeks when the full span does not fit;
  - trend overlays (a spread band, the period before, a threshold, spans and
    instants) on a pixel-space plot.
- Each chart sits in `ChartFrame`. It gives the chart a title, description,
  legend and readout line, a loading skeleton that holds the plot's height,
  an empty note and an error alert. It also adds a summary hidden for screen
  readers and a "View as table" fallback built on the ui `Table`.
- Numbers and dates pass through one formatter. It writes a true minus sign,
  never a negative zero, and a dash for a missing value. Scales are round, and
  there is one per chart, with no zoom or toggles.

## Tokens

The tokens are generated in `@dxnter/foundations` like the rest and tested there.

| Token                | Light                 | Dark                  | Rule                                                   |
| -------------------- | --------------------- | --------------------- | ------------------------------------------------------ |
| `data-rise`          | `#3689dd`             | `#5ea8f9`             | Blue, hue 252, at the series' L and C                  |
| `data-fall`          | `#a97f00`             | `#cd9c1f`             | Gold, hue 85, at the series' L and C                   |
| `data-other`         | `#828b97`             | `#616a74`             | Neutral hue, 0.02 chroma, 3.2:1 on every chart surface |
| `data-ramp-1` … `-5` | `#c5daf2` → `#00569d` | `#253f5c` → `#8cc2ff` | Hue 252, five steps away from the canvas               |
| `text-micro`         | 11px / 14px           |                       | Ticks and labels inside a plot                         |

- **The diverging pair is blue and gold.** Blue against a warm hue is the axis
  that survives protanopia and deuteranopia; green against red would read as
  good and bad.
  - Three candidates were compared on the workbench: blue and gold, indigo and
    ochre, and blue and amber. Blue and gold was chosen from that comparison,
    with the neutral at 3.2:1 for other.
  - All three keep rise and fall more than 50 ΔE (CIEDE2000) apart under
    simulated deuteranopia and protanopia.
  - They differ in how far the warm side keeps from the brand orange: about
    23 ΔE for gold, 21 for ochre and 15 for amber. Amber also sits near the
    warning color.
  - The tests require every candidate to meet 3:1 on the chart surfaces and
    40 ΔE apart under both deficiencies. They require the chosen fall to stay
    more than 20 ΔE from `accent-solid`.
- **Other is a quiet gray, not a seventh hue.** Parts past the sixth slot take
  `data-other`, and slots never cycle.
  - It is the neutral's hue at 0.02 chroma, solved to 3.2:1 against the
    canvas, raised and sunken surfaces.
  - Pure gray at 3:1 read as disabled, and the neutral at 4:1 competed with
    the sixth series.
  - A treemap given `minShare` draws the parts under that share as one
    tile in `data-other`, last, so slivers too thin to read become one part
    that can be read.
- **The ramp steps away from the surface.** Adjacent steps are more than 8 ΔE
  apart. The first step stays clear of `surface-selected`, which an empty cell
  takes.

## Readout over tooltip

The design notes' rule is "readouts for the hovered mark only". Ivy keeps it
literally: each chart has one readout line under the plot, between the plot
and the table fallback.

- A floating tooltip covers the neighbors a reader compares against. It
  clips at the edge of a card, and it leaves a phone user nowhere to put the
  finger. A line under the plot has none of those problems and holds its
  height, so nothing jumps.
- The readout reads the hovered, tapped or focused mark. While nothing is
  inspected it shows a resting reading: the latest point, a total, or how
  many rose and fell.
- The readout names the mark in full while the axis stays terse. Charts
  whose axis and readout would share a formatter take `describe` for the
  readout's name: an axis tick of "7 PM" reads out as "Mondays at 7 PM".
- It is `aria-live="polite"` only when the keyboard chose the reading. Pointer
  movement never floods a screen reader. Discrete marks also carry their
  reading in their own accessible name, so focus reads them out.

## Missing, stale and long-window readings

A monitoring page reads charts whose data is incomplete. Trends say so on the
plot and in the readout, and never draw a missing stretch as quiet.

- **`markGaps` hatches each stretch with no readings** and adds "No readings"
  to the key, with a hatched mark. A broken line alone reads as a dip on a
  small plot; the hatch reads as missing at a glance. It is opt-in so a chart
  whose gaps are expected, such as a shop's closed hours, stays plain.
- **`stale` draws the readings as no longer current.** Lines fade to 45%, the
  latest marker is hollow, and the resting readout says "Last reading" in
  place of "Latest". It rests on the last reading kept, past any missing
  since, because the readings stopped rather than read nothing.
  `latestLabel` overrides either word. A `Sparkline` takes
  `stale` too and dashes its line. The summary for screen readers says the
  readings are not current. Readout and marks keep working: an old reading
  is still worth inspecting.
- **`annotationsSince` shades the part of the window the marks cover**, for
  a 30-day window whose release record holds only the last day. Without it,
  marks bunched at the end read as a quiet month. The key shows the
  annotation item even when no instant falls inside.
- **`unit` and `formatAxis` round the axis in the unit people read.** Bytes
  are stored as bytes and written as GiB, so the scale rounds in steps of
  `1024 ** 3`, and fractions written as percents round in steps of `0.01`.
  The readout keeps `format`; the axis may use a shorter `formatAxis`.
- **`hideTitle` keeps the title as the figure's name** but hides the caption,
  for a chart inside a card whose heading already says it.
- A log scale with no positive readings falls back to a decade under the
  floor instead of failing.
- **A timeline of events is not a chart.** Deploys, runs and alerts in time
  order have no scale to read, so they are `EventTimeline` in `@dxnter/ui`:
  a list with a mark, title, detail and time per event. Instants that do sit
  on a scale stay `annotations` on a trend.

## Time zones

A chart of times, TrendChart, TrendComparison or SmallMultiples, writes its
default times in the zone its `timeZone` names. Without one it writes the
reader's zone, which a page rendered on a server or at build cannot use: the
request does not carry the zone, and a page built ahead of time has no
request at all. So such a page writes UTC, the browser's first render writes
UTC too so that React hydrates without a mismatch, and the render after it
rewrites every time in the reader's zone. That default stays, since an app
that renders only in the browser writes the reader's zone from the first
render. `ivy/chart-time-zone`, in `@dxnter/config`'s `recommended` preset,
flags a chart of times with no `timeZone`, so an app names the zone its times
belong in, `"UTC"`, a fixed zone, or one the server knows, and its times read
the same from the first paint
([0030](0030-nothing-moves-after-first-paint.md)).

## Touch and keyboard

- A tap reads a mark. A horizontal drag scrubs along bars, a series' points
  or a row of cells, with the pointer captured. A vertical drag is left to the
  browser and scrolls the page, because chart surfaces set
  `touch-action: pan-y`.
- The focus ring follows `:focus-visible`, so a tap never leaves one. Hover
  styles sit behind `@media (hover: hover)`.
- Continuous plots are one tab stop with arrow keys, Home, End and Escape.
  Discrete marks use a roving tab index.
- These behaviors were checked in Chromium with Playwright's touch emulation
  at 390px: taps, horizontal drags and vertical drags on each chart family.

## Consequences

- `data-rise` equals `data-1` in both themes. A chart that shows a series and
  a change together reads the change from the zero line, not from the color.
- Recharts is the only chart dependency, and it reaches no app that does not
  install `@dxnter/charts`.
- The formatter lives in `@dxnter/charts` for now. Tables and metric cards in
  `@dxnter/ui` that need it would move it into ui.
- Dense marks, such as calendar days at 10px on a phone, are below a 44px
  touch target. Scrubbing makes them reachable without precise taps.
