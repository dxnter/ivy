# Audit findings

A screenshot audit of the five apps that will move to Ivy, called apps A to E
here rather than by name. Every main screen was captured at 1440 and 390 pixels
wide and reviewed against the principles in
[`../design/notes.md`](../design/notes.md). This page ranks the problems and
inventories the components and patterns the apps use, so phase 2 knows what to
build first.

Everything here is in design terms. Raw captures stay in the gitignored
`.audit/` folder and never enter this repository. No on-screen data is quoted.

## 1. Summary: the ten problems that matter most

1. **Orange means everything**: brand accent, primary action, selected
   navigation, "in progress" status, warning-like emphasis, links, amounts and
   disabled buttons all use the same hue, so none of them reads as itself. Seen
   in apps E, C, D and A.
2. **Controls are oversized and the size scale is flat**: every button, input,
   select and row action is 44px tall on desktop, small and medium buttons are
   identical, and checkboxes, radios and switches are large. Seen in apps A, C,
   D and E.
3. **Badge soup**: rows and headers stack two to four pills of different styles
   (tinted, outlined, solid, dot-plus-label, plain count) with no rule for which
   style means what. Seen in apps E, C, D and A.
4. **Status colors carry values that are not status**: metric values, amounts,
   usage bars and sparklines are painted success green, warning amber or danger
   pink to look lively. A green number stops meaning "good". Seen in apps A, E,
   C and D.
5. **Phone layouts are adapted, not designed**: the floating tab bar overflows
   and covers content, a desktop sidebar survives as an icon rail, metric labels
   wrap or truncate, filter bars stack into a full screen, and tables clip
   sideways. Seen in apps E, D, B, A and C.
6. **Charts break the chart rules**: axis text scales with container width,
   charts stretch full width instead of sitting four across, series colors are
   assigned without meaning, fixed scales flatten the data, and empty charts
   still draw axes. Seen in apps A and B.
7. **Empty, loading and missing states were not designed**: "unavailable" is
   printed at headline size in every tile, a loading chart collapses to a
   spinner line, and missing images show raw alt text over badges. Seen in apps
   A and C.
8. **Tables and lists lose alignment**: cells sit on different baselines,
   amounts are not right-aligned, key/value pairs drift to opposite edges of
   wide panels, and row heights vary for no reason. Seen in apps D, A and C.
9. **Wide screens are filled by stretching, not by layout**: form fields and
   primary buttons run the full width of a 1440 container, two-column cards of
   unequal height leave dead areas, and a single card in a three-column grid
   leaves a void. Seen in apps A, D and C.
10. **Dark only**: four of the five apps ignore the system theme and render dark
    regardless. App B is the only app with a light theme. Seen in apps A, C, D
    and E.

## 2. Findings by area

### Color and theme

- **The StyleX kit is dark only.** With the browser set to light, apps A, C, D
  and E render the same pixels as in dark. App B follows the system theme and
  its light theme is clean; it is the model for the others.
- **The accent is overloaded.** In app E, orange is used at once for the primary
  call to action, the selected sidebar item, status pills, highlighted names in
  lists, per-row amounts and, after darkening, the disabled primary button. In
  apps D and C the selected top tab, the stage stepper's current step, the
  next-action banner, the primary button and an advisory pill are all orange. In
  app A, "running" status and progress fills use the accent. Good looks like:
  orange on one primary action per view and on selection; status gets its own
  hues; links are ink-colored with an underline on hover.
- **Warning and accent collide.** Warning amber pills in apps A and E sit next
  to accent orange and read as the same signal. The tonal "accent" and "warning"
  button variants in the Storybook matrix are both brown and are hard to tell
  apart.
- **Solid status fills are pastel and heavy.** The success, danger and warning
  solid buttons in app A are mint, pink and amber blocks that dominate any view
  they appear in. A status bar chart uses heavy mint bars with pink caps.
- **Status hues decorate values.** Metric tile values in apps E and A are
  colored by status. App C colors one amount orange and another green on the
  same row. Usage bars in app A are green whether or not usage is healthy.
  Sparklines across app A tiles are purple, green, olive and orange with no
  meaning behind the choice.
