---
"@dxnter/charts": patch
---

A chart's "View as table" now builds its rows only once it is opened, and removes them when it is closed. A chart that refreshes no longer rebuilds every row of a table nobody opened, which kept dashboards that refresh every few seconds busy and held memory. The browser's find now reaches a table's readings only while it is open.
