---
"@dxnter/ui": minor
---

SplitView no longer stops the page from scrolling under the pointer. A pane now holds a scroll back from the page only while it has more to show than fits. Before, a view without a fixed height, or a short pane in one with a fixed height, kept the page still while the pointer was over either pane.

SplitView takes a `gap`: space between the panes while they are side by side, half on each side of the splitter's line, so the detail's content no longer runs up to the line. It defaults to 0, which keeps the current layout.
