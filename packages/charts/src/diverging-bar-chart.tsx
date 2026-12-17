import type { ReactNode } from "react";
import {
  Bar,
  CartesianGrid,
  LabelList,
  BarChart as RechartsBarChart,
  Rectangle,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import type { BarShapeProps } from "recharts";

import { barRow } from "./bar-chart.tsx";
import {
  axisProps,
  gridProps,
  labelWidth,
  overhang,
  truncate,
  unbroken,
  useCategoryInspection,
} from "./cartesian.tsx";
import { chartColor, ink } from "./color.ts";
import { numberIn, signed } from "./format.ts";
import type { Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { Legend } from "./legend.tsx";
import { Readout } from "./readout.tsx";
import { roundScale } from "./scale.ts";

/** A row of a diverging bar chart: a change in one direction or the other. */
export interface DivergingDatum {
  label: string;
  /** The change: positive rises, negative falls. */
  value: number;
  /** Context for the readout, after the label: "42% now, 31% before". */
  detail?: ReactNode;
}

export interface DivergingBarChartProps extends ChartBaseProps {
  /** One row per category, in the order to draw them, often by size of change. */
  data: ReadonlyArray<DivergingDatum>;
  /** How changes are written. Defaults to signed numbers: +12, −4. */
  format?: Formatter;
  /**
   * A BCP 47 tag for the values it writes where `format` is left out.
   * Defaults to the runtime's.
   */
  locale?: string;
  /**
   * What the readout says after the inspected row's change, in place of
   * its label and detail: "Pears: 31% of the harvest, up from 24%". Takes
   * the row and its index. Defaults to "Pears · 31% now".
   */
  describe?: (datum: DivergingDatum, index: number) => ReactNode;
  /**
   * Fixes the scale's ends, so charts side by side share one scale.
   * Defaults to the largest change, the same distance either side of zero.
   */
  domain?: readonly [number, number];
  /**
   * What a rise and a fall are called in the legend.
   * @default { rise: "Rose", fall: "Fell" }
   */
  names?: { rise: string; fall: string };
  /** The plot's height. Defaults to 32 a row. */
  height?: number;
  /** The readout while nothing is inspected. Defaults to how many rose and fell: "3 rose · 2 fell". */
  idle?: ReactNode;
}

// Room beside the longest bar for its value.
const valueRoom = 44;

/**
 * The scale for changes between `low` and `high`. Ends the same distance
 * either side of zero step out from it in the same round ticks, so zero
 * is always a tick; uneven ends get round ticks across the span.
 */
function divergingScale([low, high]: readonly [number, number]) {
  const from = Math.min(0, low);
  const to = Math.max(0, high);
  if (from !== -to) {
    return roundScale(from, to, 4);
  }
  const half = roundScale(0, to || 1, 2);
  return {
    minimum: -half.maximum,
    maximum: half.maximum,
    ticks: [
      ...half.ticks
        .slice(1)
        .map((tick) => -tick)
        .reverse(),
      ...half.ticks,
    ],
  };
}

/**
 * Changes either side of zero, such as shares that rose and fell against
 * last year: rises run right in `data-rise`, falls left in `data-fall`.
 * The pair carries no meaning of good or bad; use status colors elsewhere
 * when it does.
 */
export function DivergingBarChart({
  data,
  locale,
  format = signed(numberIn(locale)),
  describe,
  domain,
  names = { rise: "Rose", fall: "Fell" },
  height,
  idle,
  state = "ready",
  summary,
  ...frame
}: DivergingBarChartProps) {
  const rows = data.filter((row) => Number.isFinite(row.value));
  const inspection = useCategoryInspection(rows.length, { along: "rows" });
  const most = Math.max(0, ...rows.map((row) => Math.abs(row.value)));
  const scale = divergingScale(domain ?? [-most, most]);
  const plotHeight = height ?? Math.max(1, rows.length) * barRow + 24;
  const resolved = state === "ready" && most === 0 ? "empty" : state;
  const active = inspection.index === null ? undefined : rows[inspection.index];
  const rises = rows.filter((row) => row.value > 0).length;
  const falls = rows.filter((row) => row.value < 0).length;
  return (
    <ChartFrame
      {...frame}
      state={resolved}
      height={plotHeight}
      summary={
        summary ??
        `Diverging bar chart of ${rows.length} categories: ${rises} rose and ${falls} fell. The largest change is ${format(rows.reduce((best, row) => (Math.abs(row.value) > Math.abs(best) ? row.value : best), 0))}.`
      }
      legend={
        <Legend
          items={[
            { key: "rise", label: names.rise, color: "rise" },
            { key: "fall", label: names.fall, color: "fall" },
          ]}
        />
      }
      readout={
        active ? (
          <Readout
            value={format(active.value)}
            detail={
              describe ? (
                describe(active, inspection.index ?? 0)
              ) : active.detail == null ? (
                active.label
              ) : (
                <>
                  {active.label} · {active.detail}
                </>
              )
            }
            announce={inspection.keyboard}
          />
        ) : (
          <Readout
            idle={
              idle ??
              `${rows.filter((row) => row.value > 0).length} ${names.rise.toLowerCase()} · ${rows.filter((row) => row.value < 0).length} ${names.fall.toLowerCase()}`
            }
          />
        )
      }
      table={{
        columns: [{ label: "Category" }, { label: "Change", numeric: true }],
        rows: rows.map((row) => ({
          key: row.label,
          cells: [row.label, format(row.value)],
        })),
      }}
    >
      {(plotWidth) => {
        const nameWidth = labelWidth(
          rows.map((row) => row.label),
          [40, Math.max(40, Math.round(plotWidth * 0.3))],
        );
        return inspection.surface({
          label: typeof frame.title === "string" ? frame.title : "Chart",
          children: (
            <RechartsBarChart
              width={plotWidth}
              height={plotHeight}
              data={rows.map((row) => ({ ...row }))}
              layout="vertical"
              margin={{
                top: 4,
                right: Math.max(valueRoom, overhang(format(scale.maximum))),
                bottom: 0,
                left: 0,
              }}
              barCategoryGap="28%"
              accessibilityLayer={false}
            >
              <CartesianGrid horizontal={false} {...gridProps} />
              <XAxis
                {...axisProps}
                type="number"
                height={20}
                domain={[scale.minimum, scale.maximum]}
                ticks={[...scale.ticks]}
                tickFormatter={(value: number) => unbroken(format(value))}
              />
              <YAxis
                {...axisProps}
                type="category"
                dataKey="label"
                // The names stand off the plot by the room a fall's value
                // needs, so a long fall's label never runs into its name.
                width={nameWidth + valueRoom}
                tickMargin={valueRoom}
                interval={0}
                tickFormatter={(value: string) =>
                  unbroken(truncate(value, nameWidth - 6))
                }
              />
              {inspection.layer({ fill: ink.hover })}
              <ReferenceLine x={0} stroke={ink.axis} strokeWidth={1} />
              <Bar
                dataKey="value"
                maxBarSize={20}
                radius={3}
                isAnimationActive={false}
                shape={(bar: BarShapeProps) => (
                  <Rectangle
                    {...bar}
                    fill={chartColor(
                      (rows[bar.index]?.value ?? 0) < 0 ? "fall" : "rise",
                    )}
                  />
                )}
              >
                <LabelList
                  dataKey="value"
                  content={({ x, y, width, height, value }) => {
                    const amount = Number(value);
                    const left = Number(x) + (amount < 0 ? 0 : Number(width));
                    // A falling bar is drawn from its end, so its width is
                    // negative or its x is the end: either way, the label
                    // sits past the end farther from zero.
                    const end =
                      amount < 0
                        ? Math.min(Number(x), Number(x) + Number(width))
                        : left;
                    return (
                      <text
                        x={amount < 0 ? end - 6 : end + 6}
                        y={Number(y) + Number(height) / 2}
                        dominantBaseline="central"
                        textAnchor={amount < 0 ? "end" : "start"}
                        fill={ink.secondary}
                      >
                        {format(amount)}
                      </text>
                    );
                  }}
                />
              </Bar>
            </RechartsBarChart>
          ),
        });
      }}
    </ChartFrame>
  );
}
