# @dxnter/ui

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
