# @dxnter/ui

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
