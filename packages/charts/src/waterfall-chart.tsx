import type { ReactNode } from "react";
import {
  Bar,
  CartesianGrid,
  BarChart as RechartsBarChart,
  Rectangle,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import type { BarShapeProps } from "recharts";

import {
  axisProps,
  axisWidth,
  gridProps,
  overhang,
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
import { scaleFor } from "./scale.ts";

/** A step of a waterfall that moves the running total up or down. */
export interface WaterfallChange {
  /** Names the step on the axis, in the readout and in the table. */
  label: string;
  /** The change: positive raises the running total, negative lowers it. */
  delta: number;
}

/**
 * A step of a waterfall that draws the running total so far as a bar from
 * zero, such as "Gross profit" between sales and costs.
 */
export interface WaterfallSubtotal {
  /** Names the subtotal: "Gross profit". */
  label: string;
  /** Marks the step as a subtotal, which takes no delta of its own. */
  subtotal: true;
}

/** A step of a waterfall: a change, or a subtotal of the changes before it. */
export type WaterfallStep = WaterfallChange | WaterfallSubtotal;

export interface WaterfallChartProps extends ChartBaseProps {
  /** The changes and subtotals between the opening and closing totals, in order. */
  data: ReadonlyArray<WaterfallStep>;
  /** The opening total, drawn as the first bar from zero. */
  start: number;
  /**
   * Names the opening total on the axis, in the readout and in the table.
   * @default "Start"
   */
  startLabel?: string;
  /**
   * `"total"` closes the chart with a bar from zero to the running total
   * after the last step; `false` ends it at the last step.
   * @default "total"
   */
  end?: "total" | false;
  /**
   * Names the closing total.
   * @default "End"
   */
  endLabel?: string;
  /**
   * Heads the column of step names in the data table.
   * @default "Step"
   */
  xLabel?: string;
  /** How values are written. Changes take it with their sign: +12, −4. */
  format?: Formatter;
  /**
   * A BCP 47 tag for the values it writes where `format` is left out.
   * Defaults to the runtime's.
   */
  locale?: string;
  /** The plot's height in pixels. @default 200 */
  height?: number;
  /** The readout while nothing is inspected. Defaults to the net change. */
  idle?: ReactNode;
}

/** A drawn bar: a total from zero, or a change floating at the running total. */
interface Column {
  label: string;
  kind: "total" | "rise" | "fall";
  /** The change it makes, or null for a total. */
  change: number | null;
  /** The running total after it. */
  level: number;
  low: number;
  high: number;
}

const isChange = (step: WaterfallStep): step is WaterfallChange =>
  "delta" in step;

/** A total's bar, from zero to the running total. */
const total = (label: string, level: number): Column => ({
  label,
  kind: "total",
  change: null,
  level,
  low: Math.min(0, level),
  high: Math.max(0, level),
});

/**
 * An opening total, the changes that move it, and a closing total, as
 * floating bars joined at the running total by hairlines: what a month's
 * sales, refunds and costs did to the balance. Increases take `data-rise`,
 * decreases `data-fall`, and totals the neutral gray. The readout gives the
 * inspected bar's change and the running total after it.
 */
export function WaterfallChart({
  data,
  start,
  startLabel = "Start",
  end = "total",
  endLabel = "End",
  xLabel = "Step",
  locale,
  format = numberIn(locale),
  height = 200,
  idle,
  state = "ready",
  summary,
  ...frame
}: WaterfallChartProps) {
  const opening = Number.isFinite(start) ? start : 0;
  const steps = data.filter(
    (step) => !isChange(step) || Number.isFinite(step.delta),
  );
  const columns: Array<Column> = [total(startLabel, opening)];
  let running = opening;
  for (const step of steps) {
    if (isChange(step)) {
      const before = running;
      running += step.delta;
      columns.push({
        label: step.label,
        kind: step.delta < 0 ? "fall" : "rise",
        change: step.delta,
        level: running,
        low: Math.min(before, running),
        high: Math.max(before, running),
      });
    } else {
      columns.push(total(step.label, running));
    }
  }
  if (end === "total") {
    columns.push(total(endLabel, running));
  }
  const changes = columns.filter((column) => column.change !== null);
  const inspection = useCategoryInspection(columns.length);
  const scale = scaleFor(
    columns.flatMap((column) => [column.low, column.high]),
  );
  const change = signed(format);
  const resolved = state === "ready" && !changes.length ? "empty" : state;
  const rises = changes.filter((column) => column.kind === "rise").length;
  const largest = changes.reduce<Column | undefined>(
    (best, column) =>
      best === undefined ||
      Math.abs(column.change ?? 0) > Math.abs(best.change ?? 0)
        ? column
        : best,
    undefined,
  );
  const active =
    inspection.index === null ? undefined : columns[inspection.index];
  const categories = columns.map((column) => column.label);
  return (
    <ChartFrame
      {...frame}
      state={resolved}
      height={height}
      summary={
        summary ??
        `Waterfall chart from ${format(opening)} at ${startLabel} to ${format(running)}${end === "total" ? ` at ${endLabel}` : ""}, through ${changes.length} changes: ${rises} up and ${changes.length - rises} down.${largest ? ` The largest change is ${largest.label}, ${change(largest.change ?? 0)}.` : ""}`
      }
      legend={
        <Legend
          items={[
            { key: "rise", label: "Increase", color: "rise" },
            { key: "fall", label: "Decrease", color: "fall" },
            { key: "total", label: "Total", color: "other" },
          ]}
        />
      }
      readout={
        active ? (
          <Readout
            value={
              active.change === null
                ? format(active.level)
                : change(active.change)
            }
            detail={
              active.change === null
                ? active.label
                : `${active.label} · running total ${format(active.level)}`
            }
            announce={inspection.keyboard}
          />
        ) : (
          <Readout idle={idle ?? `Net change ${change(running - opening)}`} />
        )
      }
      table={{
        columns: [
          { label: xLabel },
          { label: "Change", numeric: true },
          { label: "Running total", numeric: true },
        ],
        rows: columns.map((column, index) => ({
          key: String(index),
          cells: [
            column.label,
            column.change === null ? "" : change(column.change),
            format(column.level),
          ],
        })),
      }}
    >
      {(plotWidth) => {
        const valueWidth = axisWidth(scale, format);
        const lastName = overhang(categories.at(-1) ?? "");
        const right = Math.max(
          4,
          lastName -
            Math.floor(
              (plotWidth - valueWidth - lastName) /
                Math.max(1, columns.length) /
                2,
            ),
        );
        // Each bar sits centered in its band, so the next bar's left edge
        // is one band to the right of this one's.
        const band =
          (plotWidth - valueWidth - right) / Math.max(1, columns.length);
        return inspection.surface({
          label: typeof frame.title === "string" ? frame.title : "Chart",
          children: (
            <RechartsBarChart
              width={plotWidth}
              height={height}
              data={columns.map((column) => ({
                label: column.label,
                range: [column.low, column.high],
              }))}
              margin={{ top: 4, right, bottom: 0, left: 0 }}
              barCategoryGap="24%"
              accessibilityLayer={false}
            >
              <CartesianGrid vertical={false} {...gridProps} />
              <XAxis
                {...axisProps}
                type="category"
                dataKey="label"
                interval="preserveStartEnd"
                minTickGap={8}
                tickFormatter={(value: string) => unbroken(value)}
              />
              <YAxis
                {...axisProps}
                type="number"
                width={valueWidth}
                domain={[scale.minimum, scale.maximum]}
                ticks={[...scale.ticks]}
                tickFormatter={(value: number) => unbroken(format(value))}
              />
              {inspection.layer({ fill: ink.hover })}
              {scale.minimum < 0 && (
                <ReferenceLine y={0} stroke={ink.axis} strokeWidth={1} />
              )}
              <Bar
                dataKey="range"
                maxBarSize={32}
                isAnimationActive={false}
                shape={(bar: BarShapeProps) => {
                  const column = columns[bar.index];
                  if (!column) {
                    return <g />;
                  }
                  const top = Math.min(bar.y, bar.y + bar.height);
                  const bottom = Math.max(bar.y, bar.y + bar.height);
                  // The running total after this bar: the top of a rise,
                  // the foot of a fall, the far end of a total from zero.
                  const level =
                    column.kind === "rise" ||
                    (column.kind === "total" && column.level >= 0)
                      ? top
                      : bottom;
                  // A step that changes nothing still marks its place.
                  const flat = bottom - top < 1;
                  const line = Math.round(level - 0.5) + 0.5;
                  return (
                    <g>
                      <Rectangle
                        x={bar.x}
                        y={flat ? level - 0.5 : top}
                        width={bar.width}
                        height={flat ? 1 : bottom - top}
                        radius={flat ? 0 : 2}
                        fill={chartColor(
                          column.kind === "total" ? "other" : column.kind,
                        )}
                      />
                      {bar.index < columns.length - 1 && (
                        <line
                          x1={bar.x + bar.width}
                          x2={bar.x + band}
                          y1={line}
                          y2={line}
                          stroke={ink.axis}
                          strokeWidth={1}
                          shapeRendering="crispEdges"
                        />
                      )}
                    </g>
                  );
                }}
              />
            </RechartsBarChart>
          ),
        });
      }}
    </ChartFrame>
  );
}
