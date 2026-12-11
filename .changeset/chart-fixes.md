---
"@dxnter/charts": minor
---

`SeriesChart` and `BarChart` take `xLabel`, which heads the first column of "View as table" in place of the raw `x` key, and defaults to "Category". `TrendChart` and `TrendComparison` stretch the scale to hold `threshold`, so a level above every reading shows instead of dropping out. `CalendarHeatmap` hands `formatDate` noon of each day in the reader's time zone rather than midnight UTC, so a formatter with no `timeZone` writes the right day west of Greenwich and far east of it; drop `timeZone: "UTC"` from a formatter written for the old behavior. The doc comments of `TrendSeries`, `TrendAnnotation` and `TrendComparisonProps.series` are written, and `formatNumber`'s says which charts default to it.
