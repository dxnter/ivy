---
"@dxnter/charts": minor
"@dxnter/ui": minor
---

Add `LaneChart` to `@dxnter/charts`: bars on a time axis, one lane per row, for a project plan, bookings by room or person, a day of events, or the spans of a request. Times are ISO local dates and date-times, where a date as an end includes its whole day, or numbers of milliseconds on a round linear axis. The axis picks hours, days, weeks or months to fit its width. Overlapping items in a lane stack in rows. Work with `progress` is drawn planned and done, `kind: "milestone"` draws a diamond, `links` draw elbow connectors from one item to the item that waits on it, and `now` draws the current time. Each item's name sits inside its bar, beside it, or in the readout when neither fits. Below 480px each lane's label moves above its items. The arrow keys, Home and End move between items, the readout and each item's accessible name give its times, length, progress and dependencies, and "View as table" lists every item.

`@dxnter/ui` now exports the time scale `EventCalendar` uses: `parseMoment` and the `Moment` type for wall-clock local times as minutes, `utcOfMoment` to format one, `timeScale` and `TimeScale` to map a span to pixels, `layoutLanes` with `Interval` and `LanePlacement` to stack overlapping intervals, and `weekStartOf` for a locale's first day of the week.
