---
"@dxnter/ui": patch
---

Forms now omit values from DatePicker, DateRangePicker, TimeField and DurationField when disabled directly or through a Field. Read-only controls still submit their values.

When a date or month picker opens in a sheet, focus starts on the active day or month so you can navigate with the arrow keys immediately.
