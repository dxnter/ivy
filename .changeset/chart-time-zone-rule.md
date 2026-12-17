---
"@dxnter/config": minor
---

**Breaking:** `recommended` adds `ivy/chart-time-zone`, so an app with charts of times sees new findings on upgrade. It flags a `TrendChart`, `TrendComparison` or `SmallMultiples` from `@dxnter/charts` with no `timeZone`. On a page rendered on a server or at build, such a chart writes its times in UTC and rewrites them in the reader's zone once the page hydrates.

To migrate, pass `timeZone` to each chart the rule flags: `"UTC"` for times that belong to no place, a fixed zone such as `"Europe/Berlin"` for times of one place, or a zone the server knows, such as one stored with the account. A chart that spreads props, or whose own `formatTime` (and `formatTick`, on the trend charts) write every time it shows, is not flagged.
