import { Disclosure, Pressable } from "@dxnter/ui";
import { color } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useId, useState } from "react";

import { axisWidth, overhang } from "./cartesian.tsx";
import { chartColor, ink, slotAt } from "./color.ts";
import type { ChartColor } from "./color.ts";
import { timesIn } from "./format.ts";
import type { DateFormatter, Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { useInspection } from "./interaction.ts";
import { Legend } from "./legend.tsx";
import type { LegendItem } from "./legend.tsx";
import { Readout, ReadoutSpace } from "./readout.tsx";
import type { ReadoutEntry } from "./readout.tsx";
import { logScale, position, roundScale } from "./scale.ts";
import type { Scale } from "./scale.ts";
import { useTimeZone } from "./use-time-zone.ts";

/** A reading: when it was taken, in epoch milliseconds, and its value. */
export type TrendPoint = readonly [time: number, value: number | null];

/** A spread around the line at a time: its low and high ends. */
export type TrendBand = readonly [
  time: number,
  low: number | null,
  high: number | null,
];

/** A span of time, or an instant where `start` equals `end`, such as a release. */
export interface TrendAnnotation {
  /** When it starts, epoch milliseconds. */
  start: number;
  /** When it ends, epoch milliseconds: the same as `start` for an instant. */
  end: number;
  /**
   * What it is, named in the readout at the times it covers: "Release 4.2".
   * An instant is named with its time.
   */
  label: string;
  /** Open the event from its mark or the Events list. */
  onPress?: () => void;
}

/** Where a line's readings turn into a forecast. */
export interface TrendForecast {
  /**
   * The last time that is a reading, epoch milliseconds: points after it
   * are forecast. Usually the time of the latest reading.
   */
  from: number;
  /**
   * What the forecast is called in the key, the readout and the table.
   * @default "Forecast"
   */
  label?: string;
}

/** The time a reader last looked, such as their last visit. */
export interface TrendSince {
  /**
   * When, epoch milliseconds. Readings after it draw at full strength and
   * the stretch up to it is muted.
   */
  at: number;
  /**
   * What the mark at that time says on the time axis, before the time.
   * @default "You were here"
   */
  label?: string;
}

/** What TrendChart and TrendComparison share. */
export interface TrendBaseProps extends ChartBaseProps {
  /** Shared inspection time in epoch milliseconds. Pass null to clear it. */
  cursorTime?: number | null;
  /** Reports local inspection and clearing, in epoch milliseconds. */
  onCursorChange?: (time: number | null) => void;
  /** Drag to select a range. Pass the result back as window to zoom. */
  onWindowChange?: (window: readonly [start: number, end: number]) => void;
  /** How readings are written. */
  format: Formatter;
  /** The window drawn, epoch milliseconds. Defaults to the readings' span. */
  window?: readonly [start: number, end: number];
  /** How an inspected time is written. Defaults to day and time. */
  formatTime?: DateFormatter;
  /** How the time axis is written. Defaults to days over a day, else times. */
  formatTick?: DateFormatter;
  /** A BCP 47 tag for the times it writes by default. Defaults to the runtime's. */
  locale?: string;
  /**
   * The time zone its default times are written in, such as `"UTC"`.
   * Defaults to the reader's, which a server cannot know: a page rendered
   * on a server or at build writes UTC until it hydrates, then the
   * reader's. Pass one so the times read the same from the first paint.
   */
  timeZone?: string;
  /**
   * Readings further apart than this, in milliseconds, break the line: a
   * gap is missing data, not a slope. Defaults to one and a half times the
   * usual spacing.
   */
  gap?: number;
  /**
   * How the value axis is written, where its ticks need a shorter form than
   * the readout: "2 GiB" on the axis, "1.94 GiB" read out. Defaults to
   * `format`.
   */
  formatAxis?: Formatter;
  /**
   * The size the value axis is round in, where readings are stored in one unit
   * and written in another: `1024 ** 3` for bytes written as GiB, `0.01` for
   * fractions written as percents.
   * @default 1
   */
  unit?: number;
  /** Smallest interval between linear value ticks. Use 1 for counts. */
  minTickStep?: number;
  /**
   * The least the scale starts at.
   * @default 0
   */
  minimum?: number;
  /**
   * The least the scale reaches, so a quiet window does not look loud.
   * @default 0
   */
  floorMaximum?: number;
  /**
   * `log` for readings orders of magnitude apart.
   * @default "linear"
   */
  scale?: "linear" | "log";
  /** Spans and instants to mark, such as releases and incidents. */
  annotations?: ReadonlyArray<TrendAnnotation>;
  /**
   * What the instants are, for the key: "Release".
   * @default "Marked"
   */
  annotationKey?: string;
  /**
   * When the record of instants starts, epoch milliseconds, for a window
   * longer than it: the part of the plot the record covers is shaded, so
   * marks bunched at the end of a long window do not read as a quiet start.
   * Say so in `annotationKey`: "Releases, last day".
   */
  annotationsSince?: number;
  /**
   * A level the readings should stay under, as a hairline across the plot.
   * The scale stretches to hold it, so it shows before the readings reach it.
   */
  threshold?: { value: number; label: string };
  /**
   * Shades the stretches of the window with no readings, so a gap reads as
   * missing data at a glance, and names them in the key.
   */
  markGaps?: boolean;
  /**
   * The readings are no longer current, such as the last ones kept while a
   * source is unreachable: the lines are drawn faded and the latest marker
   * hollow, and the resting readout says "Last reading" unless
   * `latestLabel` says otherwise.
   */
  stale?: boolean;
  /**
   * What the readout calls the reading it shows while nothing is inspected.
   * Defaults to "Latest", or "Last reading" when `stale`.
   */
  latestLabel?: string;
  /**
   * The plot's height.
   * @default 180
   */
  height?: number;
}

export interface TrendChartProps extends TrendBaseProps {
  /** The readings in time order; a null value is a gap. */
  points: ReadonlyArray<TrendPoint>;
  /** @default 1 */
  color?: ChartColor;
  /** A spread around the line, such as the low and high of each hour. */
  band?: ReadonlyArray<TrendBand>;
  /**
   * The period before, its times moved onto this window's, drawn as a
   * dashed gray line behind this one.
   */
  previous?: ReadonlyArray<TrendPoint>;
  /**
   * What the previous period is called: "Last week".
   * @default "Period before"
   */
  previousLabel?: string;
  /**
   * Where the readings turn into a forecast: points after `from` draw as a
   * dashed run of the line, inside `band` where one is given, which then
   * reads as the forecast's uncertainty. The readout names a forecast
   * value as one, and the resting reading stays on the latest real one.
   */
  forecast?: TrendForecast;
  /**
   * Raises what is new since a time, such as the reader's last visit: the
   * stretch up to `since.at` is muted, readings after it draw at full
   * strength, and the time axis marks the time with `since.label`. It is
   * apart from `annotationsSince`, which says where a record of marks
   * starts.
   */
  since?: TrendSince;
}

/** A line of a TrendComparison. */
export interface TrendSeries {
  /** Draw this series with a dashed stroke. */
  dashed?: boolean;
  /**
   * What the line is called: beside its value in the readout, in the
   * summary, and heading its column in the table.
   */
  name: string;
  /** Its readings in time order; a null value is a gap. */
  points: ReadonlyArray<TrendPoint>;
  /** Defaults to the series' position. */
  color?: ChartColor;
  /**
   * The reading shown while nothing is inspected. Defaults to the last
   * one; pass null when that reading is not current.
   */
  latest?: number | null;
}

export interface TrendComparisonProps extends TrendBaseProps {
  /**
   * The lines, on one scale and read at one time. Each takes the data slot
   * of its position unless it names a color.
   */
  series: ReadonlyArray<TrendSeries>;
  /**
   * Parts of one whole: each series is drawn on the ones before it, so the
   * top line is the total. The readout still reads each series' own value.
   */
  stacked?: boolean;
  /**
   * Where the lines are named. `readout` names them in the readout under
   * the plot. `end` also writes each name at the right end of its line,
   * nudged apart so no two touch, with a leader to the line where a name
   * moved; where the names would take more than a quarter of the width, as
   * on a phone, or would not fit down the plot, they go in the key above it
   * instead.
   * @default "readout"
   */
  labels?: "readout" | "end";
}

const finite = (value: number | null | undefined): value is number =>
  value != null && Number.isFinite(value);

const day = 86_400_000;
const margin = { top: 8, right: 8, bottom: 22 };
// Line labels: how far they sit from the plot's edge, and how far apart
// their middles must be, a line of micro text and a gap.
const labelGap = 16;
const labelPitch = 16;
// The stretch before a `since` is drawn at this strength.
const mutedOpacity = 0.4;

/**
 * One reading over time, with what explains it: a spread around the line,
 * the period before as a dashed line, a level to stay under, marked spans
 * and instants, and a forecast as a dashed run past the latest reading.
 * The readout reads the line at the inspected time, with the spread, the
 * period before and any mark there.
 */
export function TrendChart({
  points,
  color: slot = 1,
  band = [],
  previous,
  previousLabel = "Period before",
  forecast,
  since,
  ...props
}: TrendChartProps) {
  return (
    <TrendFigure
      {...props}
      lines={[
        {
          name: typeof props.title === "string" ? props.title : "",
          points,
          color: slot,
        },
      ]}
      band={band}
      previous={previous}
      previousLabel={previousLabel}
      forecast={forecast}
      since={since}
      single
    />
  );
}

/**
 * Several readings over time on one scale, each read at the same time in
 * the readout: the latest while nothing is inspected.
 */
export function TrendComparison({
  series,
  stacked = false,
  labels = "readout",
  ...props
}: TrendComparisonProps) {
  return (
    <TrendFigure
      {...props}
      lines={series.map((line, i) => ({
        ...line,
        color: line.color ?? slotAt(i),
      }))}
      stacked={stacked}
      labels={labels}
      single={false}
    />
  );
}

interface Line extends TrendSeries {
  color: ChartColor;
}

function TrendFigure({
  lines: series,
  single,
  band = [],
  previous: windowBefore,
  previousLabel = "Period before",
  forecast,
  since: lastSeen,
  stacked = false,
  labels = "readout",
  format,
  formatAxis = format,
  unit = 1,
  minTickStep,
  window: requested,
  cursorTime,
  onCursorChange,
  onWindowChange,
  formatTime: formatTimeProp,
  formatTick,
  locale,
  timeZone,
  gap,
  minimum = 0,
  floorMaximum = 0,
  scale: scaleKind = "linear",
  annotations = [],
  annotationKey = "Marked",
  annotationsSince,
  markGaps = false,
  stale = false,
  latestLabel = stale ? "Last reading" : "Latest",
  threshold,
  height = 180,
  state = "ready",
  summary,
  ...frame
}: Omit<TrendBaseProps, never> & {
  lines: ReadonlyArray<Line>;
  single: boolean;
  band?: ReadonlyArray<TrendBand>;
  previous?: ReadonlyArray<TrendPoint> | undefined;
  previousLabel?: string;
  forecast?: TrendForecast | undefined;
  since?: TrendSince | undefined;
  stacked?: boolean;
  labels?: "readout" | "end";
}) {
  const clip = useId();
  const instructions = useId();
  const hatch = useId();
  const dates = timesIn(locale, useTimeZone(timeZone));
  const formatTime = formatTimeProp ?? dates.moment;
  const allTimes = series.flatMap((line) => line.points.map(([at]) => at));
  const [start, end] = requested ?? [
    allTimes.reduce((a, b) => Math.min(a, b), Infinity),
    allTimes.reduce((a, b) => Math.max(a, b), -Infinity),
  ];
  const duration = Math.max(1, end - start);
  const visible = (at: number) => at >= start && at <= end;
  const lines = series.map((line) => {
    const points = line.points.filter(([at]) => visible(at));
    return { ...line, points, values: new Map(points) };
  });
  const envelope = band.filter(([at]) => visible(at));
  const earlier = (windowBefore ?? []).filter(([at]) => visible(at));
  // One timeline across every line, so each is read at the same time.
  const times = [
    ...new Set(lines.flatMap((line) => line.points.map(([at]) => at))),
  ].sort((a, b) => a - b);
  const spacing = times
    .slice(1)
    .map((at, i) => at - (times[i] ?? at))
    .sort((a, b) => a - b);
  const maximumGap =
    gap ?? (spacing[Math.floor(spacing.length / 2)] ?? duration) * 1.5;
  const valueAt = (line: (typeof lines)[number], at: number) =>
    line.values.get(at) ?? null;
  const below = (index: number, at: number) =>
    lines
      .slice(0, index)
      .reduce((sum, line) => sum + (valueAt(line, at) ?? 0), 0);
  const drawn = stacked
    ? lines.map((line, index) => ({
        ...line,
        points: line.points.map(([at, value]): TrendPoint => [
          at,
          value === null ? null : below(index, at) + value,
        ]),
      }))
    : lines;
  const plotted = stacked
    ? drawn.map((line) => new Map(line.points))
    : lines.map((line) => line.values);
  // What the scale holds: every value drawn, and the threshold, so a level
  // the readings have not reached still shows.
  const readings = [
    ...drawn.flatMap((line) => line.points.map(([, value]) => value)),
    ...envelope.flatMap(([, low, high]) => [low, high]),
    ...earlier.map(([, value]) => value),
    threshold?.value,
  ].filter(finite);
  const minimumPositive = readings.reduce(
    (a, b) => (b > 0 ? Math.min(a, b) : a),
    Infinity,
  );
  const highest = readings.reduce((a, b) => Math.max(a, b), -Infinity);
  const scale: Scale =
    scaleKind === "log"
      ? logScale(
          Number.isFinite(minimumPositive)
            ? minimumPositive
            : // Nothing above zero yet, such as while loading: a decade
              // below the scale's least top.
              Math.min(1, floorMaximum || 1) / 10,
          Math.max(floorMaximum, highest, 1),
        )
      : roundScale(
          readings.reduce((a, b) => Math.min(a, b), minimum),
          Math.max(floorMaximum, minimum + 1e-6, highest),
          5,
          unit,
          minTickStep,
        );
  const tick = formatTick ?? (duration > day ? dates.day : dates.clock);
  const hasReadings = lines.some((line) =>
    line.points.some(([, value]) => finite(value)),
  );
  const resolved = state === "ready" && !hasReadings ? "empty" : state;
  const left = axisWidth(scale, formatAxis);
  const plotHeight = height - margin.top - margin.bottom;
  const yOf = (value: number) =>
    margin.top + plotHeight - position(scale, value) * plotHeight;

  const indexOf = (at: number | null) =>
    at === null
      ? times.length - 1
      : Math.max(
          0,
          times.findIndex((time) => time >= at),
        );
  const previousValues = new Map(earlier.filter(([, value]) => finite(value)));
  const previousTimes = [...previousValues.keys()].sort((a, b) => a - b);
  const previousAt = (at: number) => {
    const time = closest(previousTimes, at);
    return time !== undefined && Math.abs(time - at) <= maximumGap / 2
      ? previousValues.get(time)
      : null;
  };
  const spreads = new Map(envelope.map((point) => [point[0], point]));
  // Names at the right ends of the lines, where the plot leaves room for
  // them: a quarter of the width at most, and a line of text each down it.
  const labelRoom =
    labelGap +
    Math.max(0, ...series.map((line) => overhang(line.name) * 2)) +
    4;
  const named = labels === "end" && !single;
  const labelsFit = series.length * labelPitch <= plotHeight;
  const endLabels = (width: number) =>
    named && labelRoom <= (width - left) / 4 && labelsFit;
  // The width from which the names fit at the ends of the lines: below it
  // they go in the key, so the key changes there and only there.
  const labelsFrom = left + 4 * labelRoom;
  const rightOf = (width: number) =>
    endLabels(width) ? labelRoom : margin.right;
  const sampleAt = (at: number) => {
    const close = closest(times, at);
    return close !== undefined && Math.abs(close - at) <= maximumGap / 2
      ? close
      : at;
  };
  const { selected, keyboard, ring, handlers, range } = useInspection<number>({
    value:
      cursorTime == null
        ? cursorTime
        : visible(cursorTime)
          ? sampleAt(cursorTime)
          : null,
    onChange: onCursorChange,
    onRangeChange:
      onWindowChange &&
      ((a, b) => onWindowChange([Math.min(a, b), Math.max(a, b)])),
    onActivate: annotations.some((item) => item.onPress)
      ? (time, event) => {
          let at = time;
          let tolerance = 0;
          if (event) {
            const bounds = event.currentTarget.getBoundingClientRect();
            const scale =
              duration /
              Math.max(1, bounds.width - left - rightOf(bounds.width));
            at = start + (event.clientX - bounds.left - left) * scale;
            tolerance = 8 * scale;
          }
          const distance = (item: TrendAnnotation) =>
            Math.max(item.start - at, at - item.end, 0);
          events
            .filter((item) => item.onPress && distance(item) <= tolerance)
            .sort((a, b) => distance(a) - distance(b))[0]
            ?.onPress?.();
        }
      : undefined,
    // The nearest reading to the pointer, or the time itself where none is
    // near: a gap is inspected as a gap.
    pick: (event) => {
      const bounds = event.currentTarget.getBoundingClientRect();
      const plot = Math.max(1, bounds.width - left - rightOf(bounds.width));
      const ratio = (event.clientX - bounds.left - left) / plot;
      const at = start + Math.max(0, Math.min(1, ratio)) * duration;
      return times.length ? sampleAt(Math.round(at)) : null;
    },
    step: (current, key) => {
      const index = indexOf(current);
      const next =
        key === "ArrowLeft"
          ? index - 1
          : key === "ArrowRight"
            ? index + 1
            : key === "Home"
              ? 0
              : times.length - 1;
      return times[Math.max(0, Math.min(times.length - 1, next))] ?? null;
    },
  });

  const forecastLabel = forecast?.label ?? "Forecast";
  const isForecast = (at: number) =>
    forecast !== undefined && Number.isFinite(forecast.from)
      ? at > forecast.from
      : false;
  const forecasting = times.some(isForecast);
  // The resting reading is the latest real one, not the forecast's end.
  const latestTime = times.findLast((at) => !isForecast(at)) ?? times.at(-1);
  // Stretches with no reading on any line: between readings further apart
  // than a gap, and at either end of a window the readings do not reach.
  const observedTimes = [
    ...new Set(
      lines.flatMap((line) =>
        line.points.flatMap(([at, value]) => (finite(value) ? [at] : [])),
      ),
    ),
  ].sort((a, b) => a - b);
  const gaps: Array<readonly [number, number]> = markGaps
    ? observedTimes.length
      ? [
          [start, observedTimes[0] ?? start] as const,
          ...observedTimes
            .slice(1)
            .map((at, i) => [observedTimes[i] ?? at, at] as const),
          [observedTimes.at(-1) ?? end, end] as const,
        ].filter(([from, to]) => to - from > maximumGap)
      : []
    : [];
  const recordSince =
    annotationsSince !== undefined && annotationsSince > start
      ? Math.min(annotationsSince, end)
      : undefined;
  // Where the muted stretch ends: inside the window, or at either end of it.
  const seenTo =
    lastSeen !== undefined && Number.isFinite(lastSeen.at)
      ? Math.min(end, Math.max(start, lastSeen.at))
      : undefined;
  const seenLabel = lastSeen?.label ?? "You were here";
  const seenMarked =
    lastSeen !== undefined && lastSeen.at > start && lastSeen.at <= end;
  const [eventTime, setEventTime] = useState<number | null>(null);
  const events = annotations
    .filter((item) => item.start <= end && item.end >= start)
    .toSorted((a, b) => a.start - b.start);
  const inspected =
    eventTime !== null && events.some((event) => event.start === eventTime)
      ? Math.max(start, eventTime)
      : selected;
  const cursorAt =
    eventTime === null && cursorTime != null ? cursorTime : inspected;
  const readingsAt = (at: number) => lines.map((line) => valueAt(line, at));
  const spans = events.filter((item) => item.start !== item.end);
  const instants = events.filter((item) => item.start === item.end);
  const marksAt = (at: number) =>
    events.filter((item) => item.start <= at && item.end >= at);
  const eventLabel = (item: TrendAnnotation) =>
    `${item.label} at ${formatTime(item.start)}${item.start === item.end ? "" : ` – ${formatTime(item.end)}`}`;
  const write = (value: number | null | undefined) =>
    finite(value) ? format(value) : "No reading";

  const context = (at: number) => {
    const parts: Array<string> = isForecast(at) ? [forecastLabel] : [];
    const spread = spreads.get(at);
    if (spread && finite(spread[1]) && finite(spread[2])) {
      parts.push(`${format(spread[1])}–${format(spread[2])} range`);
    }
    const before = previousAt(at);
    if (finite(before)) {
      parts.push(`${format(before)} ${previousLabel.toLowerCase()}`);
    }
    for (const item of marksAt(at)) {
      parts.push(eventLabel(item));
    }
    return parts;
  };

  const readingAt = (time: number | null, announce = false) => {
    if (single) {
      // Stale, the resting reading is the last one kept, past any missing
      // since: the readings stopped, they did not read nothing.
      const at =
        time ??
        (stale
          ? (observedTimes.findLast((time) => !isForecast(time)) ?? latestTime)
          : latestTime);
      if (at === undefined) {
        return <Readout />;
      }
      const value = readingsAt(at)[0];
      const detail = [
        time === null ? `${latestLabel}, ${formatTime(at)}` : formatTime(at),
        ...(time === null
          ? isForecast(at)
            ? [forecastLabel]
            : []
          : context(at)),
      ].join(" · ");
      return (
        <Readout value={write(value)} detail={detail} announce={announce} />
      );
    }
    const at = time ?? latestTime;
    const entries: Array<ReadoutEntry> = lines.map((line, index) => ({
      key: line.name,
      label: line.name,
      value: write(
        time === null
          ? line.latest !== undefined
            ? line.latest
            : line.points.findLast(([, value]) => finite(value))?.[1]
          : at === undefined
            ? null
            : readingsAt(at)[index],
      ),
      color: line.color,
      mark: line.dashed ? "dashed" : "line",
    }));
    return (
      <Readout
        value={time === null || at === undefined ? latestLabel : formatTime(at)}
        {...(time !== null && at !== undefined && context(at).length
          ? { detail: context(at).join(" · ") }
          : {})}
        entries={entries}
        announce={announce}
      />
    );
  };
  const longestEvent = events.reduce<TrendAnnotation | undefined>(
    (best, item) =>
      !best || item.label.length > best.label.length ? item : best,
    undefined,
  );
  const reserveAt = longestEvent
    ? Math.max(start, longestEvent.start)
    : latestTime;
  const readout = (
    <ReadoutSpace
      sample={
        (onCursorChange || onWindowChange) && reserveAt !== undefined
          ? readingAt(reserveAt)
          : null
      }
    >
      {readingAt(inspected, inspected !== null && keyboard)}
    </ReadoutSpace>
  );

  const keyItems: Array<LegendItem> = [
    ...(forecasting
      ? [
          {
            key: "forecast",
            label: forecastLabel,
            color: lines[0]?.color ?? 1,
            mark: "dashed" as const,
          },
        ]
      : []),
    ...(earlier.length
      ? [
          {
            key: "previous",
            label: previousLabel,
            color: "muted" as const,
            mark: "dashed" as const,
          },
        ]
      : []),
    ...(threshold &&
    threshold.value >= scale.minimum &&
    threshold.value <= scale.maximum
      ? [
          {
            key: "threshold",
            label: threshold.label,
            color: "warning" as const,
            mark: "line" as const,
          },
        ]
      : []),
    ...(instants.length || recordSince !== undefined
      ? [
          {
            key: "instants",
            label: annotationKey,
            color: "muted" as const,
            mark: "dot" as const,
          },
        ]
      : []),
    ...(gaps.length
      ? [
          {
            key: "gaps",
            label: "No readings",
            color: "muted" as const,
            mark: "gap" as const,
          },
        ]
      : []),
  ];

  const describe =
    resolved === "ready"
      ? `${single ? "Line." : `${lines.length} lines: ${lines.map((line) => line.name).join(", ")}.`} Scale ${scale.ticks.length ? format(scale.minimum) : ""} to ${format(scale.maximum)}${scale.log ? ", logarithmic" : ""}, from ${formatTime(start)} to ${formatTime(end)}.${earlier.length ? ` ${previousLabel} is drawn as a dashed line.` : ""}${forecasting && forecast ? ` ${forecastLabel} after ${formatTime(forecast.from)} is drawn as a dashed line.` : ""}${threshold ? ` A line marks ${threshold.label}.` : ""}${instants.length ? ` ${annotationKey}: ${instants.length} ${instants.length === 1 ? "mark" : "marks"}.` : ""}${gaps.length ? ` ${gaps.length} ${gaps.length === 1 ? "stretch" : "stretches"} without readings.` : ""}${stale ? " These readings are not current." : ""}${lastSeen !== undefined && seenMarked ? ` ${seenLabel} marks ${formatTime(lastSeen.at)}; the readings up to it are muted.` : ""}`
      : "";
  // Names that do not fit at the ends of the lines go in the key.
  const legendAt = (width: number) => {
    const items = [
      ...(endLabels(width)
        ? []
        : lines.map((line, index) => ({
            key: `line-${index}`,
            label: line.name,
            color: line.color,
            mark: line.dashed ? ("dashed" as const) : ("line" as const),
          }))),
      ...keyItems,
    ];
    return items.length ? <Legend items={items} /> : undefined;
  };

  return (
    <>
      <ChartFrame
        {...frame}
        state={resolved}
        height={height}
        summary={summary ?? describe}
        legend={
          named ? (
            legendAt
          ) : keyItems.length ? (
            <Legend items={keyItems} />
          ) : undefined
        }
        {...(named ? { breakpoints: labelsFit ? [labelsFrom] : [] } : {})}
        readout={readout}
        getTable={() => ({
          columns: [
            { label: "Time" },
            ...lines.map((line) => ({
              label: line.name || "Value",
              numeric: true,
            })),
            ...(forecasting ? [{ label: forecastLabel, numeric: true }] : []),
            ...(earlier.length
              ? [{ label: previousLabel, numeric: true }]
              : []),
            ...(envelope.length
              ? [
                  { label: "Low", numeric: true },
                  { label: "High", numeric: true },
                ]
              : []),
            ...(events.length ? [{ label: "Events" }] : []),
          ],
          rows: [
            ...new Set([
              ...times,
              ...events.map((item) => Math.max(start, item.start)),
            ]),
          ]
            .sort((a, b) => a - b)
            .map((at) => ({
              key: String(at),
              cells: [
                formatTime(at),
                // A forecast value has a column of its own, so a reading
                // and a forecast never share one.
                ...readingsAt(at).map((value) =>
                  isForecast(at) ? "" : write(value),
                ),
                ...(forecasting
                  ? [isForecast(at) ? write(readingsAt(at)[0]) : ""]
                  : []),
                ...(earlier.length ? [write(previousAt(at))] : []),
                ...(envelope.length
                  ? [write(spreads.get(at)?.[1]), write(spreads.get(at)?.[2])]
                  : []),
                ...(events.length
                  ? [marksAt(at).map(eventLabel).join(", ")]
                  : []),
              ],
            })),
        })}
      >
        {(width) => {
          const plotWidth = Math.max(1, width - left - rightOf(width));
          const xOf = (at: number) =>
            left + ((at - start) / duration) * plotWidth;
          const segmentsOf = (points: ReadonlyArray<TrendPoint>) => {
            const segments: Array<Array<[number, number]>> = [];
            let segment: Array<[number, number]> = [];
            let last = Number.NEGATIVE_INFINITY;
            for (const [at, value] of points) {
              if (!finite(value) || at - last > maximumGap) {
                if (segment.length) {
                  segments.push(segment);
                }
                segment = [];
              }
              if (finite(value)) {
                segment.push([xOf(at), yOf(value)]);
              }
              last = at;
            }
            if (segment.length) {
              segments.push(segment);
            }
            return segments;
          };
          const fillsOf = (index: number) => {
            const fills: Array<Array<[number, number]>> = [];
            let run: Array<[number, number, number]> = [];
            const close = () => {
              if (run.length > 1) {
                fills.push([
                  ...run.map(([x, top]): [number, number] => [x, top]),
                  ...run
                    .toReversed()
                    .map(([x, , base]): [number, number] => [x, base]),
                ]);
              }
              run = [];
            };
            let last = Number.NEGATIVE_INFINITY;
            for (const [at, value] of drawn[index]?.points ?? []) {
              if (!finite(value) || at - last > maximumGap) {
                close();
              }
              if (finite(value)) {
                run.push([xOf(at), yOf(value), yOf(below(index, at))]);
              }
              last = at;
            }
            close();
            return fills;
          };
          const ticks = Math.max(
            2,
            Math.min(6, Math.floor(plotWidth / 96) + 1),
          );
          const timeTicks = Array.from(
            { length: ticks },
            (_, i) => start + (duration * i) / (ticks - 1),
          );
          // The mark at `since` is written on the time axis, kept inside
          // the plot, and the ticks it would touch give way to it.
          const seenText =
            lastSeen !== undefined && seenMarked
              ? `${seenLabel} · ${tick(lastSeen.at)}`
              : undefined;
          const seenWidth = seenText === undefined ? 0 : overhang(seenText) * 2;
          const seenX =
            lastSeen === undefined
              ? 0
              : Math.min(
                  left + plotWidth - seenWidth / 2,
                  Math.max(left + seenWidth / 2, xOf(lastSeen.at)),
                );
          const tickShown = (at: number, i: number) => {
            if (seenText === undefined) {
              return true;
            }
            const tickWidth = overhang(tick(at)) * 2;
            const from =
              i === 0
                ? xOf(at)
                : i === ticks - 1
                  ? xOf(at) - tickWidth
                  : xOf(at) - tickWidth / 2;
            return (
              from + tickWidth < seenX - seenWidth / 2 - 8 ||
              from > seenX + seenWidth / 2 + 8
            );
          };
          // Instants closer than a few pixels draw as one mark naming them all.
          const groups = instants
            .toSorted((a, b) => a.start - b.start)
            .reduce<Array<Array<TrendAnnotation>>>((all, item) => {
              const group = all.at(-1);
              const first = group?.[0];
              if (group && first && xOf(item.start) - xOf(first.start) < 6) {
                group.push(item);
              } else {
                all.push([item]);
              }
              return all;
            }, []);
          const bands: Array<Array<readonly [number, number, number]>> = [];
          let run: Array<readonly [number, number, number]> = [];
          let last = Number.NEGATIVE_INFINITY;
          for (const [at, low, high] of envelope) {
            if (!finite(low) || !finite(high) || at - last > maximumGap) {
              if (run.length) {
                bands.push(run);
              }
              run = [];
            }
            if (finite(low) && finite(high)) {
              run.push([at, low, high]);
            }
            last = at;
          }
          if (run.length) {
            bands.push(run);
          }
          // The marks a `since` mutes up to its time: the period before,
          // the spread and the lines, drawn twice when it is given, once
          // clipped to each side of it.
          const dataLayer = (
            <>
              {segmentsOf(earlier).map((points) => (
                <polyline
                  key={`previous-${points[0]?.[0]}`}
                  points={points.map((point) => point.join(",")).join(" ")}
                  fill="none"
                  stroke={ink.muted}
                  strokeWidth={1.5}
                  strokeDasharray="5 4"
                  strokeLinejoin="round"
                  opacity={0.8}
                />
              ))}
              {bands.map((points) => (
                <polygon
                  key={points[0]?.[0]}
                  points={[
                    ...points.map(([at, low]) => `${xOf(at)},${yOf(low)}`),
                    ...points
                      .toReversed()
                      .map(([at, , high]) => `${xOf(at)},${yOf(high)}`),
                  ].join(" ")}
                  fill={chartColor(lines[0]?.color ?? 1)}
                  opacity={0.14}
                />
              ))}
              {drawn.map((line, index) => {
                const stroke = chartColor(line.color);
                const segments = segmentsOf(line.points);
                // Each run splits where the forecast starts: the readings
                // solid, then a dashed run from the last of them on.
                const cut =
                  forecasting && forecast ? xOf(forecast.from) : Infinity;
                const solid = segments
                  .map((points) => points.filter(([x]) => x <= cut))
                  .filter((points) => points.length > 0);
                const dashed = segments
                  .map((points) => {
                    const ahead = points.filter(([x]) => x > cut);
                    const joint = points.findLast(([x]) => x <= cut);
                    return ahead.length && joint ? [joint, ...ahead] : ahead;
                  })
                  .filter((points) => points.length > 0);
                return (
                  <g key={line.name || index}>
                    {stacked &&
                      fillsOf(index).map((points) => (
                        <polygon
                          key={points[0]?.[0]}
                          points={points
                            .map((point) => point.join(","))
                            .join(" ")}
                          fill={stroke}
                          opacity={0.2}
                        />
                      ))}
                    {solid.map((points) => (
                      <polyline
                        key={points[0]?.[0]}
                        points={points
                          .map((point) => point.join(","))
                          .join(" ")}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={2}
                        strokeDasharray={line.dashed ? "5 4" : undefined}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        opacity={stale ? 0.45 : undefined}
                      />
                    ))}
                    {dashed.map((points) => (
                      <polyline
                        key={`forecast-${points[0]?.[0]}`}
                        data-forecast=""
                        points={points
                          .map((point) => point.join(","))
                          .join(" ")}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={2}
                        strokeDasharray="4 3"
                        strokeLinejoin="round"
                        opacity={stale ? 0.45 : undefined}
                      />
                    ))}
                    {segments
                      .filter((points) => points.length === 1)
                      .map(([point]) =>
                        point ? (
                          <Marker key={point[0]} at={point} fill={stroke} />
                        ) : null,
                      )}
                  </g>
                );
              })}
            </>
          );
          // Each line's name beside its last reading, nudged apart.
          const ends = endLabels(width)
            ? drawn.flatMap((line, index) => {
                const last = line.points.findLast(([, value]) => finite(value));
                return last && finite(last[1]) && line.name
                  ? [
                      {
                        index,
                        name: line.name,
                        color: line.color,
                        x: xOf(last[0]),
                        y: yOf(last[1]),
                      },
                    ]
                  : [];
              })
            : [];
          const placed = spreadLabels(
            ends.map((item) => item.y),
            margin.top,
            margin.top + plotHeight,
            labelPitch,
          );
          const bottom = margin.top + plotHeight;
          const thresholdShown =
            threshold !== undefined &&
            threshold.value >= scale.minimum &&
            threshold.value <= scale.maximum;
          return (
            <div
              role="group"
              aria-label={
                typeof frame.title === "string" ? frame.title : "Chart"
              }
              aria-describedby={instructions}
              // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the plot is one tab stop, read a time at a time with the arrow keys.
              tabIndex={times.length ? 0 : -1}
              {...handlers}
              {...stylex.props(s.surface, ring && s.ring)}
            >
              <svg
                aria-hidden="true"
                width={width}
                height={height}
                {...stylex.props(s.svg)}
              >
                {scale.ticks.map((value) => (
                  <g key={value}>
                    <line
                      x1={left}
                      x2={left + plotWidth}
                      y1={yOf(value)}
                      y2={yOf(value)}
                      stroke={ink.grid}
                    />
                    <text
                      x={left - 6}
                      y={yOf(value)}
                      textAnchor="end"
                      dominantBaseline="central"
                      fill={ink.muted}
                    >
                      {formatAxis(value)}
                    </text>
                  </g>
                ))}
                {timeTicks.map((at, i) =>
                  tickShown(at, i) ? (
                    <text
                      key={at}
                      x={xOf(at)}
                      y={bottom + 14}
                      textAnchor={
                        i === 0 ? "start" : i === ticks - 1 ? "end" : "middle"
                      }
                      fill={ink.muted}
                    >
                      {tick(at)}
                    </text>
                  ) : null,
                )}
                {seenText !== undefined && lastSeen !== undefined && (
                  <g data-since="">
                    <line
                      x1={xOf(lastSeen.at)}
                      x2={xOf(lastSeen.at)}
                      y1={margin.top}
                      y2={bottom}
                      stroke={ink.axis}
                    />
                    <text
                      x={seenX}
                      y={bottom + 14}
                      textAnchor="middle"
                      fill={ink.secondary}
                    >
                      {seenText}
                    </text>
                  </g>
                )}
                {recordSince !== undefined && (
                  <rect
                    x={xOf(recordSince)}
                    y={margin.top}
                    width={Math.max(1, xOf(end) - xOf(recordSince))}
                    height={plotHeight}
                    fill={ink.text}
                    opacity={0.04}
                  />
                )}
                {gaps.length > 0 && (
                  <defs>
                    <pattern
                      id={hatch}
                      width={6}
                      height={6}
                      patternUnits="userSpaceOnUse"
                      patternTransform="rotate(45)"
                    >
                      <line
                        x1={0}
                        x2={0}
                        y1={0}
                        y2={6}
                        stroke={ink.muted}
                        strokeWidth={1}
                        opacity={0.5}
                      />
                    </pattern>
                  </defs>
                )}
                {gaps.map(([from, to]) => (
                  <rect
                    key={`gap-${from}`}
                    x={xOf(from)}
                    y={margin.top}
                    width={Math.max(1, xOf(to) - xOf(from))}
                    height={plotHeight}
                    fill={`url(#${hatch})`}
                  />
                ))}
                {spans
                  .filter((item) => item.end >= start && item.start <= end)
                  .map((item) => (
                    <rect
                      key={`${item.start}-${item.end}`}
                      x={xOf(Math.max(start, item.start))}
                      y={margin.top}
                      width={Math.max(
                        1,
                        xOf(Math.min(end, item.end)) -
                          xOf(Math.max(start, item.start)),
                      )}
                      height={plotHeight}
                      fill={ink.text}
                      opacity={0.06}
                    />
                  ))}
                {groups.map((group) => {
                  const at =
                    group.reduce((sum, item) => sum + xOf(item.start), 0) /
                    group.length;
                  return (
                    <g key={`instant-${group[0]?.start}`}>
                      <line
                        x1={at}
                        x2={at}
                        y1={margin.top}
                        y2={bottom}
                        stroke={ink.muted}
                        strokeDasharray="2 3"
                      />
                      <circle
                        cx={at}
                        cy={margin.top}
                        r={group.length > 1 ? 4 : 3}
                        fill={ink.muted}
                      />
                    </g>
                  );
                })}
                {thresholdShown && (
                  <line
                    x1={left}
                    x2={left + plotWidth}
                    y1={yOf(threshold.value)}
                    y2={yOf(threshold.value)}
                    stroke={chartColor("warning")}
                    strokeWidth={1.5}
                  />
                )}
                {seenTo === undefined ? (
                  dataLayer
                ) : (
                  <>
                    <defs>
                      <clipPath id={`${clip}-before`}>
                        <rect x={0} y={0} width={xOf(seenTo)} height={height} />
                      </clipPath>
                      <clipPath id={`${clip}-after`}>
                        <rect
                          x={xOf(seenTo)}
                          y={0}
                          width={Math.max(0, width - xOf(seenTo))}
                          height={height}
                        />
                      </clipPath>
                    </defs>
                    <g
                      data-seen="before"
                      clipPath={`url(#${clip}-before)`}
                      opacity={mutedOpacity}
                    >
                      {dataLayer}
                    </g>
                    <g data-seen="after" clipPath={`url(#${clip}-after)`}>
                      {dataLayer}
                    </g>
                  </>
                )}
                {range && (
                  <rect
                    x={xOf(Math.min(...range))}
                    width={Math.abs(xOf(range[1]) - xOf(range[0]))}
                    y={margin.top}
                    height={plotHeight}
                    fill={ink.strong}
                    opacity={0.14}
                  />
                )}
                {inspected === null &&
                  drawn.map((line, index) => {
                    const lastPoint = line.points.findLast(
                      ([at, value]) => finite(value) && !isForecast(at),
                    );
                    return lastPoint && finite(lastPoint[1]) ? (
                      <Marker
                        key={line.name || index}
                        at={[xOf(lastPoint[0]), yOf(lastPoint[1])]}
                        fill={chartColor(line.color)}
                        hollow={stale}
                      />
                    ) : null;
                  })}
                {ends.map((item, k) => {
                  const y = placed[k] ?? item.y;
                  const x = left + plotWidth + labelGap;
                  // A leader joins a name that moved, or a line that ends
                  // short of the edge, to where its line ends.
                  const led =
                    Math.abs(y - item.y) > 4 || item.x < left + plotWidth - 1;
                  return (
                    <g key={item.index} data-label="">
                      {led && (
                        <line
                          x1={item.x + 6}
                          y1={item.y}
                          x2={x - 4}
                          y2={y}
                          stroke={chartColor(item.color)}
                          strokeWidth={1}
                        />
                      )}
                      <text
                        x={x}
                        y={y}
                        dominantBaseline="central"
                        fill={ink.secondary}
                      >
                        {item.name}
                      </text>
                    </g>
                  );
                })}
                {inspected !== null && (
                  <g>
                    <line
                      x1={xOf(cursorAt ?? inspected)}
                      x2={xOf(cursorAt ?? inspected)}
                      y1={margin.top}
                      y2={bottom}
                      stroke={ink.strong}
                    />
                    {drawn.map((line, index) => {
                      const value = plotted[index]?.get(inspected);
                      return finite(value) &&
                        finite(readingsAt(inspected)[index]) ? (
                        <Marker
                          key={line.name || index}
                          at={[xOf(inspected), yOf(value)]}
                          fill={chartColor(line.color)}
                        />
                      ) : null;
                    })}
                  </g>
                )}
              </svg>
              <span id={instructions} {...stylex.props(s.hidden)}>
                Use the arrow keys to read each point.
                {onWindowChange &&
                  " Hold Shift while moving, then press Enter to select a range. Escape cancels."}
              </span>
            </div>
          );
        }}
      </ChartFrame>
      {resolved === "ready" && events.length > 0 && (
        <Disclosure summary="Events" size="sm">
          {events.map((item) => (
            <Pressable
              key={eventLabel(item)}
              onFocus={() => setEventTime(item.start)}
              onClick={() => {
                setEventTime(item.start);
                item.onPress?.();
              }}
              onBlur={() => setEventTime(null)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setEventTime(null);
                }
              }}
            >
              {eventLabel(item)}
            </Pressable>
          ))}
        </Disclosure>
      )}
    </>
  );
}

