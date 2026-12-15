# @dxnter/charts

## 0.16.1

### Patch Changes

- Updated `@dxnter/ui` to 0.16.1.

## 0.16.0

### Patch Changes

- Updated `@dxnter/ui` to 0.16.0.

## 0.15.0

### Patch Changes

- Updated `@dxnter/ui` to 0.15.0.

## 0.14.1

### Patch Changes

- 4aa6ece: A chart's "View as table" now builds its rows only once it is opened, and removes them when it is closed. A chart that refreshes no longer rebuilds every row of a table nobody opened, which kept dashboards that refresh every few seconds busy and held memory. The browser's find now reaches a table's readings only while it is open.
- Updated `@dxnter/ui` to 0.14.1.

## 0.14.0

### Patch Changes

- Updated `@dxnter/ui` to 0.14.0.

## 0.13.0

### Patch Changes

- Updated `@dxnter/ui` to 0.13.0.

## 0.12.3

### Patch Changes

- Updated `@dxnter/ui` to 0.12.3.

## 0.12.2

### Patch Changes

- Updated `@dxnter/ui` to 0.12.2.

## 0.12.1

### Patch Changes

- Updated `@dxnter/ui` to 0.12.1.

## 0.12.0

### Minor Changes

- d9b2ae6: Bound scale calculations for equal, invalid and extreme domains. Keep text for ranges without positive log readings. Stack positive and negative bars separately. Trend tables include prior values, spreads and timed events when supplied. The event list locates between-sample events without inventing readings. Signed labels omit a sign for rounded zero and nonfinite values.
- d9b2ae6: Add `Heatmap` for two categorical axes and `Histogram` for equal-width intervals. The final interval includes its upper edge. The target compares individual samples. `Sparkline variant="bar"` draws equally spaced counts from zero. Change labels in compact charts use `Delta` with optional direction and explicit sentiment.
- d9b2ae6: `CountStrip` treats explicit `null` as missing and omitted categories as zero. Use a numeric zero for a known count of none. `CalendarHeatmap` computes totals and colors within the requested range and displays observed zeros. Set `state="empty"` explicitly to hide an all-zero calendar.

### Patch Changes

- Updated `@dxnter/ui` to 0.12.0.

## 0.11.0

### Patch Changes

- Updated `@dxnter/ui` to 0.11.0.

## 0.10.0

### Patch Changes

- Updated `@dxnter/ui` to 0.10.0.

## 0.9.0

### Patch Changes

- Updated `@dxnter/ui` to 0.9.0.

## 0.8.2

### Patch Changes

- Updated `@dxnter/ui` to 0.8.2.

## 0.8.1

### Patch Changes

- Updated `@dxnter/ui` to 0.8.1.

## 0.8.0

### Patch Changes

- Updated `@dxnter/ui` to 0.8.0.

## 0.7.0

### Patch Changes

- Updated `@dxnter/ui` to 0.7.0.

## 0.6.0

### Patch Changes

- Updated `@dxnter/ui` to 0.6.0.

## 0.5.0

### Minor Changes

- fac720a: `SeriesChart` and `BarChart` take `xLabel`, which heads the first column of "View as table" in place of the raw `x` key, and defaults to "Category". `TrendChart` and `TrendComparison` stretch the scale to hold `threshold`, so a level above every reading shows instead of dropping out. `CalendarHeatmap` hands `formatDate` noon of each day in the reader's time zone rather than midnight UTC, so a formatter with no `timeZone` writes the right day west of Greenwich and far east of it; drop `timeZone: "UTC"` from a formatter written for the old behavior. The doc comments of `TrendSeries`, `TrendAnnotation` and `TrendComparisonProps.series` are written, and `formatNumber`'s says which charts default to it.

### Patch Changes

- Updated `@dxnter/ui` to 0.5.0.

## 0.4.1

### Patch Changes

- Updated `@dxnter/ui` to 0.4.1.

## 0.4.0

### Patch Changes

- Updated `@dxnter/ui` to 0.4.0.

## 0.3.0

### Patch Changes

- ead3a52: A TrendChart's description reads in whole sentences: one line opens with "Line.", and the period before is named as its `previousLabel` is written ("Last week is drawn as a dashed line.") rather than after a "the" that doubled a label's own article. Marks are counted after their `annotationKey`, as written ("Releases, last day: 3 marks."), so a key with a qualifier no longer splits the sentence.
- Updated `@dxnter/ui` to 0.3.0.

## 0.2.0

### Patch Changes

- Updated `@dxnter/ui` to 0.2.0.

## 0.1.1

### Patch Changes

- Updated `@dxnter/ui` to 0.1.1.

## 0.1.0

### Minor Changes

- First release.

### Patch Changes

- Updated `@dxnter/ui` to 0.1.0.
