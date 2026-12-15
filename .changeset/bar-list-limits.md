---
"@dxnter/charts": minor
---

Add a per-item `limit` to `BarList`. A row with a limit measures against it and writes its value as "value of limit". From `nearLimit` of the limit, 80% by default, the bar and value take the warning tone; past it they take the danger tone, and the overage runs on past a tick at the limit so it shows by length and not by color alone.
