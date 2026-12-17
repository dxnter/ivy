---
"@dxnter/charts": minor
---

Charts render the same on the server and in the browser, so a prerendered page hydrates without a mismatch and without the chart moving.

- Every chart that writes numbers or dates takes `locale`. TrendChart, TrendComparison and SmallMultiples also take `timeZone`. Without `locale`, a chart writes in the language of whatever renders it, the server's and then the reader's; without `timeZone`, it writes times in UTC until it hydrates and then in the reader's zone. Pass both to keep the text the same throughout.
- A chart's legend, caption and height are reserved before it is measured, so the plot no longer pushes what follows it down when it hydrates.
- ChartFrame takes `breakpoints`, the widths at which a chart's layout changes, and `heightRule`, a CSS height for the frame before it is measured, for charts built on it.

An app that prerenders charts passes `locale` and, for charts of times, `timeZone`.
