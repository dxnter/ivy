---
"@dxnter/ui": minor
---

**Breaking:** `onConfirm` on `AlertDialog` and `useConfirm`, and `onSave` on `InlineEdit`, are typed `() => void | Promise<void>` instead of `() => unknown`. The dialog waits for the promise, so a callback that resolves to a value now says so with `async () => { await … }`. A file whose upload fails now reads "Could not upload". `iconCategories` keeps its category names in its type, and `CommandPaletteControls`, `PrivacyControls`, `FileCheck` and `FileDialog` are exported.
