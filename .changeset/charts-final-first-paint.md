---
"@dxnter/charts": minor
---

LaneChart, StatusHistory and CalendarHeatmap draw their final height and caption in the first frame of a page rendered on a server or at build, so nothing below them moves and no words change when the page hydrates.

- LaneChart holds the height it will have at every width, where it used to hold the height at its narrowest unstacked width and could gain or lose a row once measured. Items now share a row where their exact positions do not overlap, rather than their positions rounded to whole pixels, so at a few widths two items that overlapped by less than a pixel take separate rows.
- StatusHistory and CalendarHeatmap write the caption that says how many days or weeks fit from the first frame, where it used to stay hidden until the chart was measured.
- ChartFrame's `breakpoints` also takes a function that returns them, which the frame calls only until the plot is measured, for a chart where finding them takes work. A caption now shows before the plot is measured, so a chart built on ChartFrame whose caption counts what fits passes a breakpoint at every width where that count changes.
