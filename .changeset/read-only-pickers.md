---
"@dxnter/ui": minor
---

Read-only controls look and behave alike, and the date pickers can open on a chosen month:

- `Checkbox`, `Radio` and `Switch` sit on the sunken box of a read-only `Input` when `readOnly`, with the mark in the text color, where they looked editable.
- `DatePicker` and `DateRangePicker` take `defaultMonth`, the month the calendar shows when it opens, as `Calendar` does.
- A read-only `MonthPicker`'s button sits on the same sunken box.
- A file that fails to upload says "Could not upload." by default, with a period as Ivy's other error text has, and `useFileQueue` announces a reason of the app's own with a period when it has none.

**Breaking:** a read-only `Combobox`, `Autocomplete` or `MonthPicker` no longer opens, as a read-only `Select` or `DatePicker` does not; it shows its value and stays focusable. A read-only `Combobox` or `Autocomplete` hides its clear button, and a read-only multiple `Combobox` its chips' remove buttons. Code that matches the old "Could not upload" text needs updating.