- **Unstyled browser colors leak in.** A warning panel in app D lists default
  blue and purple underlined links on an amber surface.
- **Low contrast where it matters.** Disabled button text in app A is barely
  visible. Input borders in apps A, D and C are close to the surface color, so
  empty fields are hard to find.
- **App B runs a separate blue identity** (blue brand mark, blue selection, blue
  bars). Moving it to Ivy changes its accent; the notes already decide that.

### Typography

- **Three type voices in app B**: a serif for headline numbers, a sans for the
  interface, and tabular figures in tables. The serif headline numbers look
  deliberate on its home screen but sit oddly beside sans labels in dense metric
  strips.
- **The StyleX apps use 16px Space Grotesk body text**, which makes dense
  screens feel loud. Labels inside metric tiles, table headers and helper text
  all sit near the same size, so hierarchy comes from color rather than size and
  weight.
- **Weak value hierarchy in stat boxes.** On app A's overview, some stat boxes
  set the value no larger than its label.
- **Mono used as decoration.** "Unavailable" and similar words appear in large
  mono type in app A tiles. A log in app D sets its actor column in mono.
- **Inconsistent case.** Button labels in the Storybook matrix are lowercase
  while the apps use sentence case. A chart's loading copy capitalizes words
  mid-sentence.
- **Long text is not handled.** A raw URL wraps across several lines in a notes
  card in app D. Long names wrap in app C's list rows and push badges onto new
  lines.

### Spacing and alignment

- **Baselines disagree in tables.** In a table in app D the name cell sits lower
  than the numeric cells on the same row, rows are very tall, and amount columns
  are left-aligned. App B gets this right: tabular figures, right-aligned
  amounts, consistent row height.
- **Key/value lists drift.** App A's data list pushes keys and values to
  opposite edges of a wide container, so the eye has to travel the full width.
  App C's key/value list switches between stacked and inline layouts depending
  on value length.
- **Metric tiles lose their baseline.** When a tile label wraps, its value drops
  below its neighbors' (apps E and D on phone, app A's overview on phone).
- **Uneven card heights.** App A's overview pairs cards of different heights in
  two columns, leaving large empty areas under the shorter card.
- **Loose vertical rhythm in app D's board.** Its three columns use large gaps
  between text-only entries with no separation, so they read as a sparse list
  rather than three groups.
- **The search placeholder wraps** onto two lines in app E's top bar.

### Sizing and density

- **Controls are 44px everywhere.** Row actions in app E, page and stage actions
  in app C, app D's form fields and buttons, and every Storybook control are
  44px on desktop. On a 1440 screen this doubles the visual weight of every
  action. Good looks like 28 to 32px controls on fine pointers, with the 44px
  target kept for coarse pointers only.
- **Small equals medium.** In the button matrix, the `sm` and `md` sizes have
  the same height; only `lg` differs.
- **Selection controls are oversized.** Checkbox, radio and switch in app A and
  app D's checkbox grid are larger than the text beside them.
- **Badges are inflated.** Status pills in apps C and D are nearly the size of
  buttons, especially on phone.
- **Full-width stretch.** App A's form story and a single amount field in app D
  stretch inputs and buttons across the full container. A field should size to
  its content (an amount does not need 1,200 pixels).
- **App B is the density reference.** Its tables, summary rows and sidebar are
  compact and still readable at 1440.

### Components

#### Button and icon button

- Heavy pastel solid variants for status; tonal accent and warning
  indistinguishable; disabled state low contrast in app A and muddy brown in app
  E.
- App C repeats a red trash icon button on every photo, which makes deletion the
  loudest thing in the gallery. App D repeats edit and delete icon buttons on
  every entry of a list. Good looks like: destructive actions quiet until hover
  or inside a menu.
- App E's phone header turns the primary action into an icon-only orange square
  with no label.
- App D uses a success-tinted "done" button on cards, mixing status and action.

#### Badge and status pill

- At least five styles in use with no shared meaning: tinted with a dot,
  outlined, solid, plain count, and a nav count with a dot.
- App E repeats the same outline badge on every row of one list and mixes three
  badge styles in the sidebar alone.
