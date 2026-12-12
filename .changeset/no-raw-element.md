---
"@dxnter/config": minor
---

A new rule, `ivy/no-raw-element`, flags a JSX element that `@dxnter/ui` has a component for, such as `<button>`, `<a>` or `<input type="checkbox">`, and names the component to use. A hidden input is allowed.

**Breaking:** `recommended` turns the rule on as an error, so an app on that preset sees new findings where it writes those elements. Replace each with the component the message names, or suppress the line with the reason it stays an element. `base` is unchanged.
