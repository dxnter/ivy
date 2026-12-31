# @dxnter/charts

## 0.25.0

### Patch Changes

- Updated `@dxnter/ui` to 0.25.0.

## 0.24.0

### Patch Changes

- Updated `@dxnter/ui` to 0.24.0.

## 0.23.1

### Patch Changes

- Updated `@dxnter/ui` to 0.23.1.

## 0.23.0

### Minor Changes

- c904908: `ChartFrame` now accepts an optional `getTable` function in place of `table`. Pass `getTable={() => buildTable(readings)}` to build rows only while “View as table” is open. Trend, series, bar and scatter charts use this to avoid formatting every row on each pointer or keyboard move.

  Charts leave the data summary out of the accessible description while loading, empty or showing an error. An empty trend no longer passes invalid dates to a custom time formatter.

### Patch Changes

- c904908: SeriesChart, BarChart, ScatterChart and Sparkline now find the ends of large data sets without overflowing the call stack. Linear axes keep tick marks distinct and cover every reading, including values just beyond a round mark. Sparkline keeps zero between opposite finite extremes in both line and bar charts.
- Updated `@dxnter/ui` to 0.23.0.

## 0.22.1

### Patch Changes

- Updated `@dxnter/ui` to 0.22.1.

## 0.22.0

### Patch Changes

- Updated `@dxnter/ui` to 0.22.0.

## 0.21.2

### Patch Changes

- Updated `@dxnter/ui` to 0.21.2.

## 0.21.1

### Patch Changes

- f069ac3: Each package now includes its `CHANGELOG.md`, so `node_modules/@dxnter/<package>/CHANGELOG.md` lists what changed in every version, as the `adopt-dxnter-config` skill expects when it upgrades an app.
- Updated `@dxnter/ui` to 0.21.1.

## 0.21.0

### Minor Changes

- 80a311f: LaneChart, StatusHistory and CalendarHeatmap draw their final height and caption in the first frame of a page rendered on a server or at build, so nothing below them moves and no words change when the page hydrates.
  
  - LaneChart holds the height it will have at every width, where it used to hold the height at its narrowest unstacked width and could gain or lose a row once measured. Items now share a row where their exact positions do not overlap, rather than their positions rounded to whole pixels, so at a few widths two items that overlapped by less than a pixel take separate rows.
  - StatusHistory and CalendarHeatmap write the caption that says how many days or weeks fit from the first frame, where it used to stay hidden until the chart was measured.
  - ChartFrame's `breakpoints` also takes a function that returns them, which the frame calls only until the plot is measured, for a chart where finding them takes work. A caption now shows before the plot is measured, so a chart built on ChartFrame whose caption counts what fits passes a breakpoint at every width where that count changes.
- 80a311f: Charts render the same on the server and in the browser, so a prerendered page hydrates without a mismatch and without the chart moving.
  
  - Every chart that writes numbers or dates takes `locale`. TrendChart, TrendComparison and SmallMultiples also take `timeZone`. Without `locale`, a chart writes in the language of whatever renders it, the server's and then the reader's; without `timeZone`, it writes times in UTC until it hydrates and then in the reader's zone. Pass both to keep the text the same throughout.
  - A chart's legend, caption and height are reserved before it is measured, so the plot no longer pushes what follows it down when it hydrates.
  - ChartFrame takes `breakpoints`, the widths at which a chart's layout changes, and `heightRule`, a CSS height for the frame before it is measured, for charts built on it.
  
  An app that prerenders charts passes `locale` and, for charts of times, `timeZone`.

### Patch Changes

- Updated `@dxnter/ui` to 0.21.0.

## 0.20.0

### Patch Changes

- Updated `@dxnter/ui` to 0.20.0.

## 0.19.0

### Minor Changes

- 8528cd7: FlameGraph shows weighted paths with zoom, self values and inclusive totals. LaneChart supports nested, collapsible lanes and LanePreview draws a compact timeline. Legend accepts counts and controlled selection. BarChart accepts a custom legend, CountStrip supports period selection, and linear charts can set a minimum tick step. Chart colors now include success and danger.

### Patch Changes

- Updated `@dxnter/ui` to 0.19.0.

## 0.18.0

### Minor Changes

- 51fca9e: Share a time cursor between trends and sparklines with `useChartCursor`. Select a time window by dragging or using the keyboard, open annotations, mark events on sparklines and distinguish comparison series with dashed lines.

  Select categories in bar charts and items in lane charts, add details to lanes and open ranked rows in bar lists.

  Reserve space for changing notes on metric cards, preview and select timeline events, and add a decorative visual to a list row while keeping the entire row clickable.

### Patch Changes

- Updated `@dxnter/ui` to 0.18.0.

## 0.17.0

### Minor Changes

