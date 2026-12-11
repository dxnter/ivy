---
"@dxnter/ui": minor
---

Date controls are named by the text they show, so voice control finds them by what is on screen (WCAG 2.5.3). The trigger of `DatePicker` and `DateRangePicker` is named by its `Field` label, or `aria-label`, followed by the date it shows, as "Due date Dec 18, 2026", where the date was a description. A month in `MonthCalendar` and `MonthPicker` is named "Dec 2026", the short name it shows followed by the year, rather than "December 2026"; with `describeMonth`, the note follows the name, as "Mar, 23 entries, 2026".
