---
"@dxnter/ui": minor
---

`FilterBar` takes `displayOptions`, a Display button for how the records are shown rather than which ones: a select for grouping, a select and an ascending or descending choice for ordering, and a toggle chip for each property a record shows. It opens a popover, or a sheet from the bottom on a phone. The page holds the display through `display` and `onDisplayChange`, as the new `DisplayState` type; `displayOptions.initial` is the display Reset returns to, and the button shows a dot while the display differs from it.
