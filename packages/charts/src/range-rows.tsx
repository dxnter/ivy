import { Delta } from "@dxnter/ui";
import { media } from "@dxnter/ui/media.stylex";
import { color, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { chartColor } from "./color.ts";
import type { ChartColor } from "./color.ts";
import type { Formatter } from "./format.ts";
import { logScale, position, roundScale } from "./scale.ts";
import type { Scale } from "./scale.ts";
import type { Sentiment } from "./small-multiples.tsx";
import { useWidth } from "./use-width.ts";

// A micro-text character's width, near enough to space tick labels.
const labelCharacter = 6.4;

/** A row of RangeRows: one series' spread, from a low end to a high end. */
export interface RangeRow {
  name: string;
  /** Lines of context under the name, such as how many readings the range is of. */
  detail?: string | ReadonlyArray<string>;
  /** A small element before the name that says what the row is: an icon. */
  mark?: ReactNode;
  /** Where the name links to. */
  href?: string;
  low: number;
  high: number;
  /** The high end a period before, drawn as a gray tick to compare with. */
  previous?: number | null;
  /** The high end's move from the period before. */
  change?: {
    label: string;
    direction?: "up" | "down" | "flat";
    sentiment?: Sentiment;
  };
}

export interface RangeRowsProps {
  /** What the list shows, as its accessible name: "Response time by route". */
  label: string;
  rows: ReadonlyArray<RangeRow>;
  /** How readings are written. */
  format: Formatter;
  /** How the scale's ticks are written, where they read rounder. */
  tickFormat?: Formatter;
  /**
   * `log` compares readings orders of magnitude apart, such as milliseconds
   * beside seconds; `linear` compares readings of one size.
   * @default "log"
   */
  scale?: "log" | "linear";
  /** The scale's ends. Defaults to round values around every row. */
  domain?: readonly [number, number];
  /** What the low end, the high end and the previous tick are called. */
  names: { low: string; high: string; previous: string };
  /** @default 1 */
  color?: ChartColor;
  /**
   * Shown when there are no rows.
   * @default "Nothing to show yet."
   */
  emptyMessage?: ReactNode;
}

/**
 * Each row's spread on one shared scale: a dot at the low end, a bar to the
 * high end, and the high end a period before as a gray tick. Readings of
 * any size compare down the list at a glance.
 */
export function RangeRows({
  label,
  rows,
  format,
  tickFormat = format,
  scale: kind = "log",
  domain,
  names,
  color: slot = 1,
  emptyMessage = "Nothing to show yet.",
}: RangeRowsProps) {
  const [axis, axisWidth] = useWidth<HTMLSpanElement>();
  if (!rows.length) {
    return <p {...stylex.props(s.empty)}>{emptyMessage}</p>;
  }
  const fill = chartColor(slot);
  const readings = rows.flatMap((row) =>
    [row.low, row.high, row.previous].filter(
      (value): value is number =>
        value != null &&
        Number.isFinite(value) &&
        (kind === "linear" || value > 0),
    ),
  );
  const unavailable = kind === "log" && readings.length === 0;
  const [low, high] = domain ?? [Math.min(...readings), Math.max(...readings)];
  const scale: Scale =
    kind === "log"
      ? unavailable
        ? logScale(1, 10)
        : logScale(
            Math.max(low, Number.MIN_VALUE),
            Math.max(high, Math.min(Number.MAX_VALUE, low * 10)),
          )
      : roundScale(Math.min(0, low), high);
  const at = (value: number) =>
    `${Math.min(100, Math.max(0, position(scale, value) * 100))}%`;
  const marked = rows.some((row) => row.mark != null);
  // Label every tick that has room: where labels would touch, every second
  // or third one, keeping every guide.
  const longest = Math.max(
    ...scale.ticks.map((tick) => tickFormat(tick).length),
  );
  const spacing = axisWidth / Math.max(1, scale.ticks.length - 1);
  const every =
    axisWidth > 0
      ? Math.max(1, Math.ceil((longest * labelCharacter + 8) / spacing))
      : 1;
  return (
    <div {...stylex.props(s.wrap)}>
      {unavailable && (
        <p {...stylex.props(s.empty)}>
          No positive readings for a logarithmic scale.
        </p>
      )}
      <ul aria-label={label} {...stylex.props(s.list)}>
        <li aria-hidden="true" {...stylex.props(s.row, s.axis)}>
          <span {...stylex.props(s.axisName)} />
          <span ref={axis} {...stylex.props(s.plot)}>
            {!unavailable &&
              scale.ticks.map((tick, i) =>
                i % every === 0 ? (
                  <span
                    key={tick}
                    {...stylex.props(
                      s.tickLabel(at(tick)),
                      // The end labels stay inside the plot's edges.
                      i === 0 && s.tickFirst,
                      i === scale.ticks.length - 1 && s.tickLast,
                    )}
                  >
                    {tickFormat(tick)}
                  </span>
                ) : null,
              )}
          </span>
        </li>
        {rows.map((row) => (
          <li key={row.name} {...stylex.props(s.row)}>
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
                {[row.detail ?? []].flat().map((line) => (
                  <span key={line} {...stylex.props(s.caption)}>
                    {line}
                  </span>
                ))}
              </div>
            </div>
            <div aria-hidden="true" {...stylex.props(s.plot)}>
              {!unavailable &&
                scale.ticks.map((tick) => (
                  <span key={tick} {...stylex.props(s.tick(at(tick)))} />
                ))}
              {row.previous != null &&
                Number.isFinite(row.previous) &&
                (kind === "linear" || row.previous > 0) && (
                  <span {...stylex.props(s.previous(at(row.previous)))} />
                )}
              {!unavailable &&
                Number.isFinite(row.low) &&
                Number.isFinite(row.high) &&
                (kind === "linear" || (row.low > 0 && row.high > 0)) && (
                  <>
                    <span
                      {...stylex.props(
                        s.span(
                          at(row.low),
                          `calc(${at(row.high)} - ${at(row.low)})`,
                          fill,
                        ),
                      )}
                    />
                    <span {...stylex.props(s.low(at(row.low), fill))} />
                    <span {...stylex.props(s.high(at(row.high), fill))} />
                  </>
                )}
            </div>
            <div {...stylex.props(s.reading)}>
              <span {...stylex.props(s.hidden)}>{`${names.low} `}</span>
              <span {...stylex.props(s.lowValue)}>{format(row.low)}</span>
              <span aria-hidden="true">{" · "}</span>
              <span {...stylex.props(s.hidden)}>{`, ${names.high} `}</span>
              {format(row.high)}
            </div>
            <span {...stylex.props(s.change)}>
              {row.change && (
                <>
                  <span {...stylex.props(s.hidden)}>
                    {`${names.high} change `}
                  </span>
                  <Delta {...row.change} />
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
      <ul aria-hidden="true" {...stylex.props(s.key)}>
        <li {...stylex.props(s.keyItem)}>
          <span {...stylex.props(s.keyMark)}>
            <span {...stylex.props(s.low("50%", fill))} />
          </span>
          {names.low}
        </li>
        <li {...stylex.props(s.keyItem)}>
          <span {...stylex.props(s.keyMark)}>
            <span {...stylex.props(s.high("50%", fill))} />
          </span>
          {names.high}
        </li>
        <li {...stylex.props(s.keyItem)}>
          <span {...stylex.props(s.keyMark)}>
            <span {...stylex.props(s.previous("50%"))} />
          </span>
          {names.previous}
        </li>
      </ul>
    </div>
  );
}

const phone = "@media (max-width: 560px)";

const s = stylex.create({
  wrap: { display: "flex", flexDirection: "column", gap: 8, minWidth: 0 },
  list: {
    display: "flex",
    flexDirection: "column",
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  // Name, range, readings and change on one line; on a phone the name takes
  // the width, and the range sits beneath it beside the readings, at one
  // width in every row so the shared scale lines up down the list.
  row: {
    display: "grid",
    gridTemplateColumns: {
      default: "minmax(8rem, 1fr) minmax(6rem, 2fr) 7.5rem 4rem",
      [phone]: "minmax(0, 1fr) 7.5rem",
    },
    gridTemplateAreas: {
      default: '"name plot reading change"',
      [phone]: '"name name" "plot reading" "plot change"',
    },
    alignItems: "center",
    columnGap: 12,
    rowGap: 4,
    paddingBlock: 8,
    borderBottomWidth: { default: 1, ":last-child": 0 },
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
  },
  axis: {
    paddingBlock: 0,
    borderBottomWidth: 0,
    // On a phone the scale sits over the plots alone, beside no reading.
    gridTemplateAreas: {
      default: '"name plot reading change"',
      [phone]: '"plot reading"',
    },
  },
  axisName: { display: { default: "block", [phone]: "none" } },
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
    minWidth: 0,
    overflowWrap: "anywhere",
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
  plot: {
    gridArea: "plot",
    position: "relative",
    height: 16,
    minWidth: 0,
  },
  tick: (left: string) => ({
    position: "absolute",
    top: 0,
    left,
    width: 1,
    height: "100%",
    backgroundColor: color.strokeSubtle,
  }),
  tickLabel: (left: string) => ({
    position: "absolute",
    left,
    transform: "translateX(-50%)",
    whiteSpace: "nowrap",
    fontSize: text.microSize,
    lineHeight: text.microLeading,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  }),
  tickFirst: { transform: "none" },
  tickLast: { transform: "translateX(-100%)" },
  span: (left: string, width: string, fill: string) => ({
    position: "absolute",
    top: "calc(50% - 2px)",
    left,
    width,
    height: 4,
    borderRadius: 2,
    backgroundColor: fill,
    opacity: 0.4,
  }),
  low: (left: string, fill: string) => ({
    position: "absolute",
    top: "calc(50% - 4px)",
    left: `calc(${left} - 4px)`,
    width: 8,
    height: 8,
    borderRadius: "50%",
    backgroundColor: fill,
  }),
  high: (left: string, fill: string) => ({
    position: "absolute",
    top: "calc(50% - 6px)",
    left: `calc(${left} - 1px)`,
    width: 2,
    height: 12,
    borderRadius: 1,
    backgroundColor: fill,
  }),
  previous: (left: string) => ({
    position: "absolute",
    top: 0,
    left: `calc(${left} - 1px)`,
    width: 2,
    height: "100%",
    borderRadius: 1,
    backgroundColor: color.textMuted,
  }),
  reading: {
    gridArea: "reading",
    textAlign: "end",
    whiteSpace: "nowrap",
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    fontWeight: 500,
    color: color.textPrimary,
    fontVariantNumeric: "tabular-nums",
  },
  lowValue: { color: color.textSecondary, fontWeight: 400 },
  change: {
    gridArea: "change",
    textAlign: "end",
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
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
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
  },
  keyItem: { display: "flex", alignItems: "center", gap: 6 },
  keyMark: { position: "relative", width: 12, height: 12 },
  hidden: {
    position: "absolute",
    width: 1,
    height: 1,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
  },
  empty: {
    margin: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
});
