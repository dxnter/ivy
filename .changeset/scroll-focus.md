---
"@dxnter/ui": patch
---

Boxes that scroll sideways take keyboard focus, so they can be scrolled without a pointer (WCAG 2.1.1). `CodeBlock`'s code takes focus, with the focus ring inside its frame. A `Rail` that overflows and holds nothing focusable, such as a row of plain cards, takes focus itself; a rail of links or buttons is reached through them, as before.
