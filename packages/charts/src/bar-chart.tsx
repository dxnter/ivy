import type { ReactNode } from "react";
import {
  Bar,
  CartesianGrid,
  BarChart as RechartsBarChart,
  XAxis,
  YAxis,
} from "recharts";

import {
  axisProps,
  axisWidth,
  gridProps,
  labelWidth,
  overhang,
  truncate,
  unbroken,
  useCategoryInspection,
} from "./cartesian.tsx";
import type { Datum, Series } from "./cartesian.tsx";
import { chartColor, ink, slotAt } from "./color.ts";
import { formatNumber } from "./format.ts";
import type { Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { Legend } from "./legend.tsx";
import { Readout } from "./readout.tsx";
import { scaleFor } from "./scale.ts";

export interface BarChartProps extends ChartBaseProps {
  /** One datum per category, in the order to draw them. */
  data: ReadonlyArray<Datum>;
  /** The key of each datum's category. */
  x: string;
  /**
   * Heads the category column of the data table: "Region".
   * @default "Category"
   */
  xLabel?: string;
  /** The series to draw: one bar each per category, side by side or stacked. */
  series: ReadonlyArray<Series>;
  /**
   * `vertical` stands bars up from a baseline, for categories in an order such
   * as months; `horizontal` lays them along rows, for long names or a ranking.
   * @default "vertical"
   */
  orientation?: "vertical" | "horizontal";
  /** Stacks the series into one bar per category, whose length is the total. */
  stacked?: boolean;
  /**
   * How categories are written on the axis, and in the readout unless
   * `describe` is given.
   */
  formatX?: (value: string | number) => string;
  /**
   * Names the inspected category in the readout, where the axis label is
   * too terse: "Mondays at 7 PM" under an axis that reads "7 PM". Takes the
   * category's value and index. Defaults to `formatX`.
   */
  describe?: (value: string | number, index: number) => string;
  /** How values are written; a series' own `format` wins. */
  format?: Formatter;
  /** Fixes the value scale's ends. */
  domain?: readonly [number, number];
  /**
   * The plot's height in pixels. Defaults to 200 standing up, and to 32 a
   * row lying down.
   */
  height?: number;
  /** The readout while nothing is inspected. */
  idle?: ReactNode;
}

const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** Rows of a horizontal bar chart are this tall, a bar and its gap. */
export const barRow = 32;

/**
 * Values compared across categories as bars on one scale, standing up or
 * lying along rows, with several series grouped or stacked. The readout
 * reads every series of the inspected category.
 */
export function BarChart({
  data,
  x,
  xLabel = "Category",
  series,
  orientation = "vertical",
  stacked = false,
  formatX = String,
  describe,
  format = formatNumber,
  domain,
  height,
  idle,
  state = "ready",
  summary,
  ...frame
}: BarChartProps) {
  const horizontal = orientation === "horizontal";
  const inspection = useCategoryInspection(data.length, {
    along: horizontal ? "rows" : "columns",
  });
  const colors = series.map((item, i) => item.color ?? slotAt(i));
  const writeOf = (item: Series) => item.format ?? format;
  const totals = data.map((datum) =>
    series.reduce((sum, item) => {
      const value = datum[item.key];
      return finite(value) ? sum + value : sum;
    }, 0),
  );
  // On a signed stack each side starts at zero. Its net can hide both ends.
  const values = stacked
    ? data.flatMap((datum) => {
        let negative = 0;
        let positive = 0;
        for (const item of series) {
          const value = datum[item.key];
          if (!finite(value)) {
            continue;
          }
          if (value < 0) {
            negative += value;
          } else {
            positive += value;
          }
        }
        return [negative, positive];
      })
    : data.flatMap((datum) =>
        series.map((item) => datum[item.key]).filter(finite),
      );
  const scale = domain ? scaleFor(domain, { zero: false }) : scaleFor(values);
  const plotHeight =
    height ?? (horizontal ? Math.max(1, data.length) * barRow + 24 : 200);
  const categories = data.map((datum) => {
    const value = datum[x];
    return value == null ? "" : formatX(value);
  });
  const nameOf = (index: number) => {
    const value = data[index]?.[x];
    if (value == null) {
      return "";
    }
    return describe ? describe(value, index) : formatX(value);
  };
  const resolved =
    state === "ready" && !values.some((value) => value !== 0) ? "empty" : state;
  const readingAt = (index: number, announce: boolean) => {
    const entries = series.map((item, i) => {
      const value = data[index]?.[item.key];
      return {
        key: item.key,
        label: item.label,
        value: finite(value) ? writeOf(item)(value) : "No value",
        color: colors[i] ?? slotAt(i),
      };
    });
    return series.length === 1 ? (
      <Readout
        value={entries[0]?.value}
        detail={nameOf(index)}
        announce={announce}
      />
    ) : (
      <Readout
        value={nameOf(index)}
        detail={stacked ? `${format(totals[index] ?? 0)} in all` : undefined}
        entries={entries}
        announce={announce}
      />
    );
  };
  const valueAxis = {
    ...axisProps,
    type: "number" as const,
    domain: [scale.minimum, scale.maximum],
    ticks: [...scale.ticks],
    tickFormatter: (value: number) => unbroken(format(value)),
  };
  const categoryAxis = {
    ...axisProps,
    type: "category" as const,
    dataKey: x,
    tickFormatter: (value: string | number) => unbroken(formatX(value)),
  };
  const largest =
    stacked && values.some((value) => value < 0)
      ? `Stacks range from ${format(Math.min(...values))} to ${format(Math.max(...values))}`
      : values.length
        ? `The largest ${stacked ? "total" : "value"} is ${format(Math.max(...values))}`
        : "";
  return (
    <ChartFrame
      {...frame}
      state={resolved}
      height={plotHeight}
      summary={
        summary ??
        `${stacked ? "Stacked bar" : "Bar"} chart of ${data.length} categories${series.length > 1 ? ` and ${series.length} series` : ""}. ${largest}.`
      }
      legend={
        series.length > 1 ? (
          <Legend
            items={series.map((item, i) => ({
              key: item.key,
              label: item.label,
              color: colors[i] ?? slotAt(i),
            }))}
          />
        ) : undefined
      }
      readout={
        inspection.index !== null ? (
          readingAt(inspection.index, inspection.keyboard)
        ) : (
          <Readout idle={idle} />
        )
      }
      table={{
        columns: [
          { label: xLabel },
          ...series.map((item) => ({ label: item.label, numeric: true })),
          ...(stacked && series.length > 1
            ? [{ label: "Total", numeric: true }]
            : []),
        ],
        rows: data.map((datum, index) => ({
          key: String(index),
          cells: [
            categories[index],
            ...series.map((item) => {
              const value = datum[item.key];
              return finite(value) ? writeOf(item)(value) : "No value";
            }),
            ...(stacked && series.length > 1
              ? [format(totals[index] ?? 0)]
              : []),
          ],
        })),
      }}
    >
      {(plotWidth) => {
        const nameWidth = labelWidth(categories, [
          40,
          Math.max(40, Math.round(plotWidth * 0.32)),
        ]);
        // The last tick sits on the plot's right edge, centered: hold room
        // for the half of its label that runs past it. Standing up, that is
        // the last category's label past the middle of its band.
        // The band is measured as if the whole label ran past, so it is
        // never wider than the one drawn.
        const valueWidth = axisWidth(scale, format);
        const lastName = overhang(categories.at(-1) ?? "");
        const band =
          (plotWidth - valueWidth - lastName) / Math.max(1, categories.length);
        const right = Math.max(
          4,
          horizontal
            ? overhang(format(scale.maximum))
            : lastName - Math.floor(band / 2),
        );
        return inspection.surface({
          label: typeof frame.title === "string" ? frame.title : "Chart",
          children: (
            <RechartsBarChart
              width={plotWidth}
              height={plotHeight}
              data={data.map((datum) => ({ ...datum }))}
              layout={horizontal ? "vertical" : "horizontal"}
              margin={{ top: 4, right, bottom: 0, left: 0 }}
              barCategoryGap={horizontal ? "28%" : "24%"}
              stackOffset="sign"
              barGap={2}
              accessibilityLayer={false}
            >
              <CartesianGrid
                vertical={horizontal}
                horizontal={!horizontal}
                {...gridProps}
              />
              {horizontal ? (
                <>
                  <XAxis {...valueAxis} height={20} />
                  <YAxis
                    {...categoryAxis}
                    width={nameWidth}
                    interval={0}
                    tickFormatter={(value: string | number) =>
                      unbroken(truncate(formatX(value), nameWidth - 6))
                    }
                  />
                </>
              ) : (
                <>
                  <XAxis
                    {...categoryAxis}
                    interval="preserveStartEnd"
                    minTickGap={8}
                  />
                  <YAxis {...valueAxis} width={valueWidth} />
                </>
              )}
              {inspection.layer({ fill: ink.hover })}
              {series.map((item, i) => (
                <Bar
                  key={item.key}
                  dataKey={item.key}
                  name={item.label}
                  fill={chartColor(colors[i] ?? slotAt(i))}
                  maxBarSize={horizontal ? 20 : 32}
                  isAnimationActive={false}
                  {...(stacked
                    ? {
                        stackId: "stack",
                        stroke: ink.surface,
                        strokeWidth: 1,
                      }
                    : {
                        radius: horizontal
                          ? ([0, 3, 3, 0] as [number, number, number, number])
                          : ([3, 3, 0, 0] as [number, number, number, number]),
                      })}
                />
              ))}
            </RechartsBarChart>
          ),
        });
      }}
    </ChartFrame>
  );
}
