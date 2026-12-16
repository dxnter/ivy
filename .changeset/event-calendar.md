---
"@dxnter/ui": minor
---

Add `EventCalendar`, a calendar of events by day, week or month. A week or a day is a time grid between `startHour` and `endHour`, with timed events at their hours, overlapping events side by side, all-day events in a band above and a line across today at `now`. A month is a grid of days with up to `maxEventsPerDay` lines and a "+N more" list. Events take local date-times such as `"2026-12-14T09:30"`, with no time zone. With `onSlotSelect`, a click, a drag or Enter on empty time selects a range snapped to `step` minutes. The caller holds `date` and `view`; the header pages with `onDateChange` and can be hidden. Under 640px wide, a week shows one day under a strip of the week's days, and a month shows dots and lists the shown date's events below.
