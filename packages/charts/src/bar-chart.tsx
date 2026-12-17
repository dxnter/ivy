import type { ReactNode } from "react";
import {
  Bar,
  CartesianGrid,
  BarChart as RechartsBarChart,
  Rectangle,
  XAxis,
  YAxis,
} from "recharts";
import type { BarShapeProps } from "recharts";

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
import { numberIn, percentIn } from "./format.ts";
import type { Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { Legend } from "./legend.tsx";
import { Readout, ReadoutSpace } from "./readout.tsx";
import { scaleFor } from "./scale.ts";

export interface BarChartProps extends ChartBaseProps {
  /** The selected category's raw x value, shared by every segment in a stack. */
  selectedX?: string | number | null;
  /** Called on activation with the category or null to clear it. */
  onSelectionChange?: (x: string | number | null) => void;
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
  /**
   * A BCP 47 tag for the percentage changes it writes, and the values
   * where `format` is left out. Defaults to the runtime's.
   */
  locale?: string;
  /** Fixes the value scale's ends. */
  domain?: readonly [number, number];
  /** Smallest interval between linear value ticks. Use 1 for counts. */
  minTickStep?: number;
  /**
   * The plot's height in pixels. Defaults to 200 standing up, and to 32 a
   * row lying down.
   */
  height?: number;
  /** The readout while nothing is inspected. */
  idle?: ReactNode;
  /**
   * The key of each datum's value for the period before, such as the same
   * month last year. It draws as a dashed outline beside each bar, before
   * it, and the readout compares the two: "$8,640 · up 12% from $7,710".
   * Stacked, it stands beside the stack and compares with its total.
   * Grouped series take no period before: an outline beside several bars
   * would compare with none of them, so it is left out.
   */
  previous?: string;
  /**
   * What the period before is called, in the key, the table and the
   * readout of a bucket still to come: "Last year".
   * @default "Period before"
   */
  previousLabel?: string;
  /** Replace the series key, or pass false to place your own Legend outside. */
  legend?: ReactNode;
  /**
   * How many categories at the end are still to come, such as the rest of
   * a month's days. Each draws as a short stub on the baseline in place of
   * a bar, and reads "Still to come" with the period before: "May: 42".
   * Their values are ignored; a value for the period before still draws,
   * so the rest of the last period shows what is ahead.
   * @default 0
   */
  future?: number;
}

const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** Rows of a horizontal bar chart are this tall, a bar and its gap. */
export const barRow = 32;

// A bucket still to come stands this many pixels off the baseline.
const stub = 3;

const writeOrMissing = (value: number | null, format: Formatter) =>
  value === null ? "No value" : format(value);

// How a value compares with the period before: "up 12% from 7,710".
function comparison(
  now: number,
  before: number,
  format: Formatter,
  percent: Formatter,
): string {
  if (before === 0) {
    return now === 0
      ? `level with ${format(0)}`
      : `${now > 0 ? "up" : "down"} from ${format(0)}`;
  }
  const ratio = (now - before) / Math.abs(before);
  const change = percent(Math.abs(ratio));
  return change === percent(0)
    ? `level with ${format(before)}`
    : `${ratio > 0 ? "up" : "down"} ${change} from ${format(before)}`;
}

/**
 * Values compared across categories as bars on one scale, standing up or
 * lying along rows, with several series grouped or stacked. The readout
 * reads every series of the inspected category.
 */
export function BarChart({
  data,
  x,
  selectedX,
  onSelectionChange,
  xLabel = "Category",
  series,
  orientation = "vertical",
  stacked = false,
  formatX = String,
  describe,
  locale,
  format = numberIn(locale),
  domain,
  minTickStep,
  height,
  idle,
  previous,
  previousLabel = "Period before",
  legend,
  future = 0,
  state = "ready",
  summary,
  ...frame
}: BarChartProps) {
  const horizontal = orientation === "horizontal";
  // The period before compares with one bar, or with a stack's total.
  const comparing = previous !== undefined && (series.length === 1 || stacked);
  const firstFuture =
    data.length - Math.max(0, Math.min(data.length, Math.floor(future)));
  const isFuture = (index: number) => index >= firstFuture;
  const before = (index: number) => {
    const value =
      comparing && previous !== undefined ? data[index]?.[previous] : undefined;
    return finite(value) ? value : null;
  };
  const priors = data.map((_, index) => before(index)).filter(finite);

  const colors = series.map((item, i) => item.color ?? slotAt(i));
  const writeOf = (item: Series) => item.format ?? format;
  const present = data.filter((_, index) => !isFuture(index));
  const totals = data.map((datum) =>
    series.reduce((sum, item) => {
      const value = datum[item.key];
      return finite(value) ? sum + value : sum;
    }, 0),
  );
  // On a signed stack each side starts at zero. Its net can hide both ends.
  const values = stacked
    ? present.flatMap((datum) => {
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
    : present.flatMap((datum) =>
        series.map((item) => datum[item.key]).filter(finite),
      );
  const scale = domain
    ? scaleFor(domain, { zero: false, minTickStep })
    : scaleFor([...values, ...priors], { minTickStep });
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
  // Empty with nothing drawn: the period before still draws ahead of a
  // month whose days are all to come.
  const resolved =
    state === "ready" &&
    !values.some((value) => value !== 0) &&
    !priors.some((value) => value !== 0)
      ? "empty"
      : state;
  // The period before is written as the bar it stands beside.
  const only = series.length === 1 ? series[0] : undefined;
  const writePrior = only ? writeOf(only) : format;
  // What the bar or stack compares with the period before.
  const compared = (index: number) => {
    const prior = before(index);
    if (prior === null) {
      return [];
    }
    if (isFuture(index)) {
      return [`${previousLabel}: ${writePrior(prior)}`];
    }
    const now = only ? data[index]?.[only.key] : totals[index];
    return finite(now)
      ? [comparison(now, prior, writePrior, percentIn(locale))]
      : [];
  };
  const readingAt = (index: number, announce: boolean) => {
    if (isFuture(index)) {
      return (
        <Readout
          value="Still to come"
          detail={[nameOf(index), ...compared(index)].join(" · ")}
          announce={announce}
        />
      );
    }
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
        detail={[nameOf(index), ...compared(index)].join(" · ")}
        announce={announce}
      />
    ) : (
      <Readout
        value={nameOf(index)}
        detail={
          stacked
            ? [`${format(totals[index] ?? 0)} in all`, ...compared(index)].join(
                " · ",
              )
            : undefined
        }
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
  const corners: [number, number, number, number] = horizontal
    ? [0, 3, 3, 0]
    : [3, 3, 0, 0];
  // A bucket still to come holds a stub in its first bar's place:
  // zero, raised off the baseline, and drawn in the axis ink.
  const rows = data.map((datum, index) =>
    isFuture(index)
      ? {
          ...datum,
          ...Object.fromEntries(
            series.map((item, i) => [item.key, i === 0 || !stacked ? 0 : null]),
          ),
        }
      : { ...datum },
  );
  const selectedIndex =
    selectedX == null
      ? -1
      : present.findIndex((datum) => datum[x] === selectedX);
  const inspection = useCategoryInspection(data.length, {
    along: horizontal ? "rows" : "columns",
    selection: selectedIndex < 0 ? undefined : nameOf(selectedIndex),
    onActivate:
      onSelectionChange &&
      ((index) => {
        const key = present[index]?.[x];
        if (key != null) {
          onSelectionChange(key === selectedX ? null : key);
        }
      }),
  });
  const barShape = (props: BarShapeProps) =>
    isFuture(props.index) ? (
      <rect
        data-future=""
        x={props.x}
        y={props.y}
        width={props.width}
        height={props.height}
        rx={1}
        fill={ink.axis}
      />
    ) : (
      <Rectangle
        {...props}
        {...(selectedIndex === props.index
          ? { stroke: ink.strong, strokeWidth: 2 }
          : {})}
      />
    );
  const shown = comparing && priors.length > 0;
  const toCome = data.length - firstFuture;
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
        `${stacked ? "Stacked bar" : "Bar"} chart of ${data.length} categories${series.length > 1 ? ` and ${series.length} series` : ""}. ${largest}.${shown ? ` ${previousLabel} is drawn as a dashed outline before each ${stacked ? "stack" : "bar"}.` : ""}${toCome ? ` The last ${toCome === 1 ? "category is" : `${toCome} categories are`} still to come.` : ""}`
      }
      legend={
        legend !== undefined ? (
          legend
        ) : series.length > 1 || shown ? (
          <Legend
            items={[
              ...(shown
                ? [
                    {
                      key: "previous",
                      label: previousLabel,
                      color: "muted" as const,
                      mark: "outline" as const,
                    },
                  ]
                : []),
              ...series.map((item, i) => ({
                key: item.key,
                label: item.label,
                color: colors[i] ?? slotAt(i),
              })),
            ]}
          />
        ) : undefined
      }
      readout={
        <ReadoutSpace
          sample={
            onSelectionChange && present.length > 0 && series.length > 1
              ? readingAt(0, false)
              : null
          }
        >
          {inspection.index !== null ? (
            readingAt(inspection.index, inspection.keyboard)
          ) : selectedIndex >= 0 ? (
            readingAt(selectedIndex, false)
          ) : (
            <Readout idle={idle} />
          )}
        </ReadoutSpace>
      }
      table={{
        columns: [
          { label: xLabel },
          ...series.map((item) => ({ label: item.label, numeric: true })),
          ...(stacked && series.length > 1
            ? [{ label: "Total", numeric: true }]
            : []),
          ...(shown ? [{ label: previousLabel, numeric: true }] : []),
        ],
        rows: data.map((datum, index) => ({
          key: String(index),
          cells: [
            categories[index],
            ...series.map((item) => {
              const value = datum[item.key];
              return isFuture(index)
                ? "Still to come"
                : finite(value)
                  ? writeOf(item)(value)
                  : "No value";
            }),
            ...(stacked && series.length > 1
              ? [isFuture(index) ? "Still to come" : format(totals[index] ?? 0)]
              : []),
            ...(shown ? [writeOrMissing(before(index), writePrior)] : []),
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
              data={rows}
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
              {shown && previous !== undefined && (
                <Bar
                  key="previous"
                  dataKey={previous}
                  name={previousLabel}
                  fill={ink.muted}
                  fillOpacity={0.12}
                  stroke={ink.muted}
                  strokeWidth={1}
                  strokeDasharray="3 2"
                  maxBarSize={horizontal ? 20 : 32}
                  isAnimationActive={false}
                  radius={corners}
                />
              )}
              {series.map((item, i) => (
                <Bar
                  key={item.key}
                  dataKey={item.key}
                  name={item.label}
                  fill={chartColor(colors[i] ?? slotAt(i))}
                  maxBarSize={horizontal ? 20 : 32}
                  isAnimationActive={false}
                  {...(selectedIndex >= 0 ? { shape: barShape } : {})}
                  {...(toCome > 0 && (i === 0 || !stacked)
                    ? {
                        minPointSize: (_: unknown, index: number) =>
                          isFuture(index) ? stub : 0,
                        shape: barShape,
                      }
                    : {})}
                  {...(stacked
                    ? {
                        stackId: "stack",
                        stroke: ink.surface,
                        strokeWidth: 1,
                      }
                    : { radius: corners })}
                />
              ))}
            </RechartsBarChart>
          ),
        });
      }}
    </ChartFrame>
  );
}
