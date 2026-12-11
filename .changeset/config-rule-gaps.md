---
"@dxnter/config": patch
---

The interface rules catch what they missed and stop flagging what is right. `ivy/color-literal` passes a link target or id spelled in hex letters, such as `#add`, an order number such as `#1042`, a selector such as `#add-row`, an SVG reference such as `url(#fade)`, and prose such as "Pick a color(s)"; a hex of letters only or digits only still counts when it is a gray, sits among other CSS or is the value of a color property, and a color function counts only when it opens onto a color's value. `ivy/could-not` flags a failure that starts with "Failed to", a passive with a common irregular participle such as "could not be sent" or "could not be found", and a title ending in "failed!". `ivy/transition-all` checks every entry of a comma-separated transition, so `"opacity 150ms, all 300ms"` is flagged. Each rule's documentation link opens its page on the docs site.
