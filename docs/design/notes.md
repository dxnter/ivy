# Design notes

The current interpretation of where Ivy is headed: what it starts from, what
should change, and what is still open. Written 2026-12-10 at the start of the
project. Settled choices move to [`decisions/`](decisions/); this file keeps the
direction and the open questions, and is rewritten as they close.

## What Ivy is for

Several apps share one look today by copying one UI kit into their own
source. The copies are nearly identical, drift by hand-applied patches, and
miss upstream fixes. A fix made once never reaches the others. Ivy replaces the
copies with published packages, so one release reaches every app.

It is also a reset. The existing kit is the starting material, not the target.
Several apps built on it look unfinished: components that are too large,
uneven spacing, states nobody designed. Ivy is designed deliberately from
foundations up, and apps are rebuilt on it afterwards. Large rewrites of the
apps are expected.

One app is not on the kit today (it uses Tailwind and Radix); it moves to Ivy
too, for one identity across every app.

## Starting point: the existing kit

About 9,000 lines of StyleX on Base UI, exported as `components`, `forms`,
`overlays`, `navigation`, `display`, `feedback`, `shell`, `theme`, `format`,
`charts` and `trend-chart`, plus `tokens.stylex.ts` and `recipes.stylex.ts`.

Worth keeping:

- **Semantic tokens are the only source of visual values.** Screens consume
  token names and never choose their own colors, sizes or spacing. Ivy keeps
  this as its first rule and enforces it with the Biome preset.
- **Base UI primitives** for behavior and accessibility, styled by the kit.
- **Hover behind a real pointer.** Hover styles sit behind
  `(hover: hover) and (pointer: fine)` so touch never leaves a stuck hover.
- **Reduced motion** collapses every duration to zero.
- **A tested chart palette**: series colors in a fixed order, never cycled,
  checked for separation under protanopia and deuteranopia.
- **Interface conventions**: written rules for case, "and" over "&",
  ellipses, time, numbers and units, tabular numerals, alerts, and chart marks,
  keys and readouts. Ivy adopts the generic parts as its own copy and
  formatting rules; app-specific vocabulary stays in the apps.

What should change:

- **Dark only.** Every color is a single hex value for a dark canvas. Ivy needs
  light and dark from the start.
- **Flat color list.** `surface`, `raised`, `hover`, `inset`, `border`,
  `subtleBorder` and friends are hand-picked values with no underlying scale.
  Ivy derives them from scales (see Color).
- **App-specific tokens in the shared kit.** One app's media-service brand
  colors and genre washes live in the kit's token file. They belong in that
  app.
- **Controls are large.** Every control is 44px tall, including the "small"
  size; buttons and badges read oversized on desktop. 44px stays as the touch
  target on coarse pointers; desktop controls get smaller, real sizes.
- **Body type is 16px Space Grotesk** with IBM Plex Mono. Characterful, but it
  reads as a technical dashboard more than the restraint Ivy aims for.
- **Warning sits near the accent.** The warning amber (`#edbd72`) and the orange
  accent are close in hue, so a warning can read as emphasis.
- **The second chart series is nearly the brand orange** (`#ee620e`), so that
  series reads as the accent rather than as data.
- **One radius** (6px) plus `card` (12px) and `pill`. Needs a deliberate scale.

## Principles

What "polished" means here, in priority order:

1. **Restraint.** Clean, intentional interfaces with a readable hierarchy,
   balanced spacing and cohesive styling. Every element earns its place.
2. **Stillness.** No layout shift, flicker or jumpy transitions. Loading states
   are skeletons that match the content they become, so nothing moves when
   data arrives.
3. **Alignment to the pixel.** Edges line up, padding is even, and repeated
   elements share exact measurements. One-pixel errors count.
4. **Right-sized density.** No wasted space and nothing cramped. Buttons and
   badges sized to their content, not inflated. Content fills wide screens
   sensibly instead of floating in a narrow column.
5. **Purposeful motion.** Smooth and short, explaining a change (completion,
   entry, exit). Avoid hover scaling, gradients that snap, and abrupt jumps in
   trees and lists. The model is a satisfying completion animation, not
   decoration.
