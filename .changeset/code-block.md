---
"@dxnter/ui": minor
---

Code gets Ivy's own colors and frame:

- `CodeBlock` shows a block of code on the sunken surface in the mono face, with a button that copies it. `title` names the file in a bar above it, with an icon for its `language`; `copyable={false}` drops the button.
- Six syntax tokens, `syntaxKeyword`, `syntaxString`, `syntaxFunction`, `syntaxConstant`, `syntaxType` and `syntaxProperty`, color code by role in light and dark. Each is solved to 5:1 on the sunken surface in light and 7:1 in dark. Compose apps get them in `IvyTokens.kt`.
- `syntaxTheme`, from `@dxnter/ui/syntax-theme`, is a TextMate theme for Shiki and other highlighters that colors code from those tokens, so one highlight follows the theme.
