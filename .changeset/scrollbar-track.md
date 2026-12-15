---
"@dxnter/ui": patch
---

`base.css` keeps the page width steady with `overflow-y: scroll` on the document instead of `scrollbar-gutter: stable`. Where scrollbars are always shown, a short page now shows an empty scrollbar track at the window's edge instead of a blank strip that full-width bars, such as `AppShell`'s top bar, stopped short of. Overlay scrollbars still take no space.