- App C shows three pills in different styles (tinted, then two outlined) in one
  row; the outlined ones read like buttons.
- App A's attention panel holds a dozen identical pills that communicate a
  count, not a list.

#### Navigation and app shell

- Three different shells: a sidebar (apps B, E), a top bar with pill tabs (apps
  D and C, and app A's overview) and an icon rail (app B on phone).
- Tabs are inconsistent inside app A: the Storybook tab story combines a pill
  background with an underline; the overview's tabs use an outlined box for the
  selected tab.
- App D's top bar uses brand, slash and pill tabs; the selected tab is
  orange-tinted.
- App C's phone header shows only the logo, with no app name, and a filter.

#### Metric tile

- Present in all five apps and the most consistent pattern. Problems: values in
  status colors, labels that wrap or truncate on phone, and helper text of
  inconsistent length that makes tile heights differ.

#### Data table

- App B's tables are the reference: sortable headers, right-aligned tabular
  amounts, logos in the first column, sensible row height.
- App D's tables have a centered caption above the header, tall rows and
  misaligned baselines.
- None of the apps shows a sticky header, a designed empty row or a loading row.
- On phone, tables clip sideways in apps B and D with no scroll affordance.

#### Data list (key/value)

- Opposite-edge alignment on wide panels in app A; mixed stacked and inline rows
  in app C. Needs one layout with a fixed key column.

#### Stage stepper and next-action banner

- Apps C and D both show a stage stepper with an orange-tinted banner and an
  orange primary action for the next step. The pattern is good; it leans on
  accent tint for the whole panel. On phone app C collapses it to "stage n of m"
  with a progress line (good), while app D wraps the steps into a two-column
  grid (worse).

#### Alert and callout

- App A's alerts are full-width tinted boxes, and its degraded panel is
  danger-tinted throughout. App E uses an info callout with an inline action.
  App D's warning panel contains unstyled links. App B uses a quiet one-line
  check with an icon, which is the right weight for most notices.

#### Forms

- Inputs, selects and textareas are 44px and low-contrast in apps A, D and C.
  Phone selects use the native control with a stacked chevron.
- App C's photo upload shows the browser's unstyled file input ("choose files")
  inside the kit's box, with a separate upload button. A file input is missing
  from the kit.
- App D uses the native date input with the browser's calendar icon.
- A checkbox group in app D lays out in a four-column grid that leaves the last
  row ragged.

#### Lists, cards and columns

- App D's three-column board has no card boundaries; app C's card grid leaves a
  large void when there is only one card; app A's card cover placeholder is a
  large empty block.
- App E's master-detail list is good: dense rows, selection state, detail panel
  alongside.

#### Activity log and timeline

- Apps D, E and A each render a log in a different way. App D wraps long entries
  under a mono actor column. App B's recent list with logos and two-line rows is
  the cleanest.

#### Images and logos

- App C shows raw alt text over badges when a photo is missing; there is no
  image fallback. App D shows a flat dark square for a record without an image.
  App A's poster placeholders are flat color blocks, and a media detail page
  clips its large backdrop title at the edge.
- App B uses real brand logos and product imagery; this meets the "real marks"
  principle.

#### Icons

- All five apps draw their icons from lucide-react, about 260 different ones in
  all. Ten are in every app: check, x, search, minus, info, the two eyes and
  three chevrons. Two thirds of the rest appear in one app only.
- The four apps on the vendored UI kit each carry the same `Icon` wrapper (size,
  tone, label, spin, mirror in right-to-left) and the same `Mark` tile for a
  service's logo or an icon. They are the pieces rewritten most, not any one
  glyph.
- The same progress ring is copied into four apps' feedback components, and app
  A draws a second one for downloads.
- Every app hand-writes an SVG for its own mark, three of them as an `<image>`
  inside an `<svg>`; brand logos arrive as loose SVG files or simple-icons
  paths.
- Three apps use the sparkles icon, which the "no sparkle or star symbols for AI
  content" principle rules out.

### Charts

- **Axis text scales with width.** App A's trend and history charts set SVG axis
  labels that grow with the container, reaching about 28px mono at full width,
  while line-series charts beside them use small fixed labels.
- **Charts stretch full width** in app A's Storybook and on several app B pages,
  against the four-across rule.
- **Series colors lack intent.** The second series in app A is the brand orange;
  app B's stacked bars mix purple, blue, amber and teal in one bar and pair blue
  with orange in grouped bars. Sparklines in app A tiles each get a different
  hue.
- **Scales hide the data.** A percentage chart fixed to a full 0–100 range draws
  a flat line at the bottom. A line chart in app B starts its axis away from
  zero and says so in the caption, which is honest but makes small moves look
  dramatic.
- **Toggles exist.** App B's charts carry chart and table toggle buttons in
  their corner. The notes rule out toggles; app A's "view chart readings"
  disclosure is an accessible alternative worth keeping.
- **Marks are heavy.** App A's bars are thick saturated blue, its donut ring is
  thick, and some sparklines are jagged sawtooths.
- **Legends misalign.** Legend value columns in app A do not line up. App B
  places percentage labels inside stacked bar segments, which disappear on
  narrow segments.
- **Readouts overflow.** On phone, an app B annotation for the lowest point in a
  step chart runs past the card edge.

### States

- **Loading**: app A's chart loading state collapses the chart into a spinner
  line, so the layout jumps when data arrives. A skeleton component exists in
  app A but is not used by its charts. The overview's unavailable scenario uses
  gray placeholder blocks in tiles, which is the right idea.
- **Empty**: the overview's empty scenario prints "unavailable" at headline size
  in every tile and draws empty axes in every chart. Empty states in app C and
  the Storybook are centered with a large call to action; acceptable, but the
  call to action is oversized. Chart empty text in app A is aligned to the
  bottom right.
- **Error**: app C's missing-image state shows raw alt text. No app shows a
  designed page-level error.
- **Disabled**: low contrast in app A, muddy brown in app E.

### Phone layout

- **Bottom tab bars collide with content.** App E's floating tab bar holds more
  tabs than fit and clips the last one. App D's floating bar overlaps the bottom
  of tables and lists.
- **App B keeps an icon rail** that takes roughly a quarter of the screen width,
  and a page header's controls wrap below the title. Its filter bar stacks into
  a full screen of selects before any result shows.
- **Metric tiles wrap and truncate.** Labels wrap in apps E and A and truncate
  with an ellipsis in app B.
- **Value rows cramp.** A four-value row in app C wraps its labels.
- **App A's overview header** in the Storybook shell wraps its time-range
  control onto two rows and wraps its status pill. The real overview swaps the
  segmented control for a select on phone, which works.
- **Phone type is large**: titles in apps D and C take two lines for short
  names.

### Motion

- Not observable from still captures. Nothing in the captures suggests hover
  scaling; motion needs a separate pass once components exist.

## 3. Worth keeping

- App B's density, table alignment, tabular figures, real logos and its system
  light and dark themes.
- App B's control that masks amounts, which makes screenshots and screen sharing
  safe.
- The four-across metric tile row on app A's overview and in app B.
- App E's sidebar with grouped sections and its master-detail layout.
- App C's stage stepper and next-action banner, and its phone collapse to a
  single progress line.
- App A's "view chart readings" disclosure under charts.
- The overview's phone switch from a segmented control to a select.
- The floating bottom tab bar idea, once it holds four or fewer items and
  reserves space beneath content.
- The placeholder blocks the overview shows while data is unavailable.
- App B's compact month calendar grid, which reads well at desktop width.

## 4. Inventory

Components and patterns seen in the captures. "●" means the app uses it on a
captured screen.

| Component or pattern            |  A  |  B  |  C  |  D  |  E  |
| ------------------------------- | :-: | :-: | :-: | :-: | :-: |
| Sidebar navigation              |     |  ●  |     |     |  ●  |
| Top bar with tabs               |  ●  |     |  ●  |  ●  |     |
| Phone bottom tab bar            |  ●  |     |     |  ●  |  ●  |
| Phone icon rail                 |     |  ●  |     |     |     |
| Search field with shortcut      |     |  ●  |     |     |  ●  |
| Page header with actions        |  ●  |  ●  |  ●  |  ●  |  ●  |
| Back link or breadcrumb         |     |     |  ●  |  ●  |     |
| Button                          |  ●  |  ●  |  ●  |  ●  |  ●  |
| Icon button                     |  ●  |  ●  |  ●  |  ●  |  ●  |
| Badge and status pill           |  ●  |  ●  |  ●  |  ●  |  ●  |
| Count badge in navigation       |     |  ●  |     |     |  ●  |
| Tabs                            |  ●  |  ●  |     |     |     |
| Segmented control               |  ●  |  ●  |  ●  |     |  ●  |
| Select                          |  ●  |  ●  |  ●  |     |     |
| Text input and textarea         |  ●  |  ●  |  ●  |  ●  |     |
| Amount input with prefix        |     |  ●  |     |  ●  |     |
| Date input                      |     |     |     |  ●  |     |
| Checkbox                        |  ●  |     |     |  ●  |     |
| Radio and switch                |  ●  |     |     |     |     |
| File input                      |     |     |  ●  |     |     |
| Pagination                      |  ●  |     |     |     |     |
| Card or section panel           |  ●  |  ●  |  ●  |  ●  |  ●  |
| Metric tile                     |  ●  |  ●  |  ●  |  ●  |  ●  |
| Data table                      |  ●  |  ●  |     |  ●  |  ●  |
| Data list (key/value)           |  ●  |  ●  |  ●  |  ●  |     |
| Grouped list with section heads |     |  ●  |     |     |  ●  |
| Master-detail                   |     |     |     |     |  ●  |
| Board columns                   |     |     |     |  ●  |     |
| Stage stepper                   |     |     |  ●  |  ●  |     |
| Next-action banner              |     |     |  ●  |  ●  |  ●  |
| Alert and callout               |  ●  |  ●  |  ●  |  ●  |  ●  |
| Progress bar                    |  ●  |  ●  |  ●  |     |  ●  |
| Activity log or timeline        |  ●  |  ●  |     |  ●  |  ●  |
| Empty state                     |  ●  |     |  ●  |     |     |
| Skeleton or placeholder         |  ●  |     |     |     |     |
| Image thumbnail and gallery     |  ●  |     |  ●  |  ●  |     |
| Logo or avatar                  |     |  ●  |     |     |  ●  |
| Month calendar grid             |     |  ●  |     |     |     |
| Amount masking toggle           |     |  ●  |     |     |     |
| Line and area chart             |  ●  |  ●  |     |     |     |
| Bar chart (single and stacked)  |  ●  |  ●  |     |     |     |
| Horizontal bar chart            |     |  ●  |     |     |     |
| Donut or ring                   |  ●  |     |     |     |  ●  |
| Sparkline                       |  ●  |  ●  |     |     |     |
| Chart legend and readings       |  ●  |  ●  |     |     |     |

## 5. Coverage

All captures were taken read-only with a headless browser, at 1440×900 and
390×844 (2× pixel ratio), full page, dark color scheme, plus a light-scheme
check per kit. Nothing was submitted, saved or moved.

- **App A**: 84 Storybook story captures covering foundations, buttons, forms,
  content, overlays (closed state), feedback, charts, the app shell and media,
  from the built static Storybook. The overview ran on its fixture mode in
  healthy, degraded, empty and unavailable states at both widths, plus a
  light-scheme check. Skipped: open overlays (only their closed triggers were
  captured) and the remaining overview states.
- **App B**: 12 views of the built site, opened from disk, at both widths, plus
  a light-scheme check. Nothing derived from its data is recorded here.
- **App C**: 9 screens, including list, detail and form views, from a local
  development server at both widths. Photos were not available, so every image
  shows its missing state.
- **App D**: 8 screens, including an overview, a board, detail pages, forms and
  settings, from a local development server at both widths.
- **App E**: 7 screens from its demo mode, which runs on seeded demo data, at
  both widths.

The framework's development overlay badge appears on apps C, D and E captures;
it is a dev artifact and was ignored. All development servers were stopped after
capture.
