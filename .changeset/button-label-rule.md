---
"@dxnter/config": minor
---

A new rule, `ivy/button-label`, flags a `Button` that holds two or more parts, such as a time beside a message, and points to `Pressable`. A `Button` keeps one label on one line and never shrinks, so such parts ran past its edge and widened the page. Text, a self-closing mark such as a logo or trailing icon, and a `Badge`, `Kbd` or `ShortcutKeys` are not parts.

**Breaking:** `recommended` turns the rule on as an error, so an app on that preset sees new findings where a `Button` holds several parts. Move each to `Pressable` and lay the parts out with its `xstyle`, or suppress the line with the reason it stays a `Button`. `base` is unchanged.
