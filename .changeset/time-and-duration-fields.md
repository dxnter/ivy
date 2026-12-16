---
"@dxnter/ui": minor
---

Add `TimeField` and `DurationField`, fields typed into segments. `TimeField` takes a time of day as a 24-hour `"HH:MM"` string, with hour and minute segments and, on a 12-hour clock, an AM/PM segment; `hourCycle` defaults to the locale's, `step` sets how far the arrow keys move the minutes, and `min` and `max` mark a time outside them as invalid. `DurationField` takes an ISO 8601 duration such as `"PT1H30M"`, with a segment for each of the `units` hours, minutes and seconds, each followed by its unit name from `Intl.NumberFormat`; the arrow keys roll over into the next unit and stop at zero. Typing fills a segment and moves to the next once no further digit could fit, and each segment is a spin button for assistive technology. `parseDuration` and `formatDuration` convert between such strings and seconds.
