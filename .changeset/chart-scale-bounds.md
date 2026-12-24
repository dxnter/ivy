---
"@dxnter/charts": patch
---

SeriesChart, BarChart, ScatterChart and Sparkline now find the ends of large data sets without overflowing the call stack. Linear axes keep tick marks distinct and cover every reading, including values just beyond a round mark. Sparkline keeps zero between opposite finite extremes in both line and bar charts.
