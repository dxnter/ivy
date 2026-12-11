---
"@dxnter/ui": patch
---

A mouse drag on a `Rail`, or any row using `useDragScroll` with `snap`, follows the pointer again when it starts while the last drag is still settling. The settling's wait for the scroll to end was left in place, and since the browser ends a scroll after each move a drag makes, it turned snapping back on mid-drag: the row jumped a whole item at a time, so identical items seemed to stand still while their captions changed.
