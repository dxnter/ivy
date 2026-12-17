import { color, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useRef } from "react";
import type { ReactNode } from "react";

import { dateFormat, numberFormat } from "./format.ts";
import type { DateFormatter, Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { useMarks } from "./interaction.ts";
import { Readout } from "./readout.tsx";

/** What a tracked thing was on a day: working, working poorly, or not. */
export type StatusState = "up" | "degraded" | "down";

/** One day of a row: its date and the one state it held. */
export interface StatusDay {
  /** The day, as an ISO date: "2026-03-04". */
  date: string;
  /** The day's state, or null for a day with no reading. */
  state: StatusState | null;
  /** What happened that day, read out with the state: "Slow checkout from 2 to 3 PM". */
  note?: string;
}

/** A tracked thing, such as a service, and its days. */
export interface StatusRow {
  /** What the row tracks: "Checkout". */
  label: string;
  /**
   * Its days, in any order. A day of the window missing from the list has
   * no reading, the same as a null state.
   */
  days: ReadonlyArray<StatusDay>;
  /**
   * The row's uptime as a fraction, where it is measured more finely than
   * by the day, such as by the minute. Defaults to the share of days with a
   * reading that were not down.
   */
  uptime?: number;
}

export interface StatusHistoryProps extends ChartBaseProps {
  /** One row per tracked thing, top to bottom. */
  rows: ReadonlyArray<StatusRow>;
  /**
   * How many days the window holds, ending on the latest day of any row.
   * @default 90
   */
  days?: 30 | 90;
  /** How each row's uptime is written. Defaults to a percentage: 98.89%. */
  formatUptime?: Formatter;
  /**
   * How a day is written in the readout, the table, the summary and each
   * mark's name. It is given noon of the day in the reader's time zone.
   * Defaults to weekday, month, day and year: "Wed, Mar 4, 2026".
   */
  formatDate?: DateFormatter;
  /**
   * A BCP 47 tag for the dates and uptimes it writes by default. Defaults
   * to the runtime's.
   */
  locale?: string;
  /**
   * The readout while nothing is inspected.
   * @default "Select a day to read its state."
   */
  idle?: ReactNode;
}

const day = 86_400_000;
// A row's name and uptime above its marks, in small text.
const headHeight = 18;
const headGap = 4;
const slotHeight = 24;
const rowGap = 12;
const endsGap = 6;
const endsHeight = 14;
// A day's pitch, its mark and the gap after it. Under three pixels a mark
// is under two and cannot be told from its neighbors, so the narrowest
// widths show the latest days at this pitch instead.
const leastPitch = 3;

/**
 * How tall each state's mark stands in its slot. Severity rises with
 * height, so a down day is the tallest mark in its row with or without
 * color, and a run of good days stays a quiet baseline.
 */
const reach: Record<StatusState, number> = {
  up: 1 / 3,
  degraded: 2 / 3,
  down: 1,
};

const stateNames: Record<StatusState, string> = {
  up: "Up",
  degraded: "Degraded",
  down: "Down",
};

const states = ["up", "degraded", "down"] as const;

/** Days since the epoch for an ISO date, read in UTC so no zone shifts it. */
const dayOf = (date: string) =>
  Math.floor(Date.parse(`${date}T00:00:00Z`) / day);
const isoOf = (index: number) =>
  new Date(index * day).toISOString().slice(0, 10);
/** Noon of a day in the reader's zone, what `formatDate` is given. */
const noonOf = (index: number) => {
  const date = new Date(index * day);
  return new Date(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    12,
  ).getTime();
};

// Days are written in the zone their noon was made in, the reader's, so
// they read the same day on a server and in the browser.
const longDate: Intl.DateTimeFormatOptions = {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
};
const endDate: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
const share: Intl.NumberFormatOptions = {
  style: "percent",
  maximumFractionDigits: 2,
};

const keyOf = (row: number, column: number) => `${row}:${column}`;

const nameOf = (state: StatusState | null) =>
  state === null ? "No reading" : stateNames[state];

/**
 * The state of each tracked thing on each of the last 30 or 90 days, a
 * mark a day: up, degraded, down, or no reading. Each row ends with its
 * uptime. A mouse, a finger or the arrow keys read one day at a time,
 * with its note.
 */
export function StatusHistory({
  rows,
  days: count = 90,
  locale,
  formatUptime = numberFormat(share, locale),
  formatDate = dateFormat(longDate, locale),
  idle = "Select a day to read its state.",
  state = "ready",
  summary,
  ...frame
}: StatusHistoryProps) {
  const formatEnd = dateFormat(endDate, locale);
  const dated = rows.flatMap((row) =>
    row.days.map((item) => dayOf(item.date)).filter(Number.isFinite),
  );
  const last = dated.length ? Math.max(...dated) : Number.NaN;
  const first = last - count + 1;
  const valid = Number.isFinite(last);
  const window = valid
    ? Array.from({ length: count }, (_, i) => first + i)
    : [];
  const lines = rows.map((row) => {
    const byDay = new Map<number, StatusDay>();
    for (const item of row.days) {
      const at = dayOf(item.date);
      if (at >= first && at <= last) {
        byDay.set(at, item);
      }
    }
    const cells = window.map((index) => ({
      index,
      state: byDay.get(index)?.state ?? null,
      note: byDay.get(index)?.note,
    }));
    const tally = (wanted: StatusState) =>
      cells.filter((cell) => cell.state === wanted).length;
    const observed = cells.filter((cell) => cell.state !== null).length;
    return {
      label: row.label,
      cells,
      down: tally("down"),
      degraded: tally("degraded"),
      missing: count - observed,
      uptime:
        row.uptime ??
        (observed ? (observed - tally("down")) / observed : Number.NaN),
    };
  });
  const keys = lines.flatMap((_, row) =>
    window.map((__, column) => keyOf(row, column)),
  );
  // The first column drawn, which the narrowest widths move later.
  const visibleFrom = useRef(0);
  const marks = useMarks({
    keys,
    initial: keyOf(0, count - 1),
    move: (current, key) => {
      const [row = 0, column = 0] = current.split(":").map(Number);
      const from = visibleFrom.current;
      const next =
        key === "ArrowLeft"
          ? [row, column - 1]
          : key === "ArrowRight"
            ? [row, column + 1]
            : key === "ArrowUp"
              ? [row - 1, column]
              : key === "ArrowDown"
                ? [row + 1, column]
                : key === "Home"
                  ? [row, from]
                  : key === "End"
                    ? [row, count - 1]
                    : undefined;
      if (!next) {
        return undefined;
      }
      const [r = 0, c = 0] = next;
      return keyOf(
        Math.min(lines.length - 1, Math.max(0, r)),
        Math.min(count - 1, Math.max(from, c)),
      );
    },
  });
  const uptimeText = (uptime: number) =>
    Number.isFinite(uptime) ? formatUptime(uptime) : "No readings";
  const dayText = (index: number) => formatDate(noonOf(index));
  const cellText = (cell: {
    state: StatusState | null;
    note?: string | undefined;
  }) => `${nameOf(cell.state)}${cell.note ? `. ${cell.note}` : ""}`;
  const pitchOf = (width: number) => width / Math.max(1, count);
  const shownFor = (width: number) =>
    pitchOf(width) >= leastPitch
      ? count
      : Math.max(1, Math.floor((width + 1) / leastPitch));
  const height =
    lines.length * (headHeight + headGap + slotHeight) +
    Math.max(0, lines.length - 1) * rowGap +
    endsGap +
    endsHeight;
  const resolved =
    state === "ready" && (!valid || !lines.length) ? "empty" : state;
  const [activeRow, activeColumn] =
    marks.active === null ? [] : marks.active.split(":").map(Number);
  const activeLine = activeRow === undefined ? undefined : lines[activeRow];
  const activeCell =
    activeColumn === undefined ? undefined : activeLine?.cells[activeColumn];
  return (
    <ChartFrame
      {...frame}
      state={resolved}
      height={height}
      summary={
        summary ??
        (valid
          ? `${lines.length} ${lines.length === 1 ? "row" : "rows"} over ${count} days, from ${dayText(first)} to ${dayText(last)}. ${lines
              .map(
                (line) =>
                  `${line.label}: ${Number.isFinite(line.uptime) ? `${formatUptime(line.uptime)} uptime` : "no readings"}, ${line.down} ${line.down === 1 ? "day" : "days"} down, ${line.degraded} degraded, ${line.missing} without a reading.`,
              )
              .join(" ")}`
          : "Status history with no days.")
      }
      caption={(width) =>
        width > 0 && shownFor(width) < count
          ? `Latest ${shownFor(width)} days shown. Uptime and the table cover all ${count}.`
          : null
      }
      // Below the last of these widths not every day fits, and the caption
      // counts the days that do: one more at each.
      breakpoints={() =>
        Array.from({ length: count }, (_, i) => leastPitch * (i + 1) - 1)
      }
      legend={<StatusKey />}
      readout={
        activeLine && activeCell ? (
          <Readout
            value={nameOf(activeCell.state)}
            detail={[
              activeLine.label,
              dayText(activeCell.index),
              ...(activeCell.note ? [activeCell.note] : []),
            ].join(" · ")}
          />
        ) : (
          <Readout idle={idle} />
        )
      }
      table={{
        columns: [
          { label: "Day" },
          ...lines.map((line) => ({ label: line.label })),
        ],
        rows: [
          ...window.map((index, column) => ({
            key: isoOf(index),
            cells: [
              dayText(index),
              ...lines.map((line) => {
                const cell = line.cells[column];
                return cell ? cellText(cell) : "No reading";
              }),
            ],
          })),
          {
            key: "uptime",
            cells: ["Uptime", ...lines.map((line) => uptimeText(line.uptime))],
          },
        ],
      }}
    >
      {(width) => {
        const shown = shownFor(width);
        const from = count - shown;
        visibleFrom.current = from;
        // Two pixels between wide marks, one between narrow ones.
        const gap = width / shown >= 6 ? 2 : 1;
        return (
          <div {...stylex.props(s.plot)}>
            <div
              role="grid"
              aria-label={
                typeof frame.title === "string" ? frame.title : "Status history"
              }
              {...marks.container}
              {...stylex.props(s.grid)}
            >
              {lines.map((line, row) => (
                <div key={line.label} role="row" {...stylex.props(s.row)}>
                  <div role="rowheader" {...stylex.props(s.head)}>
                    <span {...stylex.props(s.label)}>{line.label}</span>
                    <span aria-hidden="true" {...stylex.props(s.uptime)}>
                      {Number.isFinite(line.uptime)
                        ? formatUptime(line.uptime)
                        : "–"}
                    </span>
                    <span {...stylex.props(s.hidden)}>
                      {Number.isFinite(line.uptime)
                        ? `${formatUptime(line.uptime)} uptime`
                        : "No readings"}
                    </span>
                  </div>
                  <div {...stylex.props(s.marks(gap))}>
                    {line.cells.slice(from).map((cell, i) => {
                      const column = from + i;
                      const key = keyOf(row, column);
                      return (
                        <span
                          key={key}
                          role="gridcell"
                          aria-label={`${line.label}, ${dayText(cell.index)}: ${cellText(cell)}`}
                          data-state={cell.state ?? "none"}
                          {...marks.mark(key)}
                          {...stylex.props(
                            s.slot,
                            cell.state === null && s.missing,
                            marks.active === key && s.active,
                            marks.ring === key && s.ring,
                          )}
                        >
                          {cell.state !== null && (
                            <span
                              {...stylex.props(
                                s.bar,
                                s.reach(`${reach[cell.state] * 100}%`),
                                fills[cell.state],
                              )}
                            />
                          )}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div aria-hidden="true" {...stylex.props(s.ends)}>
              <span>{formatEnd(noonOf(first + from))}</span>
              <span>{formatEnd(noonOf(last))}</span>
            </div>
          </div>
        );
      }}
    </ChartFrame>
  );
}

/** What each mark means: its color and its height, and the hatching. */
function StatusKey() {
  return (
    <ul aria-label="Legend" {...stylex.props(s.key)}>
      {states.map((item) => (
        <li key={item} {...stylex.props(s.keyItem)}>
          <span aria-hidden="true" {...stylex.props(s.swatch)}>
            <span
              {...stylex.props(
                s.bar,
                s.reach(`${reach[item] * 100}%`),
                fills[item],
              )}
            />
          </span>
          {stateNames[item]}
        </li>
      ))}
      <li {...stylex.props(s.keyItem)}>
        <span aria-hidden="true" {...stylex.props(s.swatch, s.missing)} />
        No reading
      </li>
    </ul>
  );
}

const fills = stylex.create({
  up: { backgroundColor: color.successSolid },
  degraded: { backgroundColor: color.warningSolid },
  down: { backgroundColor: color.dangerSolid },
});

const s = stylex.create({
  plot: {
    display: "flex",
    flexDirection: "column",
    gap: endsGap,
  },
  grid: {
    display: "flex",
    flexDirection: "column",
    gap: rowGap,
    touchAction: "pan-y",
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTouchCallout: "none",
    WebkitTapHighlightColor: "transparent",
  },
  row: {
    display: "flex",
    flexDirection: "column",
    gap: headGap,
  },
  head: {
    position: "relative",
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 12,
    height: headHeight,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    fontVariantNumeric: "tabular-nums",
  },
  label: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    color: color.textPrimary,
  },
  uptime: { flexShrink: 0, color: color.textSecondary },
  marks: (gap: number) => ({
    display: "flex",
    gap,
    height: slotHeight,
  }),
  slot: {
    flex: "1 1 0",
    minWidth: 0,
    height: "100%",
    display: "flex",
    alignItems: "flex-end",
    borderRadius: 1,
    cursor: "crosshair",
    outline: "none",
  },
  bar: {
    width: "100%",
    borderRadius: 1,
  },
  reach: (height: string) => ({ height }),
  missing: {
    backgroundImage: `repeating-linear-gradient(135deg,transparent 0 3px,${color.strokeStrong} 3px 4px)`,
  },
  active: {
    outlineWidth: 1,
    outlineStyle: "solid",
    outlineColor: color.textPrimary,
    outlineOffset: 1,
  },
  ring: {
    outlineWidth: 2,
    outlineStyle: "solid",
    outlineColor: color.focus,
    outlineOffset: 1,
  },
  ends: {
    display: "flex",
    justifyContent: "space-between",
    gap: 8,
    height: endsHeight,
    fontSize: text.microSize,
    lineHeight: text.microLeading,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
  key: {
    display: "flex",
    flexWrap: "wrap",
    columnGap: 16,
    rowGap: 4,
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  keyItem: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textSecondary,
  },
  swatch: {
    flexShrink: 0,
    display: "flex",
    alignItems: "flex-end",
    width: 6,
    height: 12,
    borderRadius: 1,
  },
  hidden: {
    position: "absolute",
    width: 1,
    height: 1,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
  },
});
