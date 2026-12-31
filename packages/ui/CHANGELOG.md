# @dxnter/ui

## 0.25.0

### Minor Changes

- be7735f: `kotlin/IvyTokens.kt` carries Ivy's motion as `IvyMotion`: `fast`, `enter` and `panel` in milliseconds for Compose's `tween`, and `ease` as a `CubicBezierEasing`. A Compose app now animates on the same steps and curve as the web instead of typing its own. The file imports `androidx.compose.animation.core.CubicBezierEasing`, which any Compose app already depends on.

## 0.24.0

### Minor Changes

- f5c86da: SplitView no longer stops the page from scrolling under the pointer. A pane now holds a scroll back from the page only while it has more to show than fits. Before, a view without a fixed height, or a short pane in one with a fixed height, kept the page still while the pointer was over either pane.
  
  SplitView takes a `gap`: space between the panes while they are side by side, half on each side of the splitter's line, so the detail's content no longer runs up to the line. It defaults to 0, which keeps the current layout.

## 0.23.1

### Patch Changes

- 13a1057: Toasts without a description now center the title and icon vertically with the action and dismiss buttons, including on touchscreens.

## 0.23.0

### Patch Changes

- 4fb9836: `AlertDialog` no longer confirms a typed action when Enter accepts a character from an input method. Escape during composition leaves the text in `SearchField` intact.

  `NumberField` respects its minimum on Page Down when no maximum is set. Touch gestures on a `Slider` respect the surrounding field's disabled state and the minimum distance between range thumbs. A slider no longer commits a rejected position between marks.
- 766b5a1: Forms now omit values from DatePicker, DateRangePicker, TimeField and DurationField when disabled directly or through a Field. Read-only controls still submit their values.

  When a date or month picker opens in a sheet, focus starts on the active day or month so you can navigate with the arrow keys immediately.
- b481605: The buttons in `NextAction` wrap under the text when they cannot fit side by side in a narrow container.

## 0.22.1

### Patch Changes

- 08a3ae2: AppSwitcher keeps its rows in place while closing. Its loading rows now match the size of a link and appear in the first group so later groups stay in place when an app arrives.

## 0.22.0

No changes in this release.

## 0.21.2

No changes in this release.

## 0.21.1

### Patch Changes

- f069ac3: Each package now includes its `CHANGELOG.md`, so `node_modules/@dxnter/<package>/CHANGELOG.md` lists what changed in every version, as the `adopt-dxnter-config` skill expects when it upgrades an app.
- 7d93e87: An app's build names the Latin files of IBM Plex Sans and Geist Mono as it did before 0.21.0, `ibm-plex-sans-latin-wght-normal-<hash>.woff2` and `geist-mono-latin-wght-normal-<hash>.woff2`. In 0.21.0 they could be written as `ibm-plex-sans-latin-<hash>.woff2` and `geist-mono-latin-<hash>.woff2` instead, since the files `@dxnter/ui/fonts` exports for preloading hold the same bytes as @fontsource's and a bundler writes the two once, under the name of the one it meets first. A build step that finds a face by @fontsource's file name, as a preload written before 0.21.0 may, works again. The export paths `@dxnter/ui/fonts/ibm-plex-sans-latin.woff2` and `@dxnter/ui/fonts/geist-mono-latin.woff2` are unchanged.
- 6f30998: `platformScript` is also exported from `@dxnter/ui/platform-script`, a module with no imports that loads without StyleX, so a Vite config or a server can read it. The main entry still exports it. An app whose page is an `index.html` can have Vite write the script into the head:
  
  ```ts
  import { platformScript } from "@dxnter/ui/platform-script";
  
  {
    name: "platform-script",
    transformIndexHtml: () => [
      { tag: "script", children: platformScript, injectTo: "head-prepend" },
    ],
  }
  ```

## 0.21.0

### Minor Changes

- 80a311f: Button no longer imports Tooltip. The hint a `hold` button shows after a tap loads on demand, once the page is idle or on the button's first press, focus or key, so an app that draws a Button ships about 25 KiB less gzipped JavaScript. The hint looks and behaves as before. The button's markup no longer carries the `id` and `data-base-ui-tooltip-trigger` attributes Base UI's tooltip trigger added.
- 80a311f: Pages built on Ivy no longer move or change their text after the first paint.
  
  - `ShortcutKeys` draws a shortcut such as `"$mod+K"` in Kbd keys, ⌘ K on Apple devices and Ctrl K elsewhere, correct from the first frame of a server-rendered page. It needs `platformScript`, a new export to run in the document's head before the body, which marks `<html>` with `data-ivy-platform`. CommentThread's send hint uses it. `formatShortcut` and `ariaShortcut` are unchanged, and now also read the platform from `navigator.userAgentData`.
  - `@dxnter/ui/fonts` declares fallback faces for Geist Mono (Menlo or DejaVu Sans Mono, Consolas, Courier New or Liberation Mono) and adds Roboto, DejaVu Sans and Liberation Sans for IBM Plex Sans, which is now matched by weight, so text keeps its place when either web face loads. `--ivy-font-sans` and `--ivy-font-mono` name them.
  - `@dxnter/ui/fonts/ibm-plex-sans-latin.woff2` and `@dxnter/ui/fonts/geist-mono-latin.woff2` export the Latin files of the web faces, for preloading. The README's fonts section shows how.
  - AppShell's sidebar under a top bar starts at the bar's height instead of jumping there, and the current sidebar link is scrolled into view before the page paints.
  
  To pick this up, an app adds to its root:
  
  ```tsx
  import { platformScript } from "@dxnter/ui";
  import plexLatin from "@dxnter/ui/fonts/ibm-plex-sans-latin.woff2?url";
  
  <html lang="en" suppressHydrationWarning>
    <head>
      <script dangerouslySetInnerHTML={{ __html: platformScript }} />
      <link rel="preload" href={plexLatin} as="font" type="font/woff2" crossOrigin="" />
    </head>
  ```
  
  and preloads `geist-mono-latin.woff2` the same way on pages that show code. A server-rendered shortcut hint that calls `formatShortcut` without its second argument moves to `ShortcutKeys`.
