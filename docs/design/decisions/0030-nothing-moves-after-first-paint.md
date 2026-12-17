# Nothing moves after first paint

A page built on Ivy draws its final text and layout in its first frame. Once
the reader can see it, no text moves and no words change: not when React
hydrates the page, and not when the web faces replace their fallbacks. This
holds on a cold load and on a reload, on every platform, with whatever theme
and settings the reader stored.

Server-rendered HTML that a script then corrects is a page that changes
under the reader's eyes. The corrections were small one at a time: ⌘ K
redrawn as Ctrl K, a sidebar scrolled 2,000 pixels after the first frame, a
theme switch sliding to the stored choice, a legend pushing a chart down
28 pixels, every line of code nudged a pixel when Geist Mono arrived.
Together they made every page settle visibly.

## How each kind of change is avoided

- **What only the browser knows is decided before the first paint, by a
  script in the head.** The theme, the platform and whether the browser can
  share (`platformScript`, which sets `data-ivy-platform` and
  `data-ivy-share`) and the docs' stored package manager each set an
  attribute on `<html>` before the body is parsed. CSS reads the attribute;
  React reads the same value after hydration and draws the same thing.
- **What depends on the platform is drawn both ways and CSS shows one.**
  `ShortcutKeys` renders the Apple and the other spelling in one grid cell,
  so its box is the same either way and the hidden spelling is never read.
  `formatShortcut` without its platform argument stays for what renders
  after load: menus, dialogs, tooltips. CopyField draws its Share button on
  the server, shown only where `data-ivy-share` is set; once hydrated it
  keeps the button where the browser can share. Without the script the
  button appears after hydration, as before.
- **What depends on a width is drawn both ways until it is known, and a
  query shows one.** FilterBar draws the phone's Filters and Display
  buttons beside the wide bar's menus and tokens, and a media query at
  `useNarrow`'s width shows one set. SplitView draws its splitter and its
  back button, and a container query stacks it below the default 640px. A
  hidden copy is `display: none`, out of the accessibility tree and the tab
  order, and each copy has its own ids. Once hydrated, or measured, each
  keeps only the layout that applies, so an app rendered in the browser
  alone never draws both.
- **What a part tells its parent is read while rendering.** A Card reads a
  `CardMedia` and a `CardHeader` among its own children, so a horizontal
  card's room for the picture and an article's name are in the server's
  HTML. A part inside a component of the app's own still tells the card
  once it mounts.
- **What a script measures has a CSS default equal to the measurement.**
  AppShell's sidebar sits under a bar whose height it measures; the CSS
  default for `--ivy-shell-top` is that height, computed from the same
  tokens. AppShell scrolls the current sidebar link into view from an inline
  script right after the sidebar, before the browser paints it.
- **A control whose state the server cannot know draws the stored state from
  CSS until it hydrates,** then hands the drawing to its own parts without a
  transition, as the docs' theme switch and package-manager tabs do.
- **Charts render the same on the server and in the browser.** A chart takes
  `locale`, and a chart of times takes `timeZone`; without a time zone it
  writes UTC until it hydrates. Its legend, caption and
  height are reserved by container queries before it is measured.
- **Each web face has a fallback with its metrics.** `@dxnter/ui/fonts`
  declares local faces sized to IBM Plex Sans and Geist Mono: Arial or
  Liberation Sans, Roboto and DejaVu Sans for Plex, split by weight because
  Plex widens more with weight than Arial does; Menlo or DejaVu Sans Mono,
  Consolas, and Courier New or Liberation Mono for Geist Mono. The tokens
  name them after the web face. The metrics come from the font files, by
  `packages/ui/scripts/fonts.ts`, so they are reproducible and reviewed as
  data.
- **The Latin web faces are preloaded.** `@dxnter/ui` exports their files,
  so an app can preload the faces its first screen uses and the swap
  happens before the first paint on most connections.

## What cannot be held

A fallback face matches its web face's height exactly but its width only on
average: over a page of text the two differ by up to half a percent. A line
that ends within that much of its box breaks a word earlier in one face than
in the other, and the text under it moves a line. Preloading makes the swap
rare; only `font-display: optional` could make it impossible. The faces
stay `font-display: swap`. With the fallbacks matched by weight, nothing the
sweep measured moved when the web faces arrived, and a line near its edge
re-wraps only rarely; `optional` would keep a first-time reader on a slow
connection in the fallback for the whole visit.

A few parts still change after hydration. A SplitView with a `stackBelow`
other than the default lays out side by side until it is measured, since a
container query cannot read the prop. A `CardMedia` or `CardHeader` inside
a component of the app's own reaches its card only once mounted. A chart
of times without `timeZone` rewrites its times from UTC to the reader's
zone, which a prerendered page cannot know; `ivy/chart-time-zone` has an
app name the zone instead (decision 0016). LaneChart holds the height of
each width range it can reach, and StatusHistory and CalendarHeatmap hold
their caption, so all three are final at first paint.

## Consequences

- An app adds `platformScript` to its head beside its theme script, and
  `suppressHydrationWarning` to `<html>`, and preloads the Latin files of
  the faces its first screen uses.
- The docs sweep enforces this on a set of pages. It notes every visible
  text element before React runs and fails when one moves more than a pixel
  down or across, changes its words or disappears by the time the page
  settles, or when visible text outside a chart appears that the first
  frame did not have, on macOS, Windows and a phone and with stored
  settings. The pages of FilterBar, SplitView, CopyField and Card, whose
  layouts change on a phone, are checked on a phone alone. It loads the
  others with the web faces blocked and with them, with lines held to their
  breaks, and fails when text sits more than a pixel apart, or when a
  page's text runs more than 1% wider or narrower in a fallback than in its
  web face.
- A new fallback face or a change to a web face regenerates `fonts.css`
  from the script; a test fails when the CSS and the script disagree or a
  token names a face the CSS does not declare.
