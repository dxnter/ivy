---
"@dxnter/ui": minor
---

`Page` is the body of a screen inside an `AppShell`, whose main area has no padding of its own. It gives the content a gutter of 16px on a phone and 32px from 600px up, never less than the device's safe area, and room between the blocks it stacks. It measures its own width, so it lays out the same beside a sidebar or in a split view. `width` is `full` by default; `wide` stops the content at 1200px and `narrow` at 720px, both starting at the gutter.