- 80a311f: Add `@dxnter/ui/vite`. Its `ivy()` returns StyleX's Vite plugin with Ivy's settings and a plugin that pre-bundles Base UI (and Recharts when the app has `@dxnter/charts`), inlines Ivy's packages for Vitest, and turns on Rolldown's lazy barrel, so a build compiles only the Ivy modules the app imports. An app that draws a Button now ships 6.7 KiB of gzipped CSS rather than the 21.8 KiB of every component. To move to it, replace the StyleX plugin and `optimizeDeps` in `vite.config.ts` with `plugins: [ivy(), react()]`; options passed to `ivy()` go to StyleX. It needs Vite 8. Import components by name: `import * as` or `export *` from `@dxnter/ui` uses every module and brings all the CSS back.

### Patch Changes

- 80a311f: Less work on each render, with the same output. `FileList` and `formatFileSize` reuse one number format per locale and unit instead of building one per row on every upload progress event, and `Pagination` builds its format once per locale. `CommandPalette` and `matchText` compile the search for a query once, not once for each command's label, keywords and subtitle, and keep each text's words between keystrokes. `SegmentedControl` measures the chosen option before it moves the thumb, so the browser lays the page out once instead of once per property.
- 80a311f: FilterBar, SplitView, CopyField and Card now draw their final layout in the first frame of a page rendered on a server, instead of changing it when the page hydrates. An app rendered in the browser alone sees no change.
  
  - `platformScript` also sets `data-ivy-share` on `<html>` where the browser can open a share sheet. Keep it in your document's head, before the body, as for ShortcutKeys; an app that already has it needs nothing new.
  - CopyField draws its Share button on the server and shows it where `data-ivy-share` is set, so on a phone it is there from the first frame. Without `platformScript`, it appears once the page has hydrated, as before.
  - FilterBar draws both its phone and its wide layout until the page hydrates, and a media query under 640px wide, the width `useNarrow` reports, shows the one for the screen. After hydration it keeps only that one.
  - SplitView stacks from the first frame with a container query when the view is under 640px wide, the default `stackBelow`. With another `stackBelow` it still lays out side by side until it is measured. The stored width from `storageKey` still applies after hydration.
  - Card reads a `CardMedia` and a `CardHeader` among its own children while it renders, so a horizontal card keeps room for its picture, and an `article` or `section` has its name, in the server's HTML. Put `CardMedia` directly in the card; one inside a component of your own reaches the card only once it mounts.
- 80a311f: Menus and sheets that start closed load when they are first wanted, so a page that draws them ships less JavaScript before it renders. AppShell's phone navigation sheet, the More menu of `ActionGroup` and `TabList`, the menu and phone sheet of `AccountMenu`, and the menu of `AppSwitcher` each load once the page is idle, or at once on the trigger's first press, focus or key. A press, click or arrow key made before the module arrives opens the menu or sheet as soon as it does. Each trigger renders the same markup as before, except that its `id` no longer starts with `base-ui-`, and nothing changes in how the components are used.
- 80a311f: AppShell loads the tooltips of its icon rail when they are first wanted. The tooltips that name the rail's items and the button that folds the sidebar load once the page is idle, or at once on the first hover or keyboard focus of one, so a page with an AppShell ships about 27 KiB less gzipped JavaScript before it renders. A rail item focused from the keyboard before the module arrives shows its tooltip as soon as it does, and one the mouse rests on shows it after the usual delay. The tooltips look, sit and behave as before, and the rail renders the same markup, except that the `id` of each item and of the fold button no longer starts with `base-ui-`.
  
  Menu no longer imports Sheet to learn whether it is on a phone. An app split into chunks no longer loads Base UI's drawer with every menu, and an app's stylesheet no longer holds Sheet's rules because it draws a Menu, Breadcrumbs, ListRow or another component built on one.
- 80a311f: `Table`, `SplitView`, `SegmentedControl`, `Tabs`, `ChipList` and `DescriptionList` hand their parts the same context value from one render to the next until something in it changes. Before, each render built a new one, so every cell of a `Table` re-rendered whenever the table did, and everything reading `useSplitView` re-rendered whenever the view did, as when a drag started or its container resized. `useSplitView`'s `setSize` and `setCollapsed` now keep their identity across renders and always act on the latest state.
- 80a311f: A `PrivacyProvider` or `SplitView` with a `storageKey` now hydrates a server-rendered or prerendered page without a mismatch. Each read localStorage in its first render, which a server cannot do, so the page the browser received and the first render in the browser differed. Now a `PrivacyProvider` with a `storageKey` renders values hidden on the server and while the page hydrates, then shows them if the stored choice says so, so a value someone hid is never painted. A `SplitView` lays out at `defaultSize` and `defaultCollapsed` on the server and while the page hydrates, then takes the stored width and folding. Either one mounted after hydration, as on a client-side navigation, reads the stored choice in its first render, as before.
- 80a311f: An app built with `ivy()` from `@dxnter/ui/vite` now ships only the styles of the components it renders, whatever its import style. StyleX's plugin wrote the styles of every module it compiled, including modules tree shaking removed, so an app that used `import * as` from `@dxnter/ui` or `export * from "@dxnter/ui"` shipped the CSS of every component, and every app shipped some styles of modules its components import but do not use. The helper now keeps only the rules of modules whose code is in the bundle, plus every `.stylex.*` file, and only those of the build writing them when one process runs several builds, such as React Router's client and server builds. A Button app's CSS drops from 7.3 to 6.8 KiB gzipped, and from 22.5 to 6.8 KiB with a namespace import. Nothing changes in development.

## 0.20.0

### Patch Changes

- 5ca5e99: Text no longer moves when IBM Plex Sans finishes loading. `@dxnter/ui/fonts` declares an `IBM Plex Sans Fallback` face, Arial resized to Plex's width, ascent and descent, and `--ivy-font-sans` lists it after Plex, so labels, buttons and lines keep their place when the face swaps in.

## 0.19.0

### Minor Changes

- 8528cd7: Sheet can fill the available height on phones. SplitView can show the list at full width until a detail opens.

## 0.18.0

### Minor Changes

- 51fca9e: Share a time cursor between trends and sparklines with `useChartCursor`. Select a time window by dragging or using the keyboard, open annotations, mark events on sparklines and distinguish comparison series with dashed lines.

  Select categories in bar charts and items in lane charts, add details to lanes and open ranked rows in bar lists.

  Reserve space for changing notes on metric cards, preview and select timeline events, and add a decorative visual to a list row while keeping the entire row clickable.