6. **Simple charts.** One scale per chart, no zoom, slider, full-scale or
   raw-data toggles. Charts stay narrow enough to sit four across. Hover layers
   are correct: the readout belongs to what is under the pointer.
7. **System theme.** Light or dark follows the operating system. An app may
   offer a toggle; simple sites do not. A media app whose artwork carries the
   page is dark only.
8. **Real marks.** Brand logos are the real ones, correctly colored. No
   sparkle or star symbols for AI content.
9. **Phone quality equals desktop quality.** Every component is designed at
   phone width, not adapted to it afterwards.

Quality references: Apple and Apple TV, Netflix, Vercel, Laravel's first-party
products (Cloud, Horizon, Pest's output), Todoist's interactions, Notion's
lightness, Craft. [Mentha](https://www.mintlify.design/), Mintlify's design
system, is the closest structural reference: Base UI underneath, a published
package, a documentation site per component.

## Brand

- **Orange is the brand color**, the accent across every app and the
  author's personal site. The hue sits around OKLCH 44–48: the site's primary
  scale runs at hue 43.8 with `primary-500` at `oklch(0.705 0.187 47.6)`, and the
  existing kit's accent is `oklch(0.67 0.18 47)`. Ivy builds a full scale on that hue.
- **Green is not a brand color.** It stays semantic (success).
- **The mark** is decided in [0022](decisions/0022-the-mark.md): two leaf
  tiles climbing a diagonal, in the brand orange, with a lowercase wordmark
  whose dot is the same tile. The files are in [`brand/`](../../brand).

## Foundations to settle

Each of these is decided by rendering options side by side in the site.

### Color

Decided in [0006](decisions/0006-color-scales.md): cool neutral, the current orange
with dark ink on its solid, yellow and crimson for warning and danger, and a
data palette that leaves the orange out. They ship as `--ivy-*` custom properties
([0007](decisions/0007-tokens-are-css-custom-properties.md)).

- **Scales first.** 12-step scales for the neutral, the brand orange and each
  status hue, in OKLCH, for light and dark. The neutral leans low-chroma and
  cool; a smoothly stepped tonal ladder has worked well before, with the darkest
  step fixed as the dark background.
- **Semantic layers on top**, drawn from the scales:
  - surfaces: a ladder from canvas through raised levels, plus a sunken well;
  - text: three inks (primary, secondary, muted) plus text on accent;
  - strokes: default, subtle, strong, and focus;
  - accent: solid, hover, subtle surface, text;
  - status: success, warning, danger, info, each as text, surface and stroke.
- **Contrast is tested**: 4.5:1 for text, 3:1 for icons, strokes that carry
  meaning, and focus rings, in both themes.
- **Warning moves away from the accent**, toward yellow, far enough that the two
  never read as the same.
- **The data palette lives in `@dxnter/ui`**, not in the chart package, so a
  legend swatch, a badge and a series share one color. The brand orange is
  either the first series by intent or excluded from the palette; it is never an
  accidental neighbor.
- **Open:** whether apps differ by accent at all, or share the orange and differ
  only by mark. `createTheme` keeps per-app themes possible either way.

### Type

Decided in [0008](decisions/0008-type-and-shape.md): Inter with Geist Mono, on the
balanced ramp.

- **One family for the interface, one mono.** Candidates to compare: Inter,
  Geist, and the system font (SF Pro on Apple platforms), against the current
  Space Grotesk. Mono candidates: Geist Mono, IBM Plex Mono, SF Mono.
- **App text at 14/20**, with 15 or 16 for reading surfaces such as long
  documents and dialogs. Weights 400 and 500, with 600 only for headings.
- **Tabular numerals** wherever numbers are compared in columns.
- **Open:** whether long-form reading pages (statements, reports) get a serif.
  One app uses one today; Ivy either adds a reading face as a token or that
  app gives it up.

### Space, size and shape

Decided in [0008](decisions/0008-type-and-shape.md): regular density and soft
radii, on a 4px spacing scale.

- A 4px base spacing scale.
- Control sizes: small, medium and large for fine pointers; every control
  reaches 44px on coarse pointers.
- A radius scale (control, card, dialog, pill), with radii nested
  consistently: inner radius equals outer radius minus padding.
- Elevation as a few named levels (raised, popover, modal), with dark-theme
  shadows replaced by lighter surfaces and strokes. Decided in
  [0010](decisions/0010-elevation.md): raised, overlay and modal, from the Soft
  candidate, with a scrim for dialogs.

### Focus and states

Decided in [0009](decisions/0009-focus-ring.md): a 2px outline, 2px clear of the
control, in place of the halo proposed below.

- One focus ring everywhere, visible only for keyboard focus. Direction: a 1px
  inner stroke in the focus color inside a 2px halo.
- Every component specifies hover, focus, active, disabled, loading, empty and
  error, or says why one does not apply.

### Motion

- A short list of durations and easings (instant, fast, enter, exit) with
  reduced motion collapsing them.
- Animate opacity and transform only, never layout.

## Components

Primitives come first, in the order the audit ranks them. The expected set: icon
and icon tile, button and icon button (each also drawn as a link), link, input,
search field, number field, textarea, select, combobox and autocomplete,
checkbox, radio, switch, segmented control, chips, slider, field, fieldset and
form layout, dialog, sheet, popover, menu, tooltip, tabs, accordion, toast,
badge, avatar, progress, spinner, skeleton, separator, kbd, copy button, command
palette. Decision 0012 sets when a value takes a segmented control and when a
view takes segmented tabs.

Patterns after: app shell (header, navigation, phone tab bar), page header,
section, card, rail, data table (sorting, sticky header, empty and loading
rows), data list, empty state, error state, metric card, filter bar, file input.

Dates: calendar and range calendar, month calendar, month picker, and date and
date range pickers. Dates are ISO strings and need no date library
([0015](decisions/0015-dates-are-iso-strings.md)); on phones the pickers open
in a bottom sheet, cells reach 44px and a sideways swipe pages the month.

Each component ships with its documentation page in the site: anatomy, states,
usage rules and the copy conventions that apply.

Chips, display and collections built so far (see
[0013](decisions/0013-chips-empty-states-and-touch.md)): chips in four kinds on
one pill (Chip in a ChipGroup, LinkChip, RemovableChip and MenuChip, with
ChipList for links and removable values), and rows of them that scroll with
edge fades, mouse drag and the chosen chip kept in view; Rail, with controls
named after it; Progress, with a stop square or an icon inside a ring;
Skeleton, with an aspect ratio for artwork; Avatar, with a 2:3 portrait shape;
EmptyState, which also serves as the error state; and DescriptionList.

Account patterns ([0018](decisions/0018-codes-lists-and-confirmation.md)):
CodeField for a code read off another screen, List and ListRow for devices,
keys and people, InlineEdit for renaming in place, useConfirm for one alert
dialog per page, and CopyField for a link to copy or share.

Files, progress, finding and page structure
([0024](decisions/0024-files-progress-finding-and-page-structure.md)):
FileInput, FileTrigger, DropZone and FileList with an upload queue;
StageStepper and NextAction; Pagination; CommandPalette and FilterBar, whose
state round-trips through the URL; Link, Separator, Section, Card and Image;
SplitView for a list beside its detail, stacking on narrow containers; and
Masked values behind a PrivacyProvider, replaced rather than blurred. Where an
app may want to draw its own, a hook comes without the look.

### Overlays

Decided in [0014](decisions/0014-toast-durations-and-layering.md): toasts leave
after 5 seconds, or 10 with an action, and sit above dialogs and sheets. They
step beside an open overlay's footer, or above it when there is no room.

- **Phones.** Under 640px a right sheet comes up from the bottom with a grab
  handle and follows the finger. A flick or a drag past half its height closes
  it, and anything less springs back. A list inside scrolls before the sheet
  moves. Sheets, dialogs and toasts keep clear of the notch, the home indicator
  and the on-screen keyboard. A dialog comes up from the bottom as a sheet;
  an alert dialog stays centered.
- **Media.** A dialog or sheet can lead with a picture or video (`media`, 16:9
  by default) that fades into the surface. The close button floats over it in
  the dark theme, so it reads on any picture.
- **Containers.** A dialog or sheet given a `container` opens inside that
  element. This is how a player's settings stay visible in fullscreen. Menus,
  selects, popovers and tooltips opened inside follow it through
  `PortalContainer`, and toasts follow whatever element is fullscreen.
- **Touch.** An overlay closed by a tap returns focus to its trigger without a
  focus ring or a leftover hover state. This was checked in Chromium and
  WebKit with touch emulation.

## Touch and phones

Apps built on Ivy run on phones, some of them installed to the home screen,
so Ivy carries what makes a web app feel native under a finger rather than
leaving each app to rediscover it. [touch.md](touch.md) lists each behavior
with the problem it fixes and how to check it; decided in
[0017](decisions/0017-touch-and-phones.md).

- Hover only behind a fine pointer, presses shown with `:active`, and
  document defaults in `base.css`: no tap flash, no double-tap delay,
  interface text that does not select, nothing dragged out as a ghost.
- A long press opens a card's actions (`ContextMenu`, `useLongPress`), and the
  lift that ends it neither opens the card nor chooses an item.
- The phone tab bar is a floating glass capsule with a lens that follows a
  held finger, and one item may sit apart as a round button.
- Pages push and pop with a slide (`startNavigation`, `StackPage`), and a
  pushed page is the document, so the system's own gestures keep working.
- Installed, the app does not zoom, its insets are respected and its
  `theme-color` follows the theme.

## Charts

Decided in [0016](decisions/0016-charts.md). `@dxnter/charts` is a separate,
optional package ([0004](decisions/0004-charts-are-an-optional-package.md)):
apps without charts never install it. It declares `@dxnter/ui` and React as
peers and takes every color, font and size from the ui tokens. The workbench's
Charts page shows every chart in light and dark, in every state, and four
across at a quarter of a desktop.

- **Library: Recharts 3.11.3**, pinned, for the cartesian charts (series, bars,
  diverging bars) and the sankey. Recharts' own keyboard layer, tooltip and
  animation are off; Ivy drives the readout. The donut, sparkline, trend
  charts, dot matrix, treemap and calendar heatmap are drawn here in SVG or
  HTML, because their marks need roles, focus and layout Recharts does not
  give. A second chart library is not needed.
- **Building blocks**: `ChartFrame` (title, description, legend, readout line,
  loading, empty and error states, a hidden summary and a "View as table"
  fallback), `Legend`, `Readout`, axis and grid props from tokens, and one
  formatter for numbers and dates (true minus signs, no negative zero, a dash
  for a missing value).
- **Charts**: `SeriesChart` (line or area, stacked or not), `BarChart`
  (vertical or horizontal, grouped or stacked), `DivergingBarChart`,
  `DonutChart`, `Sparkline`, `SmallMultiples`, `RangeRows`, `TrendChart`,
  `TrendComparison`, `DotMatrix`, `Treemap`, `CalendarHeatmap` and `Sankey`.
  The metric card stays in `@dxnter/ui` and takes a sparkline as its chart.
- **Chart tokens** in `@dxnter/foundations`, beside the six-slot data palette:
  - `data-rise` and `data-fall`, a blue and gold diverging pair at the series'
    lightness and chroma. It stays apart under deuteranopia and protanopia, and
    its gold keeps off the brand orange.
  - `data-other`, the neutral's hue at 0.02 chroma, solved to 3.2:1 against
    every chart surface. Parts past the sixth take it; slots never cycle.
  - `data-ramp-1` to `data-ramp-5`, a sequential ramp in the first series' hue
    for heatmaps. An empty cell takes the selected surface, not a step.
  - `text-micro` at 11/14, between 10px and the caption, for ticks and
    labels inside a plot.
- **Readout, not tooltip.** The reading for the hovered, tapped or focused mark
  sits in one line under the plot. Nothing floats over the data or covers a
  neighbor, and the line holds its height so the page never jumps. It announces
  politely only what the keyboard chose; discrete marks are also named
  by their own labels.
- **Touch**: a tap reads a mark, and a horizontal drag scrubs the readout
  along bars, series and cells. A vertical drag scrolls the page, because chart
  surfaces set `touch-action: pan-y`. The focus ring shows only for
  `:focus-visible`, so a tap never leaves one, and hover styles sit behind
  `@media (hover: hover)`.
- **Rules**: one scale, no zoom or toggles; readable at a quarter of a desktop
  width; arrow keys move through marks from one tab stop (the ARIA grid
  pattern for the dot matrix and calendar); Recharts' animation off, and the
  few short fades stop under reduced motion; colors from tokens only; widths follow the container through a
  ResizeObserver.
- **Open:** whether the formatter moves into `@dxnter/ui` for tables and
  metric cards; whether `data-rise` should differ from the first series, which
  it equals today; how the calendar should show a full year on a phone,
  where it shows the latest weeks.

## Reference screens

Ivy is designed against real screen archetypes, rebuilt with fixtures, not in
the abstract. Each must look finished in light and dark, at phone and desktop
widths, before any app is rebuilt:

- **Overview**: a dashboard of tiles, small charts and history.
- **Ledger**: long tables, statement-style summaries, a sankey and a calendar
  heatmap.
- **Record**: a single item with a photo gallery, stages and actions.
- **List and form**: a list of records with a create and edit form.
- **Media library**: rails of posters, a wide feature card, rows grouped by
  date, a title page with a hero and cast, and a floating tab bar on phones;
  dark only (the largest and most used screens of any app). A first
  prototype of its home screen on Ivy showed the structure carries over
  unchanged. The real comparison waits for Rail, the phone tab bar, Progress,
  Avatar and toggle chips, and is made side by side with the live app on
  realistic data, every control mapped.

## Distribution

Settled in [0020](decisions/0020-publishing.md): the packages build to `dist/`
with their StyleX left for the app's compiler, and each package's README
carries the settings a Vite app needs. Installing the earlier kit into a Next
app taught three more that still apply there:

1. **A Next app needs two settings**: `transpilePackages` for the package, and
   the package's `*.stylex.js` files in the StyleX PostCSS `include` list.
   Without the second, media queries that use breakpoint constants compile to
   broken placeholders.
2. **Token hashes depend on the package name and file path.** Built under one
   name and installed under another, the app and the package produce two sets
   of variables and themes stop reaching the app's own styles.
3. **Client directives.** The built files keep `"use client"` so server
   components can render Ivy's components.

While a feature is in progress, an app links the local checkout
(`link:../ivy/packages/ui`).

## Native apps

A TV app is native (Kotlin and Compose), so it cannot use the React
components. It shares the foundations instead. Settled in
[0021](decisions/0021-kotlin-tokens.md): `@dxnter/ui` ships
`kotlin/IvyTokens.kt`, both themes' colors as sRGB, type sizes and leading in
sp, radii and spacing in dp, generated beside `tokens.css`. Its components stay
native, designed for focus and a screen read from across the room, and it sets
its text in Inter from its own font resources.

## Planned layout

```
packages/ui           @dxnter/ui           tokens, themes, components, patterns, formatting
packages/charts       @dxnter/charts       charts on the same tokens
packages/config       @dxnter/config       Biome presets and TypeScript bases
packages/foundations  @dxnter/foundations  candidates and color engine; private, generates tokens
apps/site             documentation and workbench, built with Ivy itself
docs/design           these notes and the decision records
docs/audit            findings from the existing apps
brand                 the mark, wordmark, logo and icon
```

Toolchain: pnpm, Turbo, Biome, Vitest, Playwright, TypeScript and Vite, kept
at the versions the consuming apps use.

## Open questions

1. Interface typeface and mono (compare in the site).
2. Whether apps differ by accent or share the orange.
3. Whether reading pages get a serif.
4. Whether an app built as a single HTML file keeps that build once on Ivy (it
   should work: StyleX emits CSS that the build inlines).
