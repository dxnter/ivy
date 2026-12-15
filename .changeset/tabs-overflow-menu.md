---
"@dxnter/ui": minor
---

Add `overflow` to `Tabs`. `scroll`, the default, keeps today's sideways scrolling. `menu` keeps the tabs that fit in the row and folds the rest, from the end, into a More menu, measured before paint and on every resize. A tab chosen from the menu opens as a click on it would, and the trigger takes the open tab's style and name. The arrow keys move from the last tab that fits to the trigger and back.