## 0.17.0

### Minor Changes

- f7dcd05: `AppShell` takes `collapsible`, a button at the foot of the sidebar that folds it into a rail of icons and back. Each item in the rail is named in a tooltip on hover and focus and keeps its label and count for screen readers; an item with no icon shows the first letter of its label, a count becomes a dot on the icon, section headings become rules, a `ShellBrand` shows its mark alone and `sidebarFooter` is left out. `collapsed`, `defaultCollapsed` and `onCollapsedChange` hold the choice, so an app can keep it between visits. A narrow shell keeps its sheet or tab bar.
- 6e26815: Add `AvatarGroup`, overlapping avatars with a gap cut around each, ending in a "+N" button that opens a list of everyone when there are more people than `max`.
- 8b2a290: Add `Board`, columns of cards a person moves through stages, such as a project's tasks by status. Each card's grip moves it: drag it with a mouse, hold it and drag on a touch screen, or press Space, move it with the arrow keys within its column and across to the next, and press Space again. A polite live region announces every pick-up, move and drop, such as "Moved Write the onboarding emails to Done, position 3 of 3." Each card also gets a "Move to" group of menu items for its Menu. A column with no cards shows a "No cards" drop target, a tall column scrolls its own cards, and the columns scroll sideways, following a card held near the edge. A board narrower than 640px shows one column at a time, chosen with a SegmentedControl above it. `disabled` turns off every grip and move. `onMove` is called with the columns in their new order and the move that made it.
- 6e26815: Add `Breadcrumbs`, the path to the current page in a `<nav>` of links that go through the `LinkProvider`. `maxItems` folds the middle of a long path into a menu, and in a container under 480px wide the path becomes one link back to the parent page.
- f7dcd05: `Button` and `IconButton` take `hold`, a press and hold that confirms a destructive action without a dialog. A fill crosses the button while a pointer, Space or Enter holds it, and `onClick` runs once it is full, after 1.2 seconds or the milliseconds given. Letting go early cancels. A tap shows a hint such as "Hold to delete", which also describes the button to assistive technology. A disabled or loading button does not hold.
- f7dcd05: Add `layout="week"` to `Calendar`, which draws one week as a row of day pills, each a weekday over its date, for a phone or a narrow panel. The heading names the week, and the previous and next buttons, or a sideways swipe on a touch screen, page by week. The arrow keys move by day into the weeks on either side, and marks, `min` and `max`, unavailable dates and the selected and today states work as in the month grid. With a `month` or `defaultMonth` and no value, it opens on the first week of that month. The month grid stays the default.
- 6e26815: `Combobox`'s create row reads Create “…” by default, in place of Add "…", and shows a spinner while the promise `onCreate` returns is pending, with the list kept open on the typed text and the field still usable. A rejection is shown above the list in the Error's message, or "Could not create “…”. Try again.", until the typed text changes. In single mode, the created option now fills the field and the list closes; before, the list closed at once and the field was emptied. `onCreate` may return nothing, so an `async` function that only saves type-checks.
- 8b2a290: Add `CommentThread`, comments on one record by several people with a reply field at the foot. Cmd or Ctrl and Enter send a reply, and typing "@" lists the people who can be mentioned. The reader's own comments have a menu to edit them or delete them after confirming, and a resolved thread folds into one line that opens. Each comment's time is an ISO instant with its offset, exported as the `IsoInstant` type, and reads as elapsed time such as "2h ago" under a week old.
- 6e26815: `useConfirm` and `AlertDialog` take `confirmText`, for an action the person must type a word to allow, such as a project's name. The dialog shows a field labeled Type “…” to confirm, focused on open, and keeps the confirm button disabled until the field holds exactly that text: case counts, spaces around it do not. Enter in the field confirms once it matches.
- 6e26815: Add `CopyButton`, an icon button that copies a value for a table cell or a toolbar. It shows a check only once the clipboard has the value and raises a toast when the browser refuses. `CopyField` now shares its copy handling, and a copy that fails right after one that succeeded no longer keeps showing Copied.
- 6e26815: Add row details to `DataTable`. `detail` returns more about a row, which opens beneath it in a full-width row from a chevron toggle in a leading column. `expandMode` keeps one row open (`single`) or any number with an "Expand all rows" toggle in the header (`multiple`, the default), and `expanded`, `defaultExpanded` and `onExpandedChange` hold the open rows. Details stay with their rows through a sort and sit beside selection.
- f7dcd05: Add `copyable`, `copyValue` and `masked` to `DescriptionItem`. A copyable item has a copy button beside its value that copies the value's text, or `copyValue` when given. A masked item hides its value behind six dots, leaving it out of the page, with a toggle button that shows it. An item that is both, such as an API key, copies the real value without showing it. Inside a `PrivacyProvider` that hides values, a masked item stays hidden and its buttons are disabled. A copyable item needs a `ToastProvider`.
- 8b2a290: Add `DiffView`, the differences between two texts line by line, with the changed words inside a changed line marked. It takes `before` and `after` and works out the changes itself. `layout="split"` shows the two sides next to each other and falls back to unified in a container under 560px wide. Unchanged lines beyond `context` fold into a row that shows them when pressed, under the hunk header of the next change. `highlight` colors each side with Shiki's `codeToTokens` and `syntaxTheme`.
- 8b2a290: Add `EventCalendar`, a calendar of events by day, week or month. A week or a day is a time grid between `startHour` and `endHour`, with timed events at their hours, overlapping events side by side, all-day events in a band above and a line across today at `now`. A month is a grid of days with up to `maxEventsPerDay` lines and a "+N more" list. Events take local date-times such as `"2026-12-14T09:30"`, with no time zone. With `onSlotSelect`, a click, a drag or Enter on empty time selects a range snapped to `step` minutes. The caller holds `date` and `view`; the header pages with `onDateChange` and can be hidden. Under 640px wide, a week shows one day under a strip of the week's days, and a month shows dots and lists the shown date's events below.
- f7dcd05: `EventTimeline` events take an `actor`, `{ name, src }`: their avatar takes the mark's place and their name starts the row, with `title` as what they did. The new `TimelineObject` sets what the action was done to, "moved **ATL-12** to **Done**", in the name's weight, and the sentence wraps rather than being cut off. `quote` sets a comment under the row, and `version` marks a saved version, "Version 4", in a tag before the title, with a Restore button in `action`.
- f7dcd05: `FilterBar` takes `displayOptions`, a Display button for how the records are shown rather than which ones: a select for grouping, a select and an ascending or descending choice for ordering, and a toggle chip for each property a record shows. It opens a popover, or a sheet from the bottom on a phone. The page holds the display through `display` and `onDisplayChange`, as the new `DisplayState` type; `displayOptions.initial` is the display Reset returns to, and the button shows a dot while the display differs from it.
- 8b2a290: Add `JsonTree`, a JSON value as a tree a person opens level by level, with each row reading `key: value` in Geist Mono, strings, numbers, booleans and null colored apart and each object or array counting its keys or items. A search field narrows it to matching keys and values in bold and opens the levels above them, and a selected row's path, such as `order.items[2].sku`, or its value as JSON can be copied from the line under the tree. Long strings wrap on a press, and an object or array past 100 entries shows the first 100 and a "Show N more" row. `defaultExpandDepth` sets how many levels start open.
  
  `Tree` takes `onAction`, called when a row is pressed with a click, Enter or Space, and `renderLabel`, which draws a node's label in place of its `label` text while type-ahead keeps matching `label`.
