# Meters, bar lists and count strips

Three small chart forms settled while rebuilding a dashboard's lower cards (disk
use, a monthly budget, what fills a volume, jobs finished each quarter hour):
`Meter`, `BarList` and `CountStrip`, plus `Accordion` and `Disclosure` in
`@dxnter/ui` for details a press away, and what `MetricCard` needed to draw the
upper cards' tiles. They follow [0016](0016-charts.md): data colors from the
slots, status colors only for status, and a readout instead of a tooltip.

## A reading against its whole is a meter, not a progress bar

`Meter` is for a reading that is not moving toward done: how full a disk is,
how much of a budget is spent, how long a task has run against its usual length.
`Progress` stays for work that finishes.

- The reading is written at the track's end and is the meter's
  `aria-valuetext`, so a screen reader hears what the eye reads ("1.1 / 3.5
  GiB"), not a bare number.
- A level to stay under (`warning`) is a hairline across the track. Past it the
  fill turns to the warning color; past `critical`, to danger. `status`
  overrides both where a service's own thresholds decide, so the meter and the
  service cannot disagree.
- `marker` names a comparison level, such as a task's usual length. `projected`
  draws where the reading is heading as a fainter run of the same fill, and
  only ahead of the reading. Both are spoken after the reading.
- An unavailable reading draws an empty track, says "Unavailable" and drops
  its marks: a level on an empty track reads as a reading of zero. It becomes
  a group named by its label rather than a meter with no value.

## Parts ranked by size are a bar list

`BarList` reads as text first: a name and a detail, the change and the value,
over a thin bar against the largest row. It replaces a horizontal bar chart
where names are long and exact values matter more than the shape. The rest
together is an `other` row in the reserved gray. A change carries no color
unless a sentiment is given, because growth is not good or bad by itself.

## Counts over time in a small space are a count strip

`CountStrip` stacks each period's parts in a column with no axis but its two
ends. Parts that are outcomes take `sentiment` and draw in the status colors,
so a failure reads as a failure rather than as a series. Parts that are kinds
take a data slot. The readout names the period and each nonzero part; an empty
period reads "None". It is one tab stop, read with the arrow keys, and offers
its counts as a table like every frame.

## A row that opens is an accordion

`Accordion` wraps Base UI's accordion. The whole row is the button, so a finger
can open it anywhere, and one row opens at a time unless `multiple` is set. The
title carries what opening it will tell (a duration, a state), so a closed row
is still worth reading. A disabled row is muted and takes no hover.

## One thing folded away is a disclosure

`Disclosure` is the single-item counterpart: one thing folded away until asked
for, such as a chart's table, the readings behind a state, or a browser's user
agent at the end of a sheet. It stays a native `<details>`, unlike the
accordion, because the browser's find then opens it to a match and it works
before any script runs. `size="sm"` is the caption line under a chart, the one
ChartFrame's "View as table" now uses; `md` is a line among other content; and
`framed` draws a bordered box whose whole width opens it, for a finger. Three
hand-drawn `<details>` in two packages and an app became this one component.

## A tile is a MetricCard, whatever it reads

An overview's tiles carry more than a number: a control that opens the
reading's detail, a value colored when it is past a threshold, and readings
that cannot be confirmed. `MetricCard` takes an `action` at the head's end,
whose target reaches into the padding; a `tone` of `warning` or `danger` for
the value; and `stale`, which mutes the value whatever its tone. `headingLevel`
draws the label as a heading and the card as a section it names, so a page's
outline lists its tiles.

Below 220px of its own width, two to a phone's row, a card sets its value a
size down and gives its note two lines from the first frame, so nothing moves
when the readings arrive. The chart sits at the card's foot, so a row of cards
lines up its charts whatever their notes take.
