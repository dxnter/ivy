---
"@dxnter/charts": minor
---

Add `forecast` to `TrendChart`. Points after `forecast.from` draw as a dashed run of the line from the last reading, inside `band` where one is given, which then reads as the forecast's uncertainty. The key and the readout name forecast values "Forecast", or `forecast.label`, the table gives them a column of their own, and the resting reading stays on the latest real one.
