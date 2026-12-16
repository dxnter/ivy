---
"@dxnter/ui": minor
---

Add `SortableList`, a `List` a person puts in their own order. Each row's grip moves it: drag it with a mouse, hold it and drag on a touch screen, or press Space, move it with the arrow keys and press Space again. A polite live region announces every pick-up, move and drop, the held row is drawn raised while the rows it passes slide aside, and a held row near the edge of its scrolling container scrolls it. `onReorder` is called with the items in their new order and the move that made it. `@dxnter/ui` now depends on `@dnd-kit/core` and `@dnd-kit/sortable`.
