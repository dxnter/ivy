# Files, progress, finding and page structure

Fourteen components built as one set, reviewed in five groups on the review
page: choosing and uploading files, showing where work stands, moving through
long lists, finding things, the parts a page is built from, and two patterns
for reading many records. Each one ships a component with a look and, where an
app may want its own look, a hook without one.

## Files are chosen, checked and listed by separate pieces

`FileInput` is a form control: a box the height of an `Input`, with the
browser's own file input lying over it. Pressing anywhere opens the dialog, the
Field's label names it, `required` holds a form back, and a form submits the
files without any code. `FileTrigger` opens the same dialog from any control,
such as a `Button` or a menu item, and keeps that control's look and name.

`DropZone` is a place to drop files, with a button for choosing them. While a
file is dragged over it, the zone says whether that file will be taken, before
the drop. On a touch screen it is only the button, plus a second button for the
camera when `camera` is set. `useDropZone` provides the same behavior with no
look:

- drag tracking that works in Safari
- the file dialog and pasting
- a guard so that a file dropped beside the zone does not replace the page

No chooser holds files itself. Each one hands its files to `onFiles`, and
`FileList` lists them, one `FileRow` per file. `useFileQueue` uploads a few
files at a time, with progress, canceling and retrying. Removing a file stops
its upload.

The rules (`accept`, a maximum size and `maxFiles`) live in `files.ts`. They
are shown before anyone chooses ("PNG or JPG, up to 5 MB"). A file that breaks
them is turned away with a sentence saying why, so a broken file never reaches
the form.

## Work in stages is a stepper, the next step is a banner

`StageStepper` shows where a piece of work stands in a fixed sequence of
stages. Each stage says in words whether it is done, under way, not started or
in trouble, so color is never the only signal, and the stage under way is
marked as the current step. When a stage can be visited, hovering it rings the
marker and underlines the label. Nothing is drawn behind the text, so the hover
does not overlap the label or the line between stages.

`NextAction` sets apart the one thing a person should do next: a title, why it
matters, and the button that does it. It is a region named by its title, so it
appears in the landmarks list. It does not announce itself, because it is
present when the page loads rather than appearing in response to something the
person just did.

## Pages keep their buttons still

`Pagination` comes in three forms: numbered, compact and by cursor. It renders
buttons, or links when given `getPageHref`. `pageRange` always fills the same
number of slots, so the buttons do not jump as the page changes, and an
ellipsis never stands in for a single page. The arrows stay in place and stay
focusable at either end, so a keyboard user paging forward keeps focus when
Next runs out. `usePagination` gives the page, the page count and the slice of
items, for a table, list or grid drawn some other way.

## Finding is a palette and a filter bar

`CommandPalette` opens with ⌘K, or Ctrl+K outside Apple platforms.
`CommandProvider` lets any part of an app register commands while it is
mounted. Matching tries word starts before letters in order, so "np" finds "New
project". A command with children opens a page of its own, and the search
field there is named for that page. Shortcuts are written once and formatted
for the platform by `formatShortcut` and `ariaShortcut`.

`FilterBar` is built from Ivy's own menu and combobox:

- a search field
- a menu for adding filters
- a menu for sorting
- one token per filter, holding its operator, its values and a remove button
- a live count of results

On a phone the filters move into a bottom sheet that ends in "Show n results".
`useFilterState` holds the state. `matchesFilters` applies it to fixtures or
any other local list. `filtersToSearchParams` and `filtersFromSearchParams`
keep the state in the URL; reading the URL checks every field, operator and
value, so a hand-edited link cannot break the bar.

## A page is sections, cards, separators, links and pictures

- **`Link`** is text that goes somewhere; an action on the page is a button.
  `LinkProvider` hands every link Ivy draws to the app's router, but only for
  a plain primary click on a same-origin link that opens in the same tab.
- **`Page`** is the body of a screen: AppShell leaves its main area bare,
  and a Page gives it a gutter (16px on a phone, 32px from 600px up, never
  less than the safe area) and the room between its blocks. It measures its
  own width, so it lays out for the room beside a sidebar. Content fills the
  width by default and starts at the gutter at every width; `wide` (1200px)
  and `narrow` (720px) cap it without centering it, so moving between pages
  never shifts the content sideways. Chosen by looking, over a centered
  960px column and a capped column as the default.
- **`Separator`** marks a change of group, not every row. It can carry words
  in the middle ("or") and can be decorative.
- **`Section`** is each titled part below a `PageHeader`, a step down in size,
  so a page reads as one outline. It is a landmark only when asked: a page
  where every section is a landmark has no landmarks worth finding.
- **`Card`** takes `CardMedia`, `CardHeader`, `CardBody` and `CardFooter`.
  `CardLink` makes the title a link covering the whole card. Middle-click and
  the context menu still work anywhere on the card, and the footer's buttons
  stay pressable.
- **`Image`** holds its size before the picture arrives, shows a placeholder
  while loading and a quiet fallback on failure, and fades in only when the
  picture has to load. Ivy does no image optimizing of its own: `sources`
  serves modern formats, and `renderImage` hands the drawing to a framework's
  image component.

## Many records read as a split view

`SplitView` shows a list beside the detail of the item chosen from it. The line
between them is a WAI-ARIA window splitter:

- Arrow keys resize the list; Shift takes bigger steps, and the direction
  follows right-to-left layouts.
- Home and End go to the minimum and maximum widths, and Enter folds the list
  away.
- Dragging works, a double-click resets the width, and dragging past half the
  minimum width folds the list.

`storageKey` remembers the width and whether the list is folded.

Below `stackBelow` (640px of the view's own width, not the window's) the two
panes stack. Choosing an item shows the detail alone and moves focus into it.
Back returns to the list with its scroll position kept, and focus returns to
the row that opened the detail. A stacked view needs `onBack` together with
`detailOpen`; without them the view cannot get back to the list.
`useSplitView` lets a header button show the folded list. `ListRow` gained
`current` to mark the open item.

## A hidden value is replaced, never blurred

`PrivacyProvider` hides every `Masked` value on a page, with `PrivacyToggle` or
a shortcut. A hidden value is replaced by six dots. Blurring would leave the
value in the page, where it can be selected, copied, read by a screen reader
or shown when the page is zoomed. Screen readers announce a hidden value as
"Hidden". With `storageKey` the choice survives a reload. The stored choice is
read before the first paint, so a page loaded hidden never shows the values,
even briefly. `useMasked` covers a value used outside the page's text, such
as a document title.

## Consequences

- Several of these replace per-app versions: hand-written uploaders,
  steppers, page lists and filter rows. Apps move to Ivy's as they upgrade.
- `optionIcon` draws an option's icon. An option's `icon` is now an
  `IconDefinition` or a node, so code that drew it as a node now fails the type
  check, and the error points to the fix. While Ivy is below 1.0, breaking
  changes of this kind ship in a minor release and are labeled breaking in the
  changeset.
- Each component has an entry on the review page showing every state, in
  both themes, at phone and desktop widths, checked with axe.
