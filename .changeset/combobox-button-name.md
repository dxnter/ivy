---
"@dxnter/ui": patch
---

Inside a `Field`, Combobox's open button is named "Show options" rather than by the field's label, so a screen reader tells it apart from the input. A disabled `Combobox` or `Autocomplete` hides its clear button, as a disabled `SearchField` does. A finished upload in `useFileQueue` is announced as a sentence, "plan.pdf uploaded.", like Ivy's other announcements.
