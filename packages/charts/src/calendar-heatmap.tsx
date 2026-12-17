import * as stylex from "@stylexjs/stylex";
import { useId, useRef } from "react";
import type { ReactNode } from "react";

import { ink, rampColor } from "./color.ts";
import { dateFormat, numberIn } from "./format.ts";
import type { DateFormatter, Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { HeatKey } from "./heatmap.tsx";
import { useMarks } from "./interaction.ts";
import { Readout } from "./readout.tsx";

/** A day's reading. */
export interface CalendarDatum {
  /** The day, as an ISO date: "2026-03-04". */
  date: string;
  value: number;
}

export interface CalendarHeatmapProps extends ChartBaseProps {
  /** One reading per day. Days without one are drawn empty. */
  data: ReadonlyArray<CalendarDatum>;
  /** The first and last day shown, ISO dates. Defaults to the data's span. */
  range?: readonly [first: string, last: string];
  /** How values are written. */
  format?: Formatter;
  /**
   * The day a week starts on: 0 Sunday, 1 Monday.
   * @default 1
   */
  weekStart?: 0 | 1;
  /**
   * How a day is written in the readout, the table, the summary and each
   * cell's name. It is given noon of the day in the reader's time zone, so a
   * formatter with no `timeZone` writes the right day wherever the reader is.
   * Defaults to weekday, month, day and year: "Wed, Mar 4, 2026".
   */
  formatDate?: DateFormatter;
  /**
   * A BCP 47 tag for the values, dates, months and weekdays it writes by
   * default. Defaults to the runtime's.
   */
  locale?: string;
  /** The readout while nothing is inspected. Defaults to the total. */
  idle?: ReactNode;
}

const day = 86_400_000;
const steps = 5;

const weekdays = [0, 1, 2, 3, 4, 5, 6] as const;
const labelColumn = 30;
const monthRow = 18;
const gap = 2;
// A cell's pitch, cell and gap, held between these: smaller cannot be
// pointed at, larger stops reading as a calendar.
const smallest = 12;
const largest = 18;

/** Days since the epoch for an ISO date, read in UTC so no zone shifts it. */
const dayOf = (date: string) =>
  Math.floor(Date.parse(`${date}T00:00:00Z`) / day);
const isoOf = (index: number) =>
  new Date(index * day).toISOString().slice(0, 10);
const weekdayOf = (index: number) => new Date(index * day).getUTCDay();
/**
 * Noon of a day in the reader's zone, what `formatDate` is given: midnight
 * UTC is the day before west of Greenwich, and noon UTC the day after in
 * New Zealand.
 */
const noonOf = (index: number) => {
  const date = new Date(index * day);
  return new Date(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    12,
  ).getTime();
};

const longDate: Intl.DateTimeFormatOptions = {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
};
const monthName: Intl.DateTimeFormatOptions = {
  month: "short",
  timeZone: "UTC",
};
const weekdayName: Intl.DateTimeFormatOptions = {
  weekday: "short",
  timeZone: "UTC",
};

/**
 * A reading for every day, as a calendar of weeks: a column a week, a row
 * a weekday, each day shaded on the sequential ramp by its share of the
 * busiest day. Where the full span does not fit, the latest weeks show and
 * the table holds every day. The arrow keys move by day and week.
 */
export function CalendarHeatmap({
  data,
  range,
  locale,
  format = numberIn(locale),
  weekStart = 1,
  formatDate = dateFormat(longDate, locale),
  idle,
  state = "ready",
  summary,
  ...frame
}: CalendarHeatmapProps) {
  const hatch = useId();
  const formatMonth = dateFormat(monthName, locale);
  const formatWeekday = dateFormat(weekdayName, locale);
  const readings = new Map<number, number>();
  for (const item of data) {
    const at = dayOf(item.date);
    if (
      Number.isFinite(item.value) &&
      Number.isFinite(at) &&
      (!range || (item.date >= range[0] && item.date <= range[1]))
    ) {
      readings.set(at, item.value);
    }
  }
  const known = [...readings.keys()];
  const first = range ? dayOf(range[0]) : Math.min(...known);
  const last = range ? dayOf(range[1]) : Math.max(...known);
  const valid =
    Number.isFinite(first) && Number.isFinite(last) && last >= first;
  const gridStart = valid
    ? first - ((weekdayOf(first) - weekStart + 7) % 7)
    : 0;
  const weeks = valid ? Math.ceil((last - gridStart + 1) / 7) : 0;
  const most = Math.max(0, ...readings.values());
  const total = [...readings.values()].reduce((sum, value) => sum + value, 0);
  const pitchFor = (width: number) =>
    Math.min(
      largest,
      Math.max(
        smallest,
        Math.floor((width - labelColumn) / Math.max(1, weeks)),
      ),
    );
  const shownFor = (width: number) =>
    Math.min(
      weeks,
      Math.max(1, Math.floor((width - labelColumn) / pitchFor(width))),
    );
  const heightFor = (width: number) => monthRow + 7 * pitchFor(width);

  // Keys are the days in the range; the keyboard moves within those drawn.
  const days = valid
    ? Array.from({ length: last - first + 1 }, (_, i) => first + i)
    : [];
  const keys = days.map(isoOf);
  // The first day drawn, which the narrowest widths move later.
  const visibleFrom = useRef(first);
  const marks = useMarks({
    keys,
    initial: keys.at(-1),
    move: (current, key) => {
      const at = dayOf(current);
      const delta =
        key === "ArrowLeft"
          ? -7
          : key === "ArrowRight"
            ? 7
            : key === "ArrowUp"
              ? -1
              : key === "ArrowDown"
                ? 1
                : undefined;
      if (key === "Home") {
        return isoOf(visibleFrom.current);
      }
      if (key === "End") {
        return isoOf(last);
      }
      if (delta === undefined) {
        return undefined;
      }
      return isoOf(Math.min(last, Math.max(visibleFrom.current, at + delta)));
    },
  });
  const valueOn = (index: number) => readings.get(index) ?? null;
  const write = (value: number | null) =>
    value === null ? "No reading" : format(value);
  const stepOf = (value: number | null) =>
    value === null || value <= 0 || most <= 0
      ? 0
      : Math.max(1, Math.ceil((value / most) * steps));
  const resolved =
    state === "ready" && (!valid || !known.length) ? "empty" : state;
  const active = marks.active === null ? null : dayOf(marks.active);
  const busiest = known.find((index) => readings.get(index) === most);
  return (
    <ChartFrame
      {...frame}
      state={resolved}
      height={heightFor}
      // heightFor in CSS, of the plot's width: the same whole-pixel pitch,
      // so the plot holds its height before it is measured.
      heightRule={`calc(${monthRow}px + 7 * clamp(${smallest}px, round(down, (100cqi - ${labelColumn}px) / ${Math.max(1, weeks)}, 1px), ${largest}px))`}
      // Below the last of these widths not every week fits, and the caption
      // counts the weeks that do: one more at each.
      breakpoints={() =>
        Array.from(
          { length: weeks },
          (_, i) => labelColumn + smallest * (i + 1),
        )
      }
      summary={
        summary ??
        (valid
          ? `Calendar of ${days.length} days from ${formatDate(noonOf(first))} to ${formatDate(noonOf(last))}, ${format(total)} in all. The busiest day is ${busiest === undefined ? "none" : `${formatDate(noonOf(busiest))}, ${format(most)}`}.`
          : "Calendar with no days.")
      }
      caption={(width) =>
        width > 0 && shownFor(width) < weeks
          ? `Latest ${shownFor(width)} weeks shown. The total and table cover ${formatDate(noonOf(first))} to ${formatDate(noonOf(last))}.`
          : null
      }
      legend={<HeatKey most={most} format={format} />}
      readout={
        active !== null ? (
          <Readout
            value={write(valueOn(active))}
            detail={formatDate(noonOf(active))}
          />
        ) : (
          <Readout idle={idle ?? `${format(total)} in all`} />
        )
      }
      table={{
        columns: [{ label: "Day" }, { label: "Value", numeric: true }],
        rows: days.map((index) => ({
          key: isoOf(index),
          cells: [formatDate(noonOf(index)), write(valueOn(index))],
        })),
      }}
    >
      {(width) => {
        const pitch = pitchFor(width);
        const shown = shownFor(width);
        const firstWeek = weeks - shown;
        visibleFrom.current = Math.max(first, gridStart + firstWeek * 7);
        const cell = pitch - gap;
        const height = heightFor(width);
        // A month's name over the week holding its 1st, and the first
        // week's month where its own name would come too late to place it.
        const months: Array<{ week: number; label: string }> = [];
        for (let week = firstWeek; week < weeks; week++) {
          for (let row = 0; row < 7; row++) {
            const index = gridStart + week * 7 + row;
            if (
              index >= first &&
              index <= last &&
              new Date(index * day).getUTCDate() === 1
            ) {
              months.push({ week, label: formatMonth(index * day) });
              break;
            }
          }
        }
        const opening = months[0];
        if (!opening || opening.week - firstWeek >= 3) {
          months.unshift({
            week: firstWeek,
            label: formatMonth(visibleFrom.current * day),
          });
        }
        return (
          <div
            role="grid"
            aria-label={
              typeof frame.title === "string" ? frame.title : "Calendar"
            }
            {...marks.container}
            {...stylex.props(s.surface)}
          >
            <svg
              role="none"
              width={width}
              height={height}
              {...stylex.props(s.svg)}
            >
              <defs>
                <pattern
                  id={hatch}
                  width="4"
                  height="4"
                  patternUnits="userSpaceOnUse"
                >
                  <path d="M0 4L4 0" stroke={ink.strong} />
                </pattern>
              </defs>
              <g aria-hidden="true">
                {months.map((month) => (
                  <text
                    key={`${month.week}-${month.label}`}
                    x={labelColumn + (month.week - firstWeek) * pitch}
                    y={monthRow / 2 - 1}
                    dominantBaseline="central"
                    fill={ink.muted}
                  >
                    {month.label}
                  </text>
                ))}
                {[1, 3, 5].map((row) => (
                  <text
                    key={row}
                    x={0}
                    y={monthRow + row * pitch + cell / 2}
                    dominantBaseline="central"
                    fill={ink.muted}
                  >
                    {formatWeekday((gridStart + row) * day)}
                  </text>
                ))}
              </g>
              {weekdays.map((row) => (
                <g key={row} role="row">
                  {Array.from({ length: shown }, (_, column) => {
                    const index = gridStart + (firstWeek + column) * 7 + row;
                    if (index < first || index > last) {
                      return null;
                    }
                    const key = isoOf(index);
                    const value = valueOn(index);
                    const step = stepOf(value);
                    return (
                      <rect
                        key={key}
                        role="gridcell"
                        aria-label={`${formatDate(noonOf(index))}: ${write(value)}`}
                        {...marks.mark(key)}
                        x={labelColumn + column * pitch}
                        y={monthRow + row * pitch}
                        width={cell}
                        height={cell}
                        rx={2}
                        fill={
                          value === null
                            ? `url(#${hatch})`
                            : step === 0
                              ? ink.selected
                              : rampColor(step)
                        }
                        stroke={
                          marks.ring === key
                            ? ink.focus
                            : marks.active === key
                              ? ink.text
                              : "none"
                        }
                        strokeWidth={marks.ring === key ? 2 : 1.5}
                        {...stylex.props(s.cell)}
                      />
                    );
                  })}
                </g>
              ))}
            </svg>
          </div>
        );
      }}
    </ChartFrame>
  );
}

const s = stylex.create({
  svg: { display: "block", overflow: "visible" },
  surface: {
    touchAction: "pan-y",
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTouchCallout: "none",
    WebkitTapHighlightColor: "transparent",
  },
  cell: { outline: "none" },
});
