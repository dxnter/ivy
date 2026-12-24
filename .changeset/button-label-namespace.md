---
"@dxnter/config": patch
---

`ivy/button-label` now checks `UI.Button` when you import `* as UI` from `@dxnter/ui`. It also recognizes `UI.Badge`, `UI.Kbd` and `UI.ShortcutKeys` beside a label. If the rule flags a row with several parts, use `Pressable` and lay them out with `xstyle`.
