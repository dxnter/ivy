---
"@dxnter/ui": patch
---

`DateRangePicker` writes its range with plain spaces around the dash in every runtime. Node's ICU wrote thin spaces where browsers write plain ones, so a range rendered on a server did not match once the page hydrated.
