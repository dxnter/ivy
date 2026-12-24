---
"@dxnter/ui": patch
---

`AlertDialog` no longer confirms a typed action when Enter accepts a character from an input method. Escape during composition leaves the text in `SearchField` intact.

`NumberField` respects its minimum on Page Down when no maximum is set. Touch gestures on a `Slider` respect the surrounding field's disabled state and the minimum distance between range thumbs. A slider no longer commits a rejected position between marks.
