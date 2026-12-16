---
"@dxnter/ui": minor
---

`ListRow` takes `swipeActions`, actions a swipe across the row reveals on a touch screen: `leading` from the start edge and `trailing` from the end. A short swipe leaves them open to tap, a full swipe runs the first of that side, and anything less springs back, at once under reduced motion. A swipe that starts vertically scrolls the page, and a touch at the screen's edge is left to the browser's swipe back. The row also draws a menu button with the same actions, destructive ones last, so a mouse, a keyboard and a screen reader reach each one; `actionsLabel` names it when the title is not text. `tone: "danger"` draws an action in the danger color. The types are exported as `ListRowAction` and `ListRowSwipeActions`.
