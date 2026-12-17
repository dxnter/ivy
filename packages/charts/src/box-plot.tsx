import { color, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { labelWidth } from "./cartesian.tsx";
import { chartColor, ink } from "./color.ts";
import { numberIn } from "./format.ts";
import type { Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { useMarks } from "./interaction.ts";
import { Readout } from "./readout.tsx";
import { position, roundScale } from "./scale.ts";

/** A group of a box plot: a name and the raw samples to summarize. */
export interface BoxPlotGroup {
  /** Names the group beside its row, in the readout and the table. */
  label: string;
  /** Missing and nonfinite samples are left out and counted separately. */
  samples: ReadonlyArray<number | null>;
}

export interface BoxPlotProps extends ChartBaseProps {
  /** One row per group, in the order to draw them. */
  data: ReadonlyArray<BoxPlotGroup>;
  /**
   * How far each whisker reaches past the box, in box lengths (the
   * interquartile range): to the furthest sample within that reach.
   * Samples beyond it are outliers, drawn as dots. `Infinity` reaches the
   * least and greatest samples and leaves no outliers.
   * @default 1.5
   */
  whiskers?: number;
  /** Formats values on the axis, in the readout and the table. */
  format?: Formatter;
  /**
   * A BCP 47 tag for the values it writes where `format` is left out.
   * Defaults to the runtime's.
   */
  locale?: string;
  /** The readout while nothing is inspected. Defaults to how many groups and samples there are. */
  idle?: ReactNode;
}

/** The five numbers a box plot draws, and the samples past its whiskers. */
export interface Quartiles {
  readonly count: number;
  readonly min: number;
  readonly q1: number;
  readonly median: number;
  readonly q3: number;
  readonly max: number;
  /** Where the whiskers end: the furthest samples within their reach. */
  readonly low: number;
  readonly high: number;
  readonly outliers: ReadonlyArray<number>;
}

/** The value a fraction of the way through sorted samples, interpolated. */
function quantile(sorted: ReadonlyArray<number>, fraction: number): number {
  const at = (sorted.length - 1) * fraction;
  const below = Math.floor(at);
  const weight = at - below;
  const low = sorted[below] ?? 0;
  const high = sorted[Math.min(sorted.length - 1, below + 1)] ?? low;
  // Weighted rather than differenced, so values near the largest finite
  // number cannot overflow.
  return weight ? low * (1 - weight) + high * weight : low;
}

/**
 * The quartiles of samples sorted from least to greatest, interpolated
 * between samples, with whiskers reaching `whiskers` box lengths past the
 * box. Null when there are no samples.
 */
export function quartiles(
  sorted: ReadonlyArray<number>,
  whiskers = 1.5,
): Quartiles | null {
  const min = sorted[0];
  const max = sorted.at(-1);
  if (min === undefined || max === undefined) {
    return null;
  }
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  // An endless reach takes every sample, even past a box of no length,
  // where multiplying would give NaN.
  const open = !Number.isFinite(whiskers);
  const floor = open ? -Infinity : q1 - (q3 - q1) * whiskers;
  const ceiling = open ? Infinity : q3 + (q3 - q1) * whiskers;
  const inside = sorted.filter((value) => value >= floor && value <= ceiling);
  return {
    count: sorted.length,
    min,
    q1,
    median: quantile(sorted, 0.5),
    q3,
    max,
    low: inside[0] ?? q1,
    high: inside.at(-1) ?? q3,
    outliers: sorted.filter((value) => value < floor || value > ceiling),
  };
}

// Each group's row, as tall as a bar chart's, with the box in its middle.
const rowHeight = 32;
const boxHeight = 14;
const axisHeight = 20;
const gap = 8;

// One pixel lines on the pixel grid.
const crisp = (value: number) => Math.round(value) + 0.5;

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/**
 * Each group's spread of raw samples as a box from the first quartile to
 * the third, a line at the median, whiskers to the furthest samples within
 * 1.5 box lengths, and the samples past them as dots, on one shared scale.
 * Groups run down the page, so their names read in full on a phone and
 * many groups compare without crowding.
 */
export function BoxPlot({
  data,
  whiskers = 1.5,
  locale,
  format = numberIn(locale),
  idle,
  state = "ready",
  summary,
  ...frame
}: BoxPlotProps) {
  const rows = data.map((group, index) => {
    const sorted = group.samples
      .filter(
        (value): value is number => value !== null && Number.isFinite(value),
      )
      .sort((a, b) => a - b);
    return {
      key: String(index),
      label: group.label,
      missing: group.samples.length - sorted.length,
      stats: quartiles(sorted, whiskers),
    };
  });
  const filled = rows.flatMap((row) =>
    row.stats ? [{ ...row, stats: row.stats }] : [],
  );
  const error =
    Number.isNaN(whiskers) || whiskers < 0
      ? "Supply a whisker reach of zero or more."
      : null;
  const resolved =
    state !== "ready"
      ? state
      : !filled.length
        ? "empty"
        : error
          ? "error"
          : "ready";
  const samples = filled.reduce((sum, row) => sum + row.stats.count, 0);
  const missing = rows.reduce((sum, row) => sum + row.missing, 0);
  const outliers = filled.reduce(
    (sum, row) => sum + row.stats.outliers.length,
    0,
  );
  const marks = useMarks({ keys: rows.map((row) => row.key) });
  const active = rows.find((row) => row.key === marks.active);
  const explain = (stats: Quartiles) =>
    [
      plural(stats.count, "sample", "samples"),
      `Min ${format(stats.min)}`,
      `Q1 ${format(stats.q1)}`,
      `Median ${format(stats.median)}`,
      `Q3 ${format(stats.q3)}`,
      `Max ${format(stats.max)}`,
      plural(stats.outliers.length, "outlier", "outliers"),
    ].join(" · ");
  const byMedian = filled.toSorted((a, b) => a.stats.median - b.stats.median);
  const lowest = byMedian[0];
  const highest = byMedian.at(-1);
  const describeChart =
    lowest && highest
      ? `Box plot of ${plural(rows.length, "group", "groups")}. Medians run from ${format(lowest.stats.median)} in ${lowest.label} to ${format(highest.stats.median)} in ${highest.label}. ${plural(outliers, "sample lies", "samples lie")} past the whiskers.${missing ? ` ${missing} missing ${missing === 1 ? "sample is" : "samples are"} left out.` : ""}`
      : "Box plot with no samples.";
  const lows = filled.map((row) => row.stats.min);
  const highs = filled.map((row) => row.stats.max);
  const least = Math.min(...lows);
  const most = Math.max(...highs);
  return (
    <ChartFrame
      {...frame}
      height={Math.max(1, rows.length) * rowHeight + axisHeight}
      state={resolved}
      {...(error && state === "ready" ? { errorMessage: error } : {})}
      {...(resolved === "ready" ? { summary: summary ?? describeChart } : {})}
      readout={
        <Readout
          idle={
            idle ??
            `${plural(rows.length, "group", "groups")} · ${plural(samples, "sample", "samples")}${missing ? ` · ${missing} missing` : ""}`
          }
          value={active?.label}
          detail={
            active && (active.stats ? explain(active.stats) : "No samples")
          }
        />
      }
      table={{
        columns: [
          { label: "Group" },
          { label: "Samples", numeric: true },
          { label: "Min", numeric: true },
          { label: "Q1", numeric: true },
          { label: "Median", numeric: true },
          { label: "Q3", numeric: true },
          { label: "Max", numeric: true },
          { label: "Outliers", numeric: true },
        ],
        rows: rows.map(({ key, label, stats }) => ({
          key,
          cells: stats
            ? [
                label,
                stats.count,
                format(stats.min),
                format(stats.q1),
                format(stats.median),
                format(stats.q3),
                format(stats.max),
                stats.outliers.length,
              ]
            : [label, 0, "–", "–", "–", "–", "–", 0],
        })),
      }}
    >
      {(width) => {
        const nameWidth = labelWidth(
          rows.map((row) => row.label),
          [48, Math.min(144, Math.round(width * 0.32))],
        );
        const plotWidth = Math.max(1, width - nameWidth - gap);
        const scale =
          least === most
            ? roundScale(least - 1, most + 1, 2)
            : roundScale(
                least,
                most,
                Math.max(2, Math.min(5, Math.floor(plotWidth / 72))),
              );
        const xOf = (value: number) => position(scale, value) * plotWidth;
        const middle = rowHeight / 2;
        const top = middle - boxHeight / 2;
        return (
          <div {...stylex.props(s.plot)}>
            <div
              role="group"
              aria-label="Groups"
              {...marks.container}
              {...stylex.props(s.rows)}
            >
              {rows.map((row) => {
                const stats = row.stats;
                const fill = chartColor(1);
                return (
                  <div
                    key={row.key}
                    role="img"
                    aria-label={`${row.label}, ${stats ? explain(stats) : "no samples"}`}
                    {...marks.mark(row.key)}
                    {...stylex.props(
                      s.row,
                      row === active && s.active,
                      marks.ring === row.key && s.ring,
                    )}
                  >
                    <span {...stylex.props(s.name(nameWidth))}>
                      {row.label}
                    </span>
                    <svg
                      aria-hidden="true"
                      width={plotWidth}
                      height={rowHeight}
                      {...stylex.props(s.svg)}
                    >
                      {scale.ticks.map((tick) => (
                        <line
                          key={tick}
                          x1={crisp(xOf(tick))}
                          x2={crisp(xOf(tick))}
                          y1={0}
                          y2={rowHeight}
                          stroke={ink.grid}
                        />
                      ))}
                      {stats ? (
                        <>
                          <line
                            x1={xOf(stats.low)}
                            x2={xOf(stats.q1)}
                            y1={middle}
                            y2={middle}
                            stroke={fill}
                            strokeWidth={1.5}
                          />
                          <line
                            x1={xOf(stats.q3)}
                            x2={xOf(stats.high)}
                            y1={middle}
                            y2={middle}
                            stroke={fill}
                            strokeWidth={1.5}
                          />
                          {[stats.low, stats.high].map((end, i) => (
                            <line
                              // oxlint-disable-next-line react/no-array-index-key -- the two whisker caps, low then high.
                              key={i}
                              x1={xOf(end)}
                              x2={xOf(end)}
                              y1={middle - 4}
                              y2={middle + 4}
                              stroke={fill}
                              strokeWidth={1.5}
                            />
                          ))}
                          <rect
                            x={xOf(stats.q1)}
                            y={top}
                            width={Math.max(1, xOf(stats.q3) - xOf(stats.q1))}
                            height={boxHeight}
                            rx={2}
                            fill={fill}
                            fillOpacity={0.22}
                            stroke={fill}
                            strokeWidth={1.5}
                          />
                          <line
                            x1={xOf(stats.median)}
                            x2={xOf(stats.median)}
                            y1={top}
                            y2={top + boxHeight}
                            stroke={ink.text}
                            strokeWidth={2}
                          />
                          {stats.outliers.map((value, i) => (
                            <circle
                              // oxlint-disable-next-line react/no-array-index-key -- outliers may repeat a value; their order is the samples'.
                              key={i}
                              data-outlier=""
                              cx={xOf(value)}
                              cy={middle}
                              r={2.5}
                              fill={ink.surface}
                              stroke={fill}
                              strokeWidth={1.5}
                            />
                          ))}
                        </>
                      ) : (
                        <text
                          x={4}
                          y={middle}
                          dominantBaseline="central"
                          fill={ink.muted}
                        >
                          No samples
                        </text>
                      )}
                    </svg>
                  </div>
                );
              })}
            </div>
            <div aria-hidden="true" {...stylex.props(s.axis(nameWidth + gap))}>
              {scale.ticks.map((tick, i) => (
                <span
                  key={tick}
                  {...stylex.props(
                    s.tick(`${position(scale, tick) * 100}%`),
                    // The end labels stay inside the plot's edges.
                    i === 0 && s.tickFirst,
                    i === scale.ticks.length - 1 && s.tickLast,
                  )}
                >
                  {format(tick)}
                </span>
              ))}
            </div>
          </div>
        );
      }}
    </ChartFrame>
  );
}

const s = stylex.create({
  plot: {
    display: "flex",
    flexDirection: "column",
    height: "100%",
    direction: "ltr",
  },
  rows: { display: "flex", flexDirection: "column", touchAction: "pan-y" },
  row: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    gap,
    height: rowHeight,
    borderRadius: 4,
    outline: "none",
    cursor: "crosshair",
  },
  active: { backgroundColor: color.surfaceHover },
  ring: {
    outlineWidth: 2,
    outlineStyle: "solid",
    outlineColor: color.focus,
    outlineOffset: 1,
    zIndex: 1,
  },
  name: (width: number) => ({
    flexShrink: 0,
    width,
    paddingInlineStart: 4,
    boxSizing: "border-box",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: text.microSize,
    lineHeight: text.microLeading,
    color: color.textSecondary,
    pointerEvents: "none",
  }),
  svg: { display: "block", flexShrink: 0, pointerEvents: "none" },
  axis: (start: number) => ({
    position: "relative",
    height: axisHeight,
    marginInlineStart: start,
  }),
  tick: (left: string) => ({
    position: "absolute",
    top: 4,
    left,
    transform: "translateX(-50%)",
    whiteSpace: "nowrap",
  }),
  tickFirst: { transform: "none" },
  tickLast: { transform: "translateX(-100%)" },
});