/** A reading's marker: 8px across, ringed in the surface so it reads where lines cross. */
function Marker({
  at,
  fill,
  hollow = false,
}: {
  at: readonly [number, number];
  fill: string;
  /** A ring in the line's color: a reading that is no longer current. */
  hollow?: boolean;
}) {
  return hollow ? (
    <circle
      cx={at[0]}
      cy={at[1]}
      r={3.5}
      fill={ink.surface}
      stroke={fill}
      strokeWidth={2}
    />
  ) : (
    <circle
      cx={at[0]}
      cy={at[1]}
      r={4}
      fill={fill}
      stroke={ink.surface}
      strokeWidth={2}
    />
  );
}

const s = stylex.create({
  surface: {
    position: "relative",
    height: "100%",
    touchAction: "pan-y",
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTouchCallout: "none",
    WebkitTapHighlightColor: "transparent",
    borderRadius: 4,
    outline: "none",
  },
  ring: {
    outlineStyle: "solid",
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: 2,
  },
  svg: { display: "block", overflow: "visible" },
  hidden: {
    position: "absolute",
    width: 1,
    height: 1,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
  },
});

/**
 * Moves label middles at least `pitch` apart and inside `top` to `bottom`.
 * Labels that would touch form a group, centered on where their lines end,
 * so a crowd spreads both ways rather than all down.
 */
