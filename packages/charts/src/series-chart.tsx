import type { ReactNode } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";

import {
  axisProps,
  axisWidth,
  gridProps,
  unbroken,
  useCategoryInspection,
} from "./cartesian.tsx";
import type { Datum, Series } from "./cartesian.tsx";
import { chartColor, ink, slotAt } from "./color.ts";
import { numberIn } from "./format.ts";
import type { Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { Legend } from "./legend.tsx";
import { Readout } from "./readout.tsx";
import { extent, scaleFor } from "./scale.ts";

export interface SeriesChartProps extends ChartBaseProps {
  /** One datum per point along x, in order. */
  data: ReadonlyArray<Datum>;
  /** The key of each datum's x value: a category, or a time already in order. */
  x: string;
  /**
   * Heads the x column of the data table: "Month".
   * @default "Category"
   */
  xLabel?: string;
  /** The series to draw, at most six before they share the "other" gray. */
  series: ReadonlyArray<Series>;
  /**
   * Lines, or areas filled down to the baseline.
   * @default "line"
   */
  kind?: "line" | "area";
  /** Stacks areas so the top edge is the total. Areas only. */
  stacked?: boolean;
  /**
   * How a line runs from one point to the next. `linear` draws a straight
   * slope between them. `step` holds each value flat until the next point
   * and jumps there, for a value that changes all at once, such as a price
   * or a plan tier: each point is where its value starts, and anywhere
   * along its flat run reads that value.
   * @default "linear"
   */
  curve?: "linear" | "step";
  /**
   * How x values are written on the axis, and in the readout unless
   * `describe` is given.
   */
  formatX?: (value: string | number) => string;
  /**
   * Names the inspected point in the readout, where the axis label is too
   * terse: "Week of March 2" under an axis that reads "Mar 2". Takes the
   * point's x value and index. Defaults to `formatX`.
   */
  describe?: (value: string | number, index: number) => string;
  /** How values are written; a series' own `format` wins. */
  format?: Formatter;
  /**
   * A BCP 47 tag for the values it writes where `format` is left out.
   * Defaults to the runtime's.
   */
  locale?: string;
  /** Fixes the value scale's ends, such as 0 to 1 for shares. */
  domain?: readonly [number, number];
  /** Smallest interval between linear value ticks. Use 1 for counts. */
  minTickStep?: number;
  /**
   * The plot's height in pixels.
   * @default 200
   */
  height?: number;
  /**
   * The readout while nothing is inspected. Defaults to the latest point's
   * values.
   */
  idle?: ReactNode;
}

// The props every series line or area shares.
const marks = (item: Series, fill: string) =>
  ({
    dataKey: item.key,
    name: item.label,
    stroke: fill,
    strokeWidth: 2,
    strokeLinejoin: "round",
    strokeLinecap: "round",
    dot: false,
    activeDot: { r: 4, fill, stroke: ink.surface, strokeWidth: 2 },
    connectNulls: false,
    isAnimationActive: false,
  }) as const;

const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/**
 * Values over a run of categories or times, as lines or areas, on one
 * scale. Several series share the scale and the readout, which reads every
 * series at the inspected point; gaps in the data stay gaps.
 */
export function SeriesChart({
  data,
  x,
  xLabel = "Category",
  series,
  kind = "line",
  stacked = false,
  curve = "linear",
  formatX = String,
  describe,
  locale,
  format = numberIn(locale),
  domain,
  minTickStep,
  height = 200,
  idle,
  state = "ready",
  summary,
  ...frame
}: SeriesChartProps) {
  const inspection = useCategoryInspection(data.length, {
    spacing: curve === "step" ? "step" : "point",
  });
  // Step after: a value holds from its point until the next one.
  const shape = curve === "step" ? "stepAfter" : "linear";
  const colors = series.map((item, i) => item.color ?? slotAt(i));
  const writeOf = (item: Series) => item.format ?? format;
  const stackedArea = kind === "area" && stacked;
  const totals = data.map((datum) =>
    series.reduce((sum, item) => {
      const value = datum[item.key];
      return finite(value) ? sum + value : sum;
    }, 0),
  );
  const scale = domain
    ? scaleFor(domain, { zero: false, minTickStep })
    : scaleFor(
        stackedArea
          ? totals
          : data.flatMap((datum) =>
              series.map((item) => datum[item.key]).filter(finite),
            ),
        { minTickStep },
      );
  const hasValues = data.some((datum) =>
    series.some((item) => finite(datum[item.key])),
  );
  // Non-finite readings become nulls, which Recharts leaves as gaps.
  const rows = data.map((datum) =>
    Object.fromEntries(
      Object.entries(datum).map(([key, value]) => [
        key,
        typeof value === "number" && !Number.isFinite(value) ? null : value,
      ]),
    ),
  );
  const entriesAt = (index: number) =>
    series.map((item, i) => {
      const value = data[index]?.[item.key];
      return {
        key: item.key,
        label: item.label,
        value: finite(value) ? writeOf(item)(value) : "No value",
        color: colors[i] ?? slotAt(i),
        mark: kind === "line" ? ("line" as const) : ("fill" as const),
      };
    });
  const xText = (index: number) => {
    const value = data[index]?.[x];
    return value == null ? "" : formatX(value);
  };
  const nameOf = (index: number) => {
    const value = data[index]?.[x];
    if (value == null) {
      return "";
    }
    return describe ? describe(value, index) : formatX(value);
  };
  const last = data.length - 1;
  const reading = (index: number, announce: boolean, latest = false) =>
    series.length === 1 ? (
      <Readout
        value={entriesAt(index)[0]?.value}
        detail={latest ? `Latest, ${nameOf(index)}` : nameOf(index)}
        announce={announce}
      />
    ) : (
      <Readout
        value={latest ? `Latest, ${nameOf(index)}` : nameOf(index)}
        entries={entriesAt(index)}
        announce={announce}
      />
    );
  const resolved = state === "ready" && !hasValues ? "empty" : state;
  const valueRange = (item: Series) => {
    const [low, high] = extent(
      data.map((datum) => datum[item.key]).filter(finite),
    );
    return low !== Infinity
      ? `${item.label} runs from ${writeOf(item)(low)} to ${writeOf(item)(high)}`
      : `${item.label} has no values`;
  };
  const width = axisWidth(scale, format);
  const axes = (
    <>
      <CartesianGrid vertical={false} {...gridProps} />
      <XAxis
        dataKey={x}
        {...axisProps}
        tickFormatter={(value: string | number) => unbroken(formatX(value))}
        interval="preserveStartEnd"
        minTickGap={16}
      />
      <YAxis
        {...axisProps}
        type="number"
        width={width}
        domain={[scale.minimum, scale.maximum]}
        ticks={[...scale.ticks]}
        tickFormatter={(value: number) => unbroken(format(value))}
      />
      {inspection.layer({ stroke: ink.strong, strokeWidth: 1 })}
    </>
  );
  return (
    <ChartFrame
      {...frame}
      state={resolved}
      height={height}
      summary={
        summary ??
        `${kind === "line" ? "Line" : stacked ? "Stacked area" : "Area"} chart of ${series.length === 1 ? "one series" : `${series.length} series`} over ${data.length} points${curve === "step" ? ", each held until the next" : ""}, from ${xText(0)} to ${xText(last)}. ${series.map(valueRange).join(". ")}.`
      }
      legend={
        series.length > 1 ? (
          <Legend
            mark={kind === "line" ? "line" : "fill"}
            items={series.map((item, i) => ({
              key: item.key,
              label: item.label,
              color: colors[i] ?? slotAt(i),
            }))}
          />
        ) : undefined
      }
      readout={
        inspection.index !== null
          ? reading(inspection.index, inspection.keyboard)
          : (idle ?? (last >= 0 ? reading(last, false, true) : <Readout />))
      }
      getTable={() => ({
        columns: [
          { label: xLabel },
          ...series.map((item) => ({ label: item.label, numeric: true })),
        ],
        rows: data.map((datum, index) => ({
          key: String(index),
          cells: [
            xText(index),
            ...series.map((item) => {
              const value = datum[item.key];
              return finite(value) ? writeOf(item)(value) : "No value";
            }),
          ],
        })),
      })}
    >
      {(plotWidth) =>
        inspection.surface({
          label: typeof frame.title === "string" ? frame.title : "Chart",
          children:
            kind === "area" ? (
              <AreaChart
                width={plotWidth}
                height={height}
                data={rows}
                margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
                accessibilityLayer={false}
              >
                {axes}
                {series.map((item, i) => {
                  const fill = chartColor(colors[i] ?? slotAt(i));
                  return (
                    <Area
                      key={item.key}
                      {...marks(item, fill)}
                      type={shape}
                      fill={fill}
                      fillOpacity={stacked ? 0.28 : 0.14}
                      {...(stacked ? { stackId: "stack" } : {})}
                    />
                  );
                })}
              </AreaChart>
            ) : (
              <LineChart
                width={plotWidth}
                height={height}
                data={rows}
                margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
                accessibilityLayer={false}
              >
                {axes}
                {series.map((item, i) => (
                  <Line
                    key={item.key}
                    {...marks(item, chartColor(colors[i] ?? slotAt(i)))}
                    type={shape}
                  />
                ))}
              </LineChart>
            ),
        })
      }
    </ChartFrame>
  );
}
