---
"@dxnter/ui": minor
---

**Breaking:** `Switch` now draws its track at the end of the row, after its label and description, centered on the text, so a list of switches lines up with a `SettingRow` holding any other control. Clicking the label still toggles it.

To migrate, no code change is needed. A `Switch` now fills the width of its container with its track at the far end, so check any place it sits in a wide container but should hug its label, and give it a width with `xstyle`.
