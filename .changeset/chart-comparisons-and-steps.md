---
"@dxnter/charts": minor
---

Add four chart options for reading what changed:

- `TrendChart` takes `since`, such as `{ at: lastVisit }`, to raise what is new since a time. The line, spread and period before are muted up to it and drawn at full strength after it, and the time axis marks it with "You were here" and its date, or `since.label` in place of "You were here". It is separate from `annotationsSince` and works with `forecast`.
- `BarChart` takes `previous`, the key of each datum's value for the period before, drawn as a dashed outline beside each bar, and `previousLabel` to name it. The readout compares the two, such as "up 12% from $7,710". A stacked chart compares with each stack's total; grouped series leave it out. `future` draws the last categories, such as the rest of a month, as stubs on the baseline that read "Still to come".
- `TrendComparison` takes `labels="end"` to write each series' name at the right end of its line, nudged apart with leaders where names would touch. Where the names do not fit, as on a phone, they go in the key instead.
- `SeriesChart` takes `curve="step"` for a value that holds and then jumps, such as a price. Each value holds from its point until the next, and the pointer reads the value whose flat run it is over.

`Legend` keys take a new `outline` mark, and `ChartFrame`'s `legend` may be a function of the plot's width.
