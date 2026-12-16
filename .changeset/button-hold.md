---
"@dxnter/ui": minor
---

`Button` and `IconButton` take `hold`, a press and hold that confirms a destructive action without a dialog. A fill crosses the button while a pointer, Space or Enter holds it, and `onClick` runs once it is full, after 1.2 seconds or the milliseconds given. Letting go early cancels. A tap shows a hint such as "Hold to delete", which also describes the button to assistive technology. A disabled or loading button does not hold.
