---
"@dxnter/charts": patch
---

A TrendChart's description reads in whole sentences: one line opens with "Line.", and the period before is named as its `previousLabel` is written ("Last week is drawn as a dashed line.") rather than after a "the" that doubled a label's own article. Marks are counted after their `annotationKey`, as written ("Releases, last day: 3 marks."), so a key with a qualifier no longer splits the sentence.
