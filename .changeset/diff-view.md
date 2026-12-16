---
"@dxnter/ui": minor
---

Add `DiffView`, the differences between two texts line by line, with the changed words inside a changed line marked. It takes `before` and `after` and works out the changes itself. `layout="split"` shows the two sides next to each other and falls back to unified in a container under 560px wide. Unchanged lines beyond `context` fold into a row that shows them when pressed, under the hunk header of the next change. `highlight` colors each side with Shiki's `codeToTokens` and `syntaxTheme`.