- f7dcd05: Add `LaneChart` to `@dxnter/charts`: bars on a time axis, one lane per row, for a project plan, bookings by room or person, a day of events, or the spans of a request. Times are ISO local dates and date-times, where a date as an end includes its whole day, or numbers of milliseconds on a round linear axis. The axis picks hours, days, weeks or months to fit its width. Overlapping items in a lane stack in rows. Work with `progress` is drawn planned and done, `kind: "milestone"` draws a diamond, `links` draw elbow connectors from one item to the item that waits on it, and `now` draws the current time. Each item's name sits inside its bar, beside it, or in the readout when neither fits. Below 480px each lane's label moves above its items. The arrow keys, Home and End move between items, the readout and each item's accessible name give its times, length, progress and dependencies, and "View as table" lists every item.
  
  `@dxnter/ui` now exports the time scale `EventCalendar` uses: `parseMoment` and the `Moment` type for wall-clock local times as minutes, `utcOfMoment` to format one, `timeScale` and `TimeScale` to map a span to pixels, `layoutLanes` with `Interval` and `LanePlacement` to stack overlapping intervals, and `weekStartOf` for a locale's first day of the week.
- 8b2a290: Add `Lightbox`, a viewer for a set of pictures over the page, one at a time, with a counter, captions and a strip of thumbnails. The arrow keys, side buttons and a swipe move between pictures, and a pinch or a double tap zooms, with a drag panning while zoomed. `open` and `index` can be controlled, and focus returns to the thumbnail that opened it.
- f7dcd05: `ListRow` takes `swipeActions`, actions a swipe across the row reveals on a touch screen: `leading` from the start edge and `trailing` from the end. A short swipe leaves them open to tap, a full swipe runs the first of that side, and anything less springs back, at once under reduced motion. A swipe that starts vertically scrolls the page, and a touch at the screen's edge is left to the browser's swipe back. The row also draws a menu button with the same actions, destructive ones last, so a mouse, a keyboard and a screen reader reach each one; `actionsLabel` names it when the title is not text. `tone: "danger"` draws an action in the danger color. The types are exported as `ListRowAction` and `ListRowSwipeActions`.
- 8b2a290: Add `LogView`, a console of log lines, each with its time in the reader's locale, its level and its message. It has level filters with counts, a search that highlights matches and steps through them, a wrap toggle, and buttons that copy the current line or the lines in view. It draws only the rows in view, so ten thousand lines scroll smoothly. With `follow` it keeps the newest line in view. Scrolling up pauses following and shows a "Jump to latest" button with a count of the new lines.
- 6e26815: **Breaking:** on a phone, a coarse pointer on a screen under 640px wide, `Menu` now opens as a sheet from the bottom of the screen, as the date pickers' calendars do. The sheet holds the same items in 48px rows over a scrim and ends with a Cancel item; it is still a menu to the keyboard and a screen reader. `presentation="popover"` keeps the old popover on phones, and `presentation="sheet"` opens a sheet everywhere. A submenu still opens as a popover beside its item. `ContextMenu` is unchanged.
- f7dcd05: `NumberField` takes `unit`, drawn after the number and outside the typed text, such as "kg" or "%", and `units`, a menu of units each with a `factor` to the base unit. `value`, `min` and `max` stay in the base unit; choosing a unit converts the number shown and calls `onUnitChange`. Both describe the input to assistive technology. The unit type is exported as `NumberFieldUnit`.
  
  **Breaking:** a `format` with `style: "currency"` now draws the currency's symbol beside the number, on the side the locale writes it, instead of in the input's text: the field reads "86.40" with "$" before it. The value and the typed number are unchanged. To migrate, update anything that reads the input's text and expects the symbol in it, such as a test matching "$86.40".
