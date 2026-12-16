---
"@dxnter/ui": minor
---

Add `JsonTree`, a JSON value as a tree a person opens level by level, with each row reading `key: value` in Geist Mono, strings, numbers, booleans and null colored apart and each object or array counting its keys or items. A search field narrows it to matching keys and values in bold and opens the levels above them, and a selected row's path, such as `order.items[2].sku`, or its value as JSON can be copied from the line under the tree. Long strings wrap on a press, and an object or array past 100 entries shows the first 100 and a "Show N more" row. `defaultExpandDepth` sets how many levels start open.

`Tree` takes `onAction`, called when a row is pressed with a click, Enter or Space, and `renderLabel`, which draws a node's label in place of its `label` text while type-ahead keeps matching `label`.
