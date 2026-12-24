---
"@dxnter/charts": minor
---

`ChartFrame` now accepts an optional `getTable` function in place of `table`. Pass `getTable={() => buildTable(readings)}` to build rows only while “View as table” is open. Trend, series, bar and scatter charts use this to avoid formatting every row on each pointer or keyboard move.

Charts leave the data summary out of the accessible description while loading, empty or showing an error. An empty trend no longer passes invalid dates to a custom time formatter.
