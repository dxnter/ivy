---
"@dxnter/charts": minor
---

Add three charts. `BoxPlot` compares how raw samples spread across many groups: each group's row has a box from the first quartile to the third, a median line, whiskers reaching `whiskers` box lengths (1.5 by default) and the samples past them as dots, and the readout gives each group's count, min, quartiles, max and outliers. `SlopeChart` draws each item's value at two moments as a line between two named axes, with labels at both ends moved apart where they would touch; `emphasis` draws the largest change, a named item or none strong, and `tone` colors lines by direction and dashes the falls. `RangeHistogram` puts a two-thumb `Slider` under the samples' own histogram, draws the bars inside the range in full and the rest muted, and counts what the range keeps, such as "451 of 1,032 orders", with `min`, `max` and `step` derived from the samples unless given.
