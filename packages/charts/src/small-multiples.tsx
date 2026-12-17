import { Delta } from "@dxnter/ui";
import { media } from "@dxnter/ui/media.stylex";
import { color, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import type { ReactNode } from "react";

import type { ChartColor } from "./color.ts";
import { timesIn } from "./format.ts";
import type { DateFormatter, Formatter } from "./format.ts";
import { Sparkline } from "./sparkline.tsx";
import { useTimeZone } from "./use-time-zone.ts";

/** Whether a change is good news, which colors it. */
export type Sentiment = "positive" | "negative" | "neutral";

/** A row of SmallMultiples: one series on its own line. */
export interface SmallMultiple {
  name: string;
  /** Context under the name: a window's statistic, such as "p95 0.89 s". */
  statistic?: string;
  /** A small element before the name that says what the row is: an icon. */
  mark?: ReactNode;
  /** Where the name links to. */
  href?: string;
  /** The readings in order; null is a gap. */
  values: ReadonlyArray<number | null>;
  /** When each reading was taken, epoch milliseconds. */
  timestamps?: ReadonlyArray<number>;
  /** The latest reading, formatted, or why there is none. */
  current: string;
  /** How this row's readings are written, where it differs from the list's. */
  format?: Formatter;
  /** The row's line color, where it differs from the list's. */
  color?: ChartColor;
  /**
   * The move from the previous period. `score` orders the list when it is
   * sorted by change: higher first.
   */
  change?: {
    label: string;
    direction?: "up" | "down" | "flat";
    sentiment?: Sentiment;
    score?: number;
  };
}

export interface SmallMultiplesProps {
  /** What the list shows, as its accessible name: "Response time by route". */
  label: string;
  rows: ReadonlyArray<SmallMultiple>;
  /** How readings are written. */
  format: Formatter;
  /** How an inspected reading's time is written. Defaults to day and time. */
  formatTime?: DateFormatter;
  /** A BCP 47 tag for the times it writes by default. Defaults to the runtime's. */
  locale?: string;
  /**
   * The time zone its default times are written in, such as `"UTC"`.
   * Defaults to the reader's.
   */
  timeZone?: string;
  /** The span every row is drawn across, epoch milliseconds. */
  timeRange?: readonly [number, number];
  /**
   * Every row's line color.
   * @default 1
   */
  color?: ChartColor;
  /**
   * The order given, or the largest change first.
   * @default "given"
   */
  order?: "given" | "change";
  /**
   * One scale for every row, such as 0 to 100% of each limit. Without it,
   * each row is drawn on its own scale from zero, so a series of thousands
   * does not flatten one of tens.
   */
  valueRange?: readonly [number, number];
  /** A level marked across every row, such as the limit itself. */
  rule?: number;
  /**
   * Shown when there are no rows.
   * @default "Nothing to show yet."
   */
  emptyMessage?: ReactNode;
}

/**
 * Many series, each on a line of its own: the name, a sparkline, the
 * latest reading and the change. Rows are read the same way across, so a
 * column of them compares at a glance; each line is inspectable, and the
 * reading follows it.
 */
export function SmallMultiples({
  label,
  rows,
  format,
  formatTime: formatTimeProp,
  locale,
  timeZone,
  timeRange,
  color: slot = 1,
  order = "given",
  valueRange,
  rule,
  emptyMessage = "Nothing to show yet.",
}: SmallMultiplesProps) {
  const zone = useTimeZone(timeZone);
  const formatTime = formatTimeProp ?? timesIn(locale, zone).moment;
  const listed =
    order === "change"
      ? rows.toSorted(
          (a, b) =>
            (b.change?.score ?? Number.NEGATIVE_INFINITY) -
            (a.change?.score ?? Number.NEGATIVE_INFINITY),
        )
      : rows;
  if (!listed.length) {
    return <p {...stylex.props(s.empty)}>{emptyMessage}</p>;
  }
  const marked = listed.some((row) => row.mark != null);
  return (
    <ul aria-label={label} {...stylex.props(s.list)}>
      {listed.map((row) => (
        <Row
          key={row.name}
          row={row}
          label={label}
          format={row.format ?? format}
          formatTime={formatTime}
          timeRange={timeRange}
          color={row.color ?? slot}
          valueRange={valueRange}
          rule={rule}
          marked={marked}
        />
      ))}
    </ul>
  );
}

function Row({
  row,
  label,
  format,
  formatTime,
  timeRange,
  color: slot,
  valueRange,
  rule,
  marked,
}: {
  row: SmallMultiple;
  label: string;
  format: Formatter;
  formatTime: DateFormatter;
  timeRange: readonly [number, number] | undefined;
  color: ChartColor;
  valueRange: readonly [number, number] | undefined;
  rule: number | undefined;
  marked: boolean;
}) {
  const [inspected, setInspected] = useState<number | null>(null);
  const [announce, setAnnounce] = useState(false);
  const highest = Math.max(
    0,
    ...row.values.map((value) =>
      value !== null && Number.isFinite(value) ? value : 0,
    ),
  );
  const value = inspected === null ? null : row.values[inspected];
  const at = inspected === null ? undefined : row.timestamps?.[inspected];

  return (
    <li {...stylex.props(s.row)}>
      <div {...stylex.props(s.name)}>
        {marked && (
          <span aria-hidden="true" {...stylex.props(s.mark)}>
            {row.mark}
          </span>
        )}
        <div {...stylex.props(s.label)}>
          <span {...stylex.props(s.title, s.truncate)}>
            {row.href ? (
              <a href={row.href} {...stylex.props(s.link)}>
                {row.name}
              </a>
            ) : (
              row.name
            )}
          </span>
          {row.statistic && (
            <span {...stylex.props(s.caption, s.truncate)}>
              {row.statistic}
            </span>
          )}
        </div>
      </div>
      <div {...stylex.props(s.plot)}>
        <Sparkline
          values={row.values}
          {...(row.timestamps ? { timestamps: row.timestamps } : {})}
          {...(timeRange ? { timeRange } : {})}
          valueRange={valueRange ?? [0, highest * 1.1 || 1]}
          {...(rule !== undefined ? { rule } : {})}
          label={`${row.name}, ${label}`}
          color={slot}
          // On one fixed scale the fill down to its start is what tells
          // rows apart: 30% and 60% are otherwise two flat lines.
          area={valueRange !== undefined}
          height={32}
          onInspect={(index, keyboard) => {
            setInspected(index);
            setAnnounce(keyboard);
          }}
        />
      </div>
      <div aria-live={announce ? "polite" : "off"} {...stylex.props(s.reading)}>
        <span {...stylex.props(s.value)}>
          {value !== null && value !== undefined && Number.isFinite(value)
            ? format(value)
            : row.current}
        </span>
        {at !== undefined && (
          <span {...stylex.props(s.caption)}>{formatTime(at)}</span>
        )}
      </div>
      <span {...stylex.props(s.change)}>
        {row.change && <Delta {...row.change} />}
      </span>
    </li>
  );
}

const phone = "@media (max-width: 560px)";

const s = stylex.create({
  list: {
    display: "flex",
    flexDirection: "column",
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  // Name, line, reading and change on one line; on a phone the line takes a
  // row of its own beneath the name and the reading.
  row: {
    display: "grid",
    gridTemplateColumns: {
      default:
        "minmax(7rem, 1.2fr) minmax(6rem, 2fr) minmax(4.5rem, auto) 4rem",
      [phone]: "minmax(0, 1fr) auto",
    },
    gridTemplateAreas: {
      default: '"name plot reading change"',
      [phone]: '"name reading" "plot change"',
    },
    alignItems: "center",
    columnGap: 12,
    rowGap: 4,
    paddingBlock: 8,
    borderBottomWidth: { default: 1, ":last-child": 0 },
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
  },
  name: {
    gridArea: "name",
    display: "flex",
    alignItems: "center",
    gap: 8,
    minWidth: 0,
  },
  mark: {
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    width: 20,
    height: 20,
    color: color.textMuted,
  },
  label: { display: "flex", flexDirection: "column", minWidth: 0 },
  title: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    fontWeight: 500,
    color: color.textPrimary,
  },
  truncate: {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  link: {
    color: "inherit",
    textDecorationLine: {
      default: "none",
      ":hover": {
        default: "none",
        [media.hover]: "underline",
      },
    },
    borderRadius: 2,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: 2,
  },
  caption: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
  plot: { gridArea: "plot", minWidth: 0 },
  reading: {
    gridArea: "reading",
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    whiteSpace: "nowrap",
  },
  value: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    fontWeight: 500,
    color: color.textPrimary,
    fontVariantNumeric: "tabular-nums",
  },
  change: {
    gridArea: "change",
    textAlign: "end",
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontVariantNumeric: "tabular-nums",
  },
  empty: {
    margin: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
});
