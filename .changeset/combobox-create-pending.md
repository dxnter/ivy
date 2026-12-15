---
"@dxnter/ui": minor
---

`Combobox`'s create row reads Create “…” by default, in place of Add "…", and shows a spinner while the promise `onCreate` returns is pending, with the list kept open on the typed text and the field still usable. A rejection is shown above the list in the Error's message, or "Could not create “…”. Try again.", until the typed text changes. In single mode, the created option now fills the field and the list closes; before, the list closed at once and the field was emptied. `onCreate` may return nothing, so an `async` function that only saves type-checks.
