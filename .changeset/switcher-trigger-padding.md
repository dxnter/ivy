---
"@dxnter/ui": patch
---

`AppSwitcher`'s trigger keeps the Button's side padding on a wide screen. Its phone style set the padding to `null` at rest, which removed the Button's own.
