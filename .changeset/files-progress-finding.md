---
"@dxnter/ui": minor
---

Add components for files, progress, finding and page structure:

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
