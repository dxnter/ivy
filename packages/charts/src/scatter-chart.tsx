import { color } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useId } from "react";
import type { ReactNode } from "react";

import { axisWidth, overhang } from "./cartesian.tsx";
import type { Datum } from "./cartesian.tsx";
import { chartColor, ink, slotAt } from "./color.ts";
import type { DataSlot } from "./color.ts";
import { numberFormat, numberIn } from "./format.ts";
import type { Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { useInspection } from "./interaction.ts";
import { Legend } from "./legend.tsx";
import type { LegendItem } from "./legend.tsx";
import { Readout } from "./readout.tsx";
import { position, roundScale } from "./scale.ts";
import type { Scale } from "./scale.ts";

export interface ScatterChartProps extends ChartBaseProps {
  /** One datum per point. */
  data: ReadonlyArray<Datum>;
  /** The key of each datum's value along the horizontal axis. */
  x: string;
  /** The key of each datum's value along the vertical axis. */
  y: string;
  /**
   * What x measures, at the end of its axis, in the readout and heading its
   * column in the table: "Ad spend".
   */
  xLabel: string;
  /** What y measures, above its axis, in the readout and the table. */
  yLabel: string;
  /**
   * The key of a third value that sizes each point, making it a bubble
   * whose area, not its radius, is in proportion to the value.
   */
  size?: string;
  /**
   * What the size measures, in the readout and the table.
   * @default "Size"
   */
  sizeLabel?: string;
  /**
   * The key of each datum's category. Each category takes the data slot of
   * the order it first appears in and is named in a legend.
   */
  group?: string;
  /**
   * Names a point in the readout and the table: "Harbor Street". Without
   * it the readout names a point by its values alone.
   */
  describe?: (datum: Datum, index: number) => string;
  /**
   * Text to write beside a point on the plot. Return text only for the few
   * points worth naming, such as outliers, and nothing for the rest: every
   * point can be read in the readout.
   */
  label?: (datum: Datum, index: number) => string | null | undefined;
  /**
   * Draws the least-squares line through every point, and names it with
   * its correlation coefficient, r, in the key.
   */
  trend?: boolean;
  /** How x values are written on the axis, in the readout and the table. */
  formatX?: Formatter;
  /** How y values are written on the axis, in the readout and the table. */
  formatY?: Formatter;
  /** How sizes are written in the readout and the table. */
  formatSize?: Formatter;
  /**
   * A BCP 47 tag for the correlation coefficient, and the values where
   * `formatX`, `formatY` or `formatSize` is left out. Defaults to the
   * runtime's.
   */
  locale?: string;
  /**
   * The plot's height in pixels.
   * @default 240
   */
  height?: number;
  /** The readout while nothing is inspected. Defaults to how many points there are. */
  idle?: ReactNode;
}

interface Point {
  readonly index: number;
  readonly datum: Datum;
  readonly x: number;
  readonly y: number;
  readonly size: number | null;
  readonly group: string | null;
}

/** A least-squares line, y = intercept + slope × x, and how well it fits. */
export interface Fit {
  readonly slope: number;
  readonly intercept: number;
  /** Pearson's correlation coefficient, from −1 to 1; NaN when y never varies. */
  readonly r: number;
}

/**
 * The least-squares line through points and their correlation coefficient,
 * or null when fewer than two distinct x values leave no line to draw.
 */
export function leastSquares(
  points: ReadonlyArray<readonly [x: number, y: number]>,
): Fit | null {
  const n = points.length;
  if (n < 2) {
    return null;
  }
  const meanX = points.reduce((sum, [x]) => sum + x, 0) / n;
  const meanY = points.reduce((sum, [, y]) => sum + y, 0) / n;
  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (const [x, y] of points) {
    xx += (x - meanX) ** 2;
    yy += (y - meanY) ** 2;
    xy += (x - meanX) * (y - meanY);
  }
  if (xx === 0) {
    return null;
  }
  const slope = xy / xx;
  return {
    slope,
    intercept: meanY - slope * meanX,
    r: yy === 0 ? Number.NaN : xy / Math.sqrt(xx * yy),
  };
}

const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const rOptions: Intl.NumberFormatOptions = {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
};

/** Round ends around values, one either side of a value that never varies. */
function spanOf(values: ReadonlyArray<number>, intervals: number): Scale {
  if (!values.length) {
    return roundScale(0, 1, intervals);
  }
  const low = Math.min(...values);
  const high = Math.max(...values);
  return low === high
    ? roundScale(low - 1, high + 1, intervals)
    : roundScale(low, high, intervals);
}

const range = (values: ReadonlyArray<number>, write: Formatter) =>
  `${write(Math.min(...values))} to ${write(Math.max(...values))}`;

// The y axis's name sits above the plot; the x axis's ticks and name below.
const margin = { top: 28, right: 12, bottom: 38 };
// A plain point's radius, and the largest and least a bubble takes.
const pointRadius = 4;
const leastBubble = 3;

/**
 * Two values of each thing, one along each axis, as a point: ad spend
 * against revenue per store, say. A third value can size each point as a
 * bubble, a category can color it, and a least-squares line can show the
 * relation. The readout reads the point nearest the pointer, or the one the
 * arrow keys move to, from left to right.
 */
export function ScatterChart({
  data,
  x,
  y,
  xLabel,
  yLabel,
  size,
  sizeLabel = "Size",
  group,
  describe,
  label,
  trend = false,
  locale,
  formatX = numberIn(locale),
  formatY = numberIn(locale),
  formatSize = numberIn(locale),
  height = 240,
  idle,
  state = "ready",
  summary,
  ...frame
}: ScatterChartProps) {
  const instructions = useId();
  const points: Array<Point> = data.flatMap((datum, index) => {
    const px = datum[x];
    const py = datum[y];
    if (!finite(px) || !finite(py)) {
      return [];
    }
    const sized = size === undefined ? null : datum[size];
    const category = group === undefined ? null : datum[group];
    return [
      {
        index,
        datum,
        x: px,
        y: py,
        size: finite(sized) && sized > 0 ? sized : null,
        group: category == null ? null : String(category),
      },
    ];
  });
  const groups = [...new Set(points.flatMap((point) => point.group ?? []))];
  const slotOf = (point: Point): DataSlot =>
    point.group === null ? 1 : slotAt(groups.indexOf(point.group));
  const fit = trend
    ? leastSquares(points.map((point) => [point.x, point.y] as const))
    : null;
  const xs = points.map((point) => point.x);
  const lowX = Math.min(...xs);
  const highX = Math.max(...xs);
  const ys = [
    ...points.map((point) => point.y),
    ...(fit
      ? [fit.intercept + fit.slope * lowX, fit.intercept + fit.slope * highX]
      : []),
  ];
  const yScale = spanOf(ys, 5);
  const left = axisWidth(yScale, formatY);
  const plotHeight = height - margin.top - margin.bottom;
  const largest = Math.max(0, ...points.map((point) => point.size ?? 0));
  // Left to right, the order the keyboard reads them in.
  const order = points
    .map((_, i) => i)
    .toSorted(
      (a, b) =>
        (points[a]?.x ?? 0) - (points[b]?.x ?? 0) ||
        (points[a]?.y ?? 0) - (points[b]?.y ?? 0),
    );
  const xScaleFor = (plotWidth: number) =>
    spanOf(xs, Math.max(2, Math.min(5, Math.floor(plotWidth / 72))));
  const radiusFor = (point: Point, plotWidth: number) => {
    if (point.size === null || largest <= 0) {
      return pointRadius;
    }
    // Area, not radius, in proportion to the value.
    const most = Math.max(8, Math.min(20, plotWidth / 28));
    return Math.max(leastBubble, most * Math.sqrt(point.size / largest));
  };
  const layout = (width: number) => {
    const plotWidth = Math.max(1, width - left - margin.right);
    const xScale = xScaleFor(plotWidth);
    return {
      plotWidth,
      xScale,
      xOf: (value: number) => left + position(xScale, value) * plotWidth,
      yOf: (value: number) =>
        margin.top + plotHeight - position(yScale, value) * plotHeight,
    };
  };
  const { selected, keyboard, ring, handlers } = useInspection<number>({
    // The point nearest the pointer, wherever it is on the plot.
    pick: (event) => {
      if (!points.length) {
        return null;
      }
      const bounds = event.currentTarget.getBoundingClientRect();
      const { xOf, yOf } = layout(bounds.width);
      const px = event.clientX - bounds.left;
      const py = event.clientY - bounds.top;
      let nearest = 0;
      let distance = Infinity;
      points.forEach((point, i) => {
        const d = Math.hypot(xOf(point.x) - px, yOf(point.y) - py);
        if (d < distance) {
          distance = d;
          nearest = i;
        }
      });
      return nearest;
    },
    step: (current, key) => {
      if (!order.length) {
        return null;
      }
      const at = current === null ? -1 : order.indexOf(current);
      const next =
        key === "Home"
          ? 0
          : key === "End"
            ? order.length - 1
            : key === "ArrowLeft"
              ? at === -1
                ? order.length - 1
                : Math.max(0, at - 1)
              : Math.min(order.length - 1, at + 1);
      return order[next] ?? null;
    },
  });
  const inspected =
    selected !== null && selected < points.length
      ? points[selected]
      : undefined;
  const nameOf = (point: Point) => describe?.(point.datum, point.index) ?? null;
  const valuesOf = (point: Point) =>
    [
      `${xLabel} ${formatX(point.x)}`,
      `${yLabel} ${formatY(point.y)}`,
      ...(size !== undefined
        ? [
            `${sizeLabel} ${point.size === null ? "No value" : formatSize(point.size)}`,
          ]
        : []),
      ...(point.group !== null ? [point.group] : []),
    ].join(" · ");
  const resolved = state === "ready" && !points.length ? "empty" : state;
  const omitted = data.length - points.length;
  const r = fit ? numberFormat(rOptions, locale)(fit.r) : null;
  const keyItems: Array<LegendItem> = [
    ...(groups.length > 1
      ? groups.map((name, i) => ({
          key: `group-${name}`,
          label: name,
          color: slotAt(i),
          mark: "dot" as const,
        }))
      : []),
    ...(fit
      ? [
          {
            key: "trend",
            label: `Trend, r = ${r}`,
            color: "muted" as const,
            mark: "dashed" as const,
          },
        ]
      : []),
  ];
  const describeChart = points.length
    ? `Scatter of ${points.length} ${points.length === 1 ? "point" : "points"}${groups.length > 1 ? ` in ${groups.length} groups: ${groups.join(", ")}` : ""}. ${xLabel} runs from ${range(xs, formatX)}; ${yLabel} from ${range(
        points.map((point) => point.y),
        formatY,
      )}.${size !== undefined ? ` Each point's area is its ${sizeLabel.toLowerCase()}.` : ""}${fit ? ` The least-squares line has r = ${r}.` : ""}${omitted > 0 ? ` ${omitted} without both values ${omitted === 1 ? "is" : "are"} left out.` : ""}`
    : "Scatter with no points.";

  return (
    <ChartFrame
      {...frame}
      state={resolved}
      height={height}
      summary={summary ?? describeChart}
      legend={keyItems.length ? <Legend items={keyItems} /> : undefined}
      readout={
        inspected ? (
          <Readout
            value={nameOf(inspected) ?? valuesOf(inspected)}
            {...(nameOf(inspected) === null
              ? {}
              : { detail: valuesOf(inspected) })}
            announce={keyboard}
          />
        ) : (
          <Readout
            idle={
              idle ??
              `${points.length} ${points.length === 1 ? "point" : "points"}`
            }
          />
        )
      }
      table={{
        columns: [
          ...(describe ? [{ label: "Point" }] : []),
          ...(groups.length ? [{ label: "Group" }] : []),
          { label: xLabel, numeric: true },
          { label: yLabel, numeric: true },
          ...(size !== undefined ? [{ label: sizeLabel, numeric: true }] : []),
        ],
        rows: order.flatMap((i) => {
          const point = points[i];
          return point
            ? [
                {
                  key: String(point.index),
                  cells: [
                    ...(describe ? [nameOf(point) ?? ""] : []),
                    ...(groups.length ? [point.group ?? ""] : []),
                    formatX(point.x),
                    formatY(point.y),
                    ...(size !== undefined
                      ? [
                          point.size === null
                            ? "No value"
                            : formatSize(point.size),
                        ]
                      : []),
                  ],
                },
              ]
            : [];
        }),
      }}
    >
      {(width) => {
        const { plotWidth, xScale, xOf, yOf } = layout(width);
        const bottom = margin.top + plotHeight;
        const right = left + plotWidth;
        // Larger bubbles first, so smaller ones stay on top and reachable.
        const drawn = points
          .map((point, i) => ({
            point,
            i,
            radius: radiusFor(point, plotWidth),
          }))
          .toSorted((a, b) => b.radius - a.radius);
        const bubbles = size !== undefined;
        const labels = label
          ? points.flatMap((point) => {
              const text = label(point.datum, point.index);
              return text ? [{ point, text }] : [];
            })
          : [];
        return (
          <div
            role="group"
            aria-label={typeof frame.title === "string" ? frame.title : "Chart"}
            aria-describedby={instructions}
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the plot is one tab stop, read a point at a time with the arrow keys.
            tabIndex={points.length ? 0 : -1}
            {...handlers}
            {...stylex.props(s.surface, ring && s.ring)}
          >
            <svg
              aria-hidden="true"
              width={width}
              height={height}
              {...stylex.props(s.svg)}
            >
              <text x={0} y={8} dominantBaseline="central" fill={ink.muted}>
                {yLabel}
              </text>
              {yScale.ticks.map((value) => (
                <g key={`y-${value}`}>
                  <line
                    x1={left}
                    x2={right}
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
                    {formatY(value)}
                  </text>
                </g>
              ))}
              {xScale.ticks.map((value, i) => (
                <text
                  key={`x-${value}`}
                  x={xOf(value)}
                  y={bottom + 14}
                  textAnchor={
                    i === 0
                      ? "start"
                      : i === xScale.ticks.length - 1
                        ? "end"
                        : "middle"
                  }
                  fill={ink.muted}
                >
                  {formatX(value)}
                </text>
              ))}
              <text x={right} y={bottom + 32} textAnchor="end" fill={ink.muted}>
                {xLabel}
              </text>
              {fit && (
                <line
                  x1={xOf(lowX)}
                  x2={xOf(highX)}
                  y1={yOf(fit.intercept + fit.slope * lowX)}
                  y2={yOf(fit.intercept + fit.slope * highX)}
                  stroke={ink.muted}
                  strokeWidth={1.5}
                  strokeDasharray="5 4"
                  strokeLinecap="round"
                />
              )}
              {drawn.map(({ point, i, radius }) => {
                const fill = chartColor(slotOf(point));
                return (
                  <circle
                    key={point.index}
                    data-point={i}
                    cx={xOf(point.x)}
                    cy={yOf(point.y)}
                    r={radius}
                    fill={fill}
                    fillOpacity={bubbles ? 0.55 : 1}
                    stroke={bubbles ? fill : ink.surface}
                    strokeWidth={bubbles ? 1 : 1.5}
                  />
                );
              })}
              {labels.map(({ point, text }) => {
                const cx = xOf(point.x);
                const gap = radiusFor(point, plotWidth) + 4;
                // A label near the right edge sits to the point's left.
                const flip = cx + gap + overhang(text) * 2 > right;
                return (
                  <text
                    key={`label-${point.index}`}
                    x={flip ? cx - gap : cx + gap}
                    y={yOf(point.y)}
                    textAnchor={flip ? "end" : "start"}
                    dominantBaseline="central"
                    fill={ink.secondary}
                  >
                    {text}
                  </text>
                );
              })}
              {inspected && (
                <g>
                  <circle
                    cx={xOf(inspected.x)}
                    cy={yOf(inspected.y)}
                    r={radiusFor(inspected, plotWidth)}
                    fill={chartColor(slotOf(inspected))}
                    stroke={ink.surface}
                    strokeWidth={1.5}
                  />
                  <circle
                    cx={xOf(inspected.x)}
                    cy={yOf(inspected.y)}
                    r={radiusFor(inspected, plotWidth) + 3}
                    fill="none"
                    stroke={ink.text}
                    strokeWidth={1.5}
                  />
                </g>
              )}
            </svg>
            <span id={instructions} {...stylex.props(s.hidden)}>
              Use the arrow keys to read each point, from left to right.
            </span>
          </div>
        );
      }}
    </ChartFrame>
  );
}

const s = stylex.create({
  surface: {
    position: "relative",
    height: "100%",
    cursor: "crosshair",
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
