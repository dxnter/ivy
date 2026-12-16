---
"@dxnter/ui": minor
---

Add `Tree`, a hierarchy such as folders and files that a person opens level by level, with indent guides, an icon and a count on each row, type-ahead and the full tree keyboard. `selectionMode` selects one node or gives each row a checkbox, where checking a parent checks the nodes under it and a partly checked parent shows mixed. `getChildren` loads a node's children the first time it opens, with a loading row and an error row that tries again.