- 825a7f5: Add `PasswordField`, a password input with a "Show password" button that shows or hides what was typed. `purpose` sets `autocomplete` to `current-password` or `new-password`, and `rules` lists requirements under the field that tick off as they are met, read out politely once typing pauses. Inside a `Field` it takes the label, description, error and disabled state.
- 6e26815: Add `PreviewCard`, a preview of where a link goes, such as a person or a record, shown after the link is hovered for 600 milliseconds or keeps keyboard focus that long. A touch opens no card and follows the link. `Popover` exports its surface style as `panel`, which the card shares.
- 6e26815: Add `RelativeDate`, a date read against today: "Today", "Tomorrow" or "In 3 days" while it is close, the date while it is far off, and "2 days late" in the danger tone for a due date that has passed.
- 6e26815: Add `SelectionBar`, a bar of bulk actions that floats at the bottom of the screen while items are selected. It shows the count, offers to select every item when there are more than are selected, clears with its Clear button or Escape, announces the count politely, and moves actions past the second into a More menu on a phone. It sits above AppShell's phone tab bar, which now sets `--ivy-tab-bar-top` on its page, and toasts keep clear of it.
- 6e26815: Add `SettingRow`, one setting whose control is not a switch: its label and description at the start, set in a `Switch`'s type, and a `Select`, `SegmentedControl`, `CopyField` or `Button` at the end. The label names and the description describes a control that takes a `Field` label, and the control moves under the text when the row is too narrow for both.
- 6e26815: Add `ShortcutsDialog`, a searchable list of the keyboard shortcuts of the commands registered with `CommandProvider`, grouped by section and opened with "?" while no text field has focus. `useRegisteredCommands` returns the registered commands for views other than the palette.
- f7dcd05: `Slider` takes `step="marks"`, which makes its marks the only values: a drag or a tap lands on the nearest mark, the arrow and Page keys move to the next one, and Home and End go to the first and last. A mark's text label becomes the value's text above the thumb and for assistive technology, the chosen mark's label is drawn in the text color, and labels that would collide, as on a phone, are hidden except the ends and the chosen one. In a range, `minStepsBetweenValues` counts marks. A slider without it keeps its numeric step.
- 825a7f5: Add `SortableList`, a `List` a person puts in their own order. Each row's grip moves it: drag it with a mouse, hold it and drag on a touch screen, or press Space, move it with the arrow keys and press Space again. A polite live region announces every pick-up, move and drop, the held row is drawn raised while the rows it passes slide aside, and a held row near the edge of its scrolling container scrolls it. `onReorder` is called with the items in their new order and the move that made it. `@dxnter/ui` now depends on `@dnd-kit/core` and `@dnd-kit/sortable`.
- 6e26815: Add `SplitButton`, a main action joined to a chevron that opens a menu of related actions. It takes `Button`'s variants and sizes and `Menu`'s items, and Alt + Down Arrow on the main half opens the menu.
- f7dcd05: `StageStepper` stages take a `summary`, one line of what was chosen such as "Team, 12 seats", shown in place of the description once the stage is done. `onStageEdit` puts an Edit button beside each stage that is done, named for its stage ("Edit Choose a plan"), to return to it; `editLabel` changes its text.
  
  **Breaking:** a horizontal stepper now shows the current stage's `content` below the whole stepper; before, only a vertical stepper showed it. To migrate, remove `content` from the stages of a horizontal stepper that should show nothing under it.
- 6e26815: Add `StatusGlyph` and `PriorityGlyph`, small shapes for where a piece of work stands (planned, active with its progress, done, canceled, blocked) and for its priority, drawn on the pixel grid so they read at 16px and without their color.
- 825a7f5: Add `SwatchPicker`, a radio group of color swatches for a label or a category. Its values are the data color tokens charts use, `data1` to `data6` and `dataOther`, so a chosen color keeps its contrast in light and dark. Each swatch is named by its color, such as "Teal"; `slots` limits the set, and inside a `Field` it takes the field's label and name. `swatchSlots` lists every slot in order.
- 6e26815: **Breaking:** `Switch` now draws its track at the end of the row, after its label and description, centered on the text, so a list of switches lines up with a `SettingRow` holding any other control. Clicking the label still toggles it.
  
  To migrate, no code change is needed. A `Switch` now fills the width of its container with its track at the far end, so check any place it sits in a wide container but should hug its label, and give it a width with `xstyle`.
- 825a7f5: Add `TableOfContents`, an "On this page" list of a long page's headings that marks the section being read as the page scrolls. A link scrolls to its heading, smoothly or at once under reduced motion, moves focus there and replaces the address's hash without adding a history entry. It takes `items`, or reads the headings from a `container`, and under 640px wide it folds into a `Disclosure` for the top of the content.
- 6e26815: Add `overflow` to `Tabs`. `scroll`, the default, keeps today's sideways scrolling. `menu` keeps the tabs that fit in the row and folds the rest, from the end, into a More menu, measured before paint and on every resize. A tab chosen from the menu opens as a click on it would, and the trigger takes the open tab's style and name. The arrow keys move from the last tab that fits to the trigger and back.
- 825a7f5: Add `TagInput`, for free text entered as separate values such as email addresses or tags. Enter or a comma adds what was typed as a chip, a pasted list splits on commas, semicolons and new lines, and an entry already in the list in any case is not added twice. `validate` keeps an entry that fails in the danger tone with its reason and holds the form back until it is fixed or removed; pressing a chip puts its text back in the field. `max` limits the number of entries, and `name` submits one value per entry. Inside a `Field` it takes the label, description, error and disabled state. Combobox's chips inside the field now share their look with `TagInput`; nothing changes for Combobox users.
- 825a7f5: Add `TimeField` and `DurationField`, fields typed into segments. `TimeField` takes a time of day as a 24-hour `"HH:MM"` string, with hour and minute segments and, on a 12-hour clock, an AM/PM segment; `hourCycle` defaults to the locale's, `step` sets how far the arrow keys move the minutes, and `min` and `max` mark a time outside them as invalid. `DurationField` takes an ISO 8601 duration such as `"PT1H30M"`, with a segment for each of the `units` hours, minutes and seconds, each followed by its unit name from `Intl.NumberFormat`; the arrow keys roll over into the next unit and stop at zero. Typing fills a segment and moves to the next once no further digit could fit, and each segment is a spin button for assistive technology. `parseDuration` and `formatDuration` convert between such strings and seconds.
- 6e26815: Add `Toolbar`, a row of controls reached with one Tab and moved through with the arrow keys, with `ToolbarSeparator` between its groups. Add `ToggleGroup` and `Toggle`, buttons that stay pressed, any number on at once with `multiple` or one at a time, drawn as ghost icon buttons. `Button`, `IconButton`, `Toggle` and `ToggleGroup` become a toolbar's items on their own, and popovers, dialogs and sheets opened from a toolbar keep their own tab order. The icon set adds `iconBold`, `iconItalic`, `iconUnderline`, `iconTextAlignStart`, `iconTextAlignCenter` and `iconTextAlignEnd`.
- 825a7f5: Add `Tree`, a hierarchy such as folders and files that a person opens level by level, with indent guides, an icon and a count on each row, type-ahead and the full tree keyboard. `selectionMode` selects one node or gives each row a checkbox, where checking a parent checks the nodes under it and a partly checked parent shows mixed. `getChildren` loads a node's children the first time it opens, with a loading row and an error row that tries again.