- 6e26815: Add a per-item `limit` to `BarList`. A row with a limit measures against it and writes its value as "value of limit". From `nearLimit` of the limit, 80% by default, the bar and value take the warning tone; past it they take the danger tone, and the overage runs on past a tick at the limit so it shows by length and not by color alone.
- f7dcd05: Add three charts. `BoxPlot` compares how raw samples spread across many groups: each group's row has a box from the first quartile to the third, a median line, whiskers reaching `whiskers` box lengths (1.5 by default) and the samples past them as dots, and the readout gives each group's count, min, quartiles, max and outliers. `SlopeChart` draws each item's value at two moments as a line between two named axes, with labels at both ends moved apart where they would touch; `emphasis` draws the largest change, a named item or none strong, and `tone` colors lines by direction and dashes the falls. `RangeHistogram` puts a two-thumb `Slider` under the samples' own histogram, draws the bars inside the range in full and the rest muted, and counts what the range keeps, such as "451 of 1,032 orders", with `min`, `max` and `step` derived from the samples unless given.
- f7dcd05: Add four chart options for reading what changed:
  
  - `TrendChart` takes `since`, such as `{ at: lastVisit }`, to raise what is new since a time. The line, spread and period before are muted up to it and drawn at full strength after it, and the time axis marks it with "You were here" and its date, or `since.label` in place of "You were here". It is separate from `annotationsSince` and works with `forecast`.
  - `BarChart` takes `previous`, the key of each datum's value for the period before, drawn as a dashed outline beside each bar, and `previousLabel` to name it. The readout compares the two, such as "up 12% from $7,710". A stacked chart compares with each stack's total; grouped series leave it out. `future` draws the last categories, such as the rest of a month, as stubs on the baseline that read "Still to come".
  - `TrendComparison` takes `labels="end"` to write each series' name at the right end of its line, nudged apart with leaders where names would touch. Where the names do not fit, as on a phone, they go in the key instead.
  - `SeriesChart` takes `curve="step"` for a value that holds and then jumps, such as a price. Each value holds from its point until the next, and the pointer reads the value whose flat run it is over.
  
  `Legend` keys take a new `outline` mark, and `ChartFrame`'s `legend` may be a function of the plot's width.
- f7dcd05: Add `LaneChart` to `@dxnter/charts`: bars on a time axis, one lane per row, for a project plan, bookings by room or person, a day of events, or the spans of a request. Times are ISO local dates and date-times, where a date as an end includes its whole day, or numbers of milliseconds on a round linear axis. The axis picks hours, days, weeks or months to fit its width. Overlapping items in a lane stack in rows. Work with `progress` is drawn planned and done, `kind: "milestone"` draws a diamond, `links` draw elbow connectors from one item to the item that waits on it, and `now` draws the current time. Each item's name sits inside its bar, beside it, or in the readout when neither fits. Below 480px each lane's label moves above its items. The arrow keys, Home and End move between items, the readout and each item's accessible name give its times, length, progress and dependencies, and "View as table" lists every item.
  
  `@dxnter/ui` now exports the time scale `EventCalendar` uses: `parseMoment` and the `Moment` type for wall-clock local times as minutes, `utcOfMoment` to format one, `timeScale` and `TimeScale` to map a span to pixels, `layoutLanes` with `Interval` and `LanePlacement` to stack overlapping intervals, and `weekStartOf` for a locale's first day of the week.
- 6e26815: Add `parts` and `bands` to `Meter`. `parts` splits the fill into consecutive runs by category, each in a data slot, with a key under the track that names each part and its value; their total is the reading, and pointing at a run brings its part forward in the key. The warning and critical levels tone the written reading and leave the parts in their slots. `bands` shades qualitative ranges such as poor, fair and good behind the track, and the range the reading falls in is named after the reading and in its `aria-valuetext`.
- 6e26815: Add `ScatterChart`, which places each thing at two values as a point, with an optional third value as a bubble's area, a least-squares line named with its r, groups in the data slots and text beside the points a caller names. Add `StatusHistory`, a row of daily marks per tracked thing, each day up, degraded, down or hatched for no reading, with each row's uptime at its end.
- 6e26815: Add `forecast` to `TrendChart`. Points after `forecast.from` draw as a dashed run of the line from the last reading, inside `band` where one is given, which then reads as the forecast's uncertainty. The key and the readout name forecast values "Forecast", or `forecast.label`, the table gives them a column of their own, and the resting reading stays on the latest real one.
- 6e26815: Add `WaterfallChart`, an opening total, the changes that move it and a closing total as floating bars joined at the running total, with optional subtotals; and `FunnelChart`, ordered stages as bars on one scale, each with the share it kept of the stage before and the part that dropped off drawn behind it.

### Patch Changes

- Updated `@dxnter/ui` to 0.17.0.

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
