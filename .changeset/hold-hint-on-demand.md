---
"@dxnter/ui": minor
---

Button no longer imports Tooltip. The hint a `hold` button shows after a tap loads on demand, once the page is idle or on the button's first press, focus or key, so an app that draws a Button ships about 25 KiB less gzipped JavaScript. The hint looks and behaves as before. The button's markup no longer carries the `id` and `data-base-ui-tooltip-trigger` attributes Base UI's tooltip trigger added.