### Patch Changes

- 47ea6aa: `base.css` keeps the page width steady with `overflow-y: scroll` on the document instead of `scrollbar-gutter: stable`. Where scrollbars are always shown, a short page now shows an empty scrollbar track at the window's edge instead of a blank strip that full-width bars, such as `AppShell`'s top bar, stopped short of. Overlay scrollbars still take no space.

## 0.16.1

### Patch Changes

- 5b49c5a: Keep the callout icon aligned with the first line of text when a taller action button sits beside it.

## 0.16.0

### Patch Changes

- c50be05: `AccountMenu`'s trigger is at least as wide as a large control on a phone, so the avatar alone meets the 44px touch target on a touch screen instead of measuring 36px across.
- c50be05: `AppSwitcher`'s trigger keeps the Button's side padding on a wide screen. Its phone style set the padding to `null` at rest, which removed the Button's own.

## 0.15.0

### Minor Changes

- c0a65d5: Apps built on Ivy can now draw the same header end without arranging it themselves. `AppShell` takes `switcher` and `account` and always draws them last in the top bar, after the app's own `actions`, on every layout and on a phone. Its new `presentation` prop names the two usual arrangements: `app` (navigation in the top bar, a tab bar and the plain header on a phone) and `workspace` (a sidebar, and a sheet behind a menu button on a phone). Explicit `layout`, `phoneNav` and `phoneHeader` props still win. New components fill those slots and a launcher page: `AccountMenu`, a signed-in person's menu that opens a dropdown on a wide screen and a bottom sheet on a phone; `AppSwitcher`, a menu of sibling apps with a loading state; `AppMark`, an app's mark on a rounded tile, with an initials fallback; and `AppGrid`, a launcher grid of app tiles. `useNarrow` is now exported, so an app can check the phone width Ivy uses without its own `matchMedia`. A `MenuItem` icon can now be an element drawn at its own size, and a `MenuCheckboxItem` can take an icon, which moves its check to the end.

## 0.14.1

No changes in this release.

## 0.14.0

### Minor Changes

- 19e5631: Ivy now uses IBM Plex Sans for interface text. The existing `@dxnter/ui/fonts` import loads it in place of Inter. Geist Mono, text sizes and line heights stay the same.

## 0.13.0

No changes in this release.

## 0.12.3

### Patch Changes

- 57aa898: Handle skipped and timed-out view transitions without an unhandled promise rejection during navigation.

## 0.12.2

No changes in this release.

## 0.12.1

### Patch Changes

- a9a8266: Keep the page width steady when the vertical scrollbar appears or disappears. Overlay scrollbars still take no space.

## 0.12.0

### Minor Changes

- ee3c537: Add `ActionGroup` for priority overflow, `CharacterCount` for threshold announcements and `Badge variant="plain"` for repeated statuses. `Pressable` keeps its footprint and focus while loading. The command palette can reopen after a command runs. `useAsyncOptions` can retry the current query and disables previous results during a search or failure.
- ee3c537: `FileList` accepts a queue with progress and batch actions. Handle `canceled` in exhaustive `FileStatus` switches. `retryFailed` skips canceled files and `cancelPending` keeps completed files. `CopyField` and `CodeBlock` hide values and block copying under a hidden `PrivacyProvider`. Clipboard failures leave selectable text.
- ee3c537: The keyboard focus ring now clears 3:1 on six neutral surfaces in both themes. The shared `motion` tokens cover feedback, entrances and panel travel. Reduced motion stops rotating indicators. Check narrow layouts that assumed overlapping touch targets. Adjacent field actions now reserve separate 44 px slots.
- ee3c537: Add `MetricGroup` for two to four related cards and `Delta` for signed changes. `MetricCard` changes now default to neutral. Set `sentiment` explicitly where a change means improvement or deterioration. A stale card mutes the change and chart too.
- 7d7f181: `Combobox` passes the reason for an input change as the second argument to `onInputValueChange`. A controlled search can keep a failed query when closing the results to show a retry button.
- ee3c537: `DataTable` keeps missing values last in both built-in sort directions and anchors Shift selection by row ID. Use `rowHeader` for the identifier and `stickyFirstColumn` to pin it beside selection. `tableXstyle` reaches the table. Phone filters retain each condition and its operator. Pass available sort options to `filtersFromSearchParams` when sort keys differ from filter IDs. Re-save old links with ambiguous commas, percent escapes or leading tildes.

## 0.11.0

### Minor Changes

- fa454d2: Add `Pressable`, a quiet button for content a `Button`'s one line cannot hold, such as an icon over its name or a title over a line of detail. `ivy/no-raw-element` now suggests it beside `Button` for a raw `<button>`.
- 7e2d05a: `Table`'s box takes keyboard focus when the table scrolls with nothing focusable in it, named or not, and no longer when it does not scroll. A named table's box is still a region with its name. The new `tableXstyle` styles the `<table>` itself; `xstyle` still styles the box.

## 0.10.0

### Minor Changes

- 0b03f33: `Page` is the body of a screen inside an `AppShell`, whose main area has no padding of its own. It gives the content a gutter of 16px on a phone and 32px from 600px up, never less than the device's safe area, and room between the blocks it stacks. It measures its own width, so it lays out the same beside a sidebar or in a split view. `width` is `full` by default; `wide` stops the content at 1200px and `narrow` at 720px, both starting at the gutter.

## 0.9.0

No changes in this release.

## 0.8.2

### Patch Changes

- dd5b0b3: The README shows how to render Ivy's components in Vitest: the StyleX plugin, and `server.deps.inline` for `@dxnter/ui`, without which the first test fails because Ivy's styles reach the test uncompiled.

## 0.8.1

### Patch Changes

- e5ad4e8: A mouse drag on a `Rail`, or any row using `useDragScroll` with `snap`, follows the pointer again when it starts while the last drag is still settling. The settling's wait for the scroll to end was left in place, and since the browser ends a scroll after each move a drag makes, it turned snapping back on mid-drag: the row jumped a whole item at a time, so identical items seemed to stand still while their captions changed.

## 0.8.0