function spreadLabels(
  wanted: ReadonlyArray<number>,
  top: number,
  bottom: number,
  pitch: number,
): Array<number> {
  const order = wanted
    .map((_, i) => i)
    .sort((a, b) => (wanted[a] ?? 0) - (wanted[b] ?? 0));
  const groups: Array<{ members: Array<number>; start: number }> = [];
  const place = (group: { members: Array<number>; start: number }) => {
    const span = (group.members.length - 1) * pitch;
    const middle =
      group.members.reduce((sum, i) => sum + (wanted[i] ?? 0), 0) /
      group.members.length;
    group.start = Math.max(top, Math.min(bottom - span, middle - span / 2));
  };
  for (const i of order) {
    const group = { members: [i], start: 0 };
    place(group);
    groups.push(group);
    for (;;) {
      const last = groups.at(-1);
      const before = groups.at(-2);
      if (
        !last ||
        !before ||
        before.start + before.members.length * pitch <= last.start
      ) {
        break;
      }
      before.members.push(...last.members);
      groups.pop();
      place(before);
    }
  }
  const placed = Array.from(wanted);
  for (const group of groups) {
    group.members.forEach((i, k) => {
      placed[i] = group.start + k * pitch;
    });
  }
  return placed;
}

// Binary search the sorted times. A tie belongs to the earlier sample.
function closest(times: ReadonlyArray<number>, at: number) {
  let lo = 0;
  let hi = times.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if ((times[mid] ?? Infinity) < at) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  const after = times[lo];
  const before = times[lo - 1];
  return before !== undefined &&
    (after === undefined || at - before <= after - at)
    ? before
    : after;
}