### Minor Changes

- 8c4cff5: AppShell takes `areas`, an app's top-level parts. With a sidebar, the bar then spans the shell, the brand and the actions in one row and the areas beneath them as underline tabs, and the sidebar, starting under it, lists the current area's pages alone. On a phone the areas head the navigation sheet. A sidebar's brand and footer stay put while its links scroll between them, and the sidebar and the sheet open scrolled to the current page. ScrollArea takes `viewportRef`, for the box that scrolls.

## 0.7.0

### Minor Changes

- fe529c7: EmptyState's `titleAs` takes `h1`, for an empty state that is the whole page, such as a page that was not found.
- fe529c7: Date controls are named by the text they show, so voice control finds them by what is on screen (WCAG 2.5.3). The trigger of `DatePicker` and `DateRangePicker` is named by its `Field` label, or `aria-label`, followed by the date it shows, as "Due date Dec 18, 2026", where the date was a description. A month in `MonthCalendar` and `MonthPicker` is named "Dec 2026", the short name it shows followed by the year, rather than "December 2026"; with `describeMonth`, the note follows the name, as "Mar, 23 entries, 2026".
- fe529c7: `ScrollArea` scrolls a region with a thin scrollbar of Ivy's own in place of the browser's: a rounded thumb in the stroke colors that sits over the content's edge, takes no width, and shows only while the pointer is over the region or it is scrolling. Its viewport takes focus when it can scroll, with the focus ring drawn inside, so a keyboard can scroll it. `AppShell`'s sidebar scrolls with it.
- fe529c7: `AppShell`'s sidebar is one navigation landmark, named by `navLabel`, holding the brand, the links and `sidebarFooter`. It was an unnamed `<aside>` around a `<nav>`, so a page with another `<aside>` had two complementary landmarks a screen reader could not tell apart, and the brand sat outside the navigation. A test that found the sidebar by the `complementary` role finds it by `navigation` now.

### Patch Changes

- fe529c7: Boxes that scroll sideways take keyboard focus, so they can be scrolled without a pointer (WCAG 2.1.1). `CodeBlock`'s code takes focus, with the focus ring inside its frame. A `Rail` that overflows and holds nothing focusable, such as a row of plain cards, takes focus itself; a rail of links or buttons is reached through them, as before.

## 0.6.0

### Minor Changes

- 39fa848: Code gets Ivy's own colors and frame:
  
  - `CodeBlock` shows a block of code on the sunken surface in the mono face, with a button that copies it. `title` names the file in a bar above it, with an icon for its `language`; `copyable={false}` drops the button.
  - Six syntax tokens, `syntaxKeyword`, `syntaxString`, `syntaxFunction`, `syntaxConstant`, `syntaxType` and `syntaxProperty`, color code by role in light and dark. Each is solved to 5:1 on the sunken surface in light and 7:1 in dark. Compose apps get them in `IvyTokens.kt`.
  - `syntaxTheme`, from `@dxnter/ui/syntax-theme`, is a TextMate theme for Shiki and other highlighters that colors code from those tokens, so one highlight follows the theme.

### Patch Changes

- 39fa848: `Textarea` fits its field: its padding and border count inside its width, as an `Input`'s do, so it no longer runs 22 pixels past the fields beside it.

## 0.5.0

### Minor Changes

- fac720a: Form controls behave alike when read-only, invalid or described:
  
  - `Textarea` sits on a sunken background when `readOnly`, as `Input` does.
  - `Checkbox` takes `error`, and shows the message for a failed `required` once a `Form` validates it, as `RadioGroup` does.
  - A `Radio`'s `description` is attached to it with `aria-describedby`, so a screen reader reads it after the label.
  - A `Field` with `messages` shows an error a `Form` holds for it, such as one from the server, where it showed nothing.
  
  **Breaking:** a read-only `Select` no longer opens, as a read-only `DatePicker` does not; it shows its value and stays focusable. The default file rejection messages end with a period, as Ivy's other error text does ("plan.pdf must be a PNG."), so code that adds its own period or matches the old text needs updating. `DropZone`'s announcement adds a period only to a reason that has none.
- fac720a: Layout components behave as their docs say:
  
  - The phone tab bar reads a tab's count after its name, "Inbox 3", as the bar and the sidebar do. It was drawn inside the icon, which assistive technology skips.
  - A `StackPage` renders beside the shell, wherever it is opened from, so one inside a `ThemeScope`, a `PortalContainer` or a popup covers the shell instead of being pinned and hidden with it. It keeps the theme of the `ThemeScope` it was opened from.
  - `Disclosure`'s summary tints on press as it does on hover.
  - `Card`'s `bleed` goes by the width of the `AppShell` it is in, as the shell lays itself out, and by the window's width outside a shell.
  - AppShell's header navigation keeps the current destination in view and fades an end while there is more beyond it, as a row of chips does.
  - `NavSection`, `ShellBrand`, SplitView's `collapsed`, `defaultCollapsed`, `onCollapsedChange` and `onSizeChange`, `CardLink`'s `href`, the `children` of `CardBody` and `CardFooter`, and `AccordionItem`'s `disabled` have descriptions.
  
  **Breaking:** outside a full-height `AppShell`, a `StackPage` renders where it is, as an ordinary page, rather than at the end of the body, where it covered nothing. Render it in place of the page it would have covered.
- fac720a: Menus, overlays and tables export what an app needs to type and style its own parts:
  
  - `MenuLinkItem` goes through the nearest `LinkProvider`, as every other link Ivy draws does, so the app's router handles it, and takes its own `renderLink` for one link that differs. It closes the menu when chosen; `closeOnClick={false}` keeps it open.
  - New prop types: `MenuGroupProps`, `MenuSeparatorProps`, `TooltipProviderProps`, `DialogCloseProps`, `TableHeaderProps`, `TableBodyProps` and `TableFooterProps`. `AvatarSize` is exported. `MenuGroup` and `MenuSeparator` pass their other props to the Base UI part beneath them.
  - `focusRing` is Ivy's focus ring as a StyleX style, for an app's own focusable elements: `stylex.props(styles.row, focusRing)`.
  - `iconCategories` lists each icon once: `iconPrinter` is only in Actions and `iconLightbulb` only in Status.
  - `Menu`, `MenuRadioItem`, `MenuGroup`, `MenuSeparator`, `MenuSubmenu`, `Sheet`, `Popover`, `ToastOptions`, `Toaster` and `Command` document the props and methods that had no description.
  
  **Breaking:** `MenuLinkItem` no longer takes `render`; the `LinkProvider` draws it, or its own `renderLink`. `PrivacyToggleProps` no longer lists `renderLink`, which the toggle never used, and now takes the props of a button-shaped `IconButton`.
- fac720a: Read-only controls look and behave alike, and the date pickers can open on a chosen month:
  
  - `Checkbox`, `Radio` and `Switch` sit on the sunken box of a read-only `Input` when `readOnly`, with the mark in the text color, where they looked editable.
  - `DatePicker` and `DateRangePicker` take `defaultMonth`, the month the calendar shows when it opens, as `Calendar` does.
  - A read-only `MonthPicker`'s button sits on the same sunken box.
  - A file that fails to upload says "Could not upload." by default, with a period as Ivy's other error text has, and `useFileQueue` announces a reason of the app's own with a period when it has none.
  
  **Breaking:** a read-only `Combobox`, `Autocomplete` or `MonthPicker` no longer opens, as a read-only `Select` or `DatePicker` does not; it shows its value and stays focusable. A read-only `Combobox` or `Autocomplete` hides its clear button, and a read-only multiple `Combobox` its chips' remove buttons. Code that matches the old "Could not upload" text needs updating.

### Patch Changes

- fac720a: Calendar, RangeCalendar and MonthCalendar hydrate when the server's date or time zone differs from the browser's. They read today through `useSyncExternalStore`, so a server and the render that hydrates its page both leave today unknown and mark no date; the browser's today follows right after hydrating. A calendar with no value and no `defaultMonth`, or a MonthCalendar with no value and no `defaultYear`, renders hidden on the server and opens on today's month or year once it hydrates. A client-only app sees today on the first render, as before. AppShell's header navigation no longer runs under the actions when the bar is too narrow for every item: it narrows and scrolls sideways with no scrollbar, and a mouse drags it.
- fac720a: Inside a `Field`, Combobox's open button is named "Show options" rather than by the field's label, so a screen reader tells it apart from the input. A disabled `Combobox` or `Autocomplete` hides its clear button, as a disabled `SearchField` does. A finished upload in `useFileQueue` is announced as a sentence, "plan.pdf uploaded.", like Ivy's other announcements.
- fac720a: `DateRangePicker` writes its range with plain spaces around the dash in every runtime. Node's ICU wrote thin spaces where browsers write plain ones, so a range rendered on a server did not match once the page hydrated.

## 0.4.1

No changes in this release.

## 0.4.0

### Minor Changes

- 67a2354: **Breaking:** `onConfirm` on `AlertDialog` and `useConfirm`, and `onSave` on `InlineEdit`, are typed `() => void | Promise<void>` instead of `() => unknown`. The dialog waits for the promise, so a callback that resolves to a value now says so with `async () => { await … }`. A file whose upload fails now reads "Could not upload". `iconCategories` keeps its category names in its type, and `CommandPaletteControls`, `PrivacyControls`, `FileCheck` and `FileDialog` are exported.

## 0.3.0

### Minor Changes

- ae26309: Autocomplete takes `clearLabel` to name its clear button for what it clears, as `SearchField` does, and `listLabel` to name its suggestion list. The clear button keeps "Clear" by default.
- 34ae394: `useDragScroll` is exported: a mouse drags any sideways scroller as a finger swipes it, as Rail and ChipGroup already do, and the release that ends a drag is no click.
- 1f95d31: Rail takes `busy`, which marks its list `aria-busy` while placeholders stand in for items that are still loading.
- d90045f: Slider takes `cuts`: values where its track breaks with a small gap, such as the boundaries between a video's chapters. The gaps show whatever lies behind the slider, and the thumbs and marks stay whole.
- 58628d3: A layer a `StackPage` covers is `aria-hidden` as well as inert, for assistive technology that does not yet treat inert content as gone; uncovering it restores its own `aria-hidden`.

### Patch Changes

- 66ae874: A pressable ListRow keeps its title and badges apart in its button's text, so a `pressLabel` that holds them, as WCAG 2.5.3 asks, matches what the row shows.
- 6b66ce7: Rail's previous and next controls page by items: next brings the first item cut off at the far edge to the start, and previous fills the row with the items before the first one shown, so no item is left cut at the start.
- ffe4d4e: StackPage leaves focus with content that took it as the page opened, such as a field or a player, rather than moving it to the page.
- b10ef5e: A file whose upload is canceled now reads "Upload canceled", in American spelling like the rest of the interface.

## 0.2.0

### Minor Changes

- 209e636: Add components for files, progress, finding and page structure:
  - `FileInput`, `FileTrigger`, `DropZone`, `FileList` and `FileRow`, with `useDropZone`, `useFileQueue`, `useFileDialog` and the file rules in `checkFiles` and `describeRules`.
  - `StageStepper` and `NextAction`.
  - `Pagination`, with `usePagination` and `pageRange`.
  - `CommandPalette` and `CommandProvider`, with `useShortcut`, `formatShortcut` and `ariaShortcut`.
  - `FilterBar`, with `useFilterState`, `matchesFilters` and filters kept in the URL by `filtersToSearchParams` and `filtersFromSearchParams`.
  - `Link`, `LinkProvider`, `Separator`, `Section`, `Card` and its parts, and `Image` with `useImageStatus`.
  - `SplitView` and `useSplitView`, for a list beside the detail of its chosen item.
  - `Masked`, `PrivacyProvider`, `PrivacyToggle`, `useMasked` and `usePrivacy`, which replace a hidden value rather than blur it.
  - `ListRow` takes `current` to mark the open item.

  **Breaking:** an option's `icon` is now `IconDefinition | ReactNode`. Code that rendered it directly as a node fails the type check; draw it with the new `optionIcon(option.icon)`.

## 0.1.1

### Patch Changes

- 0bb09b2: Ship `kotlin/IvyTokens.kt`: both themes' colors, the type ramp, radii and spacing for apps written in Kotlin with Compose.

## 0.1.0

### Minor Changes

- First release.
