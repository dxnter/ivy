import { Slider } from "@dxnter/ui";
import { color } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";

import { numberIn } from "./format.ts";
import type { Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { countBins } from "./histogram.tsx";
import { Readout } from "./readout.tsx";
import { roundScale } from "./scale.ts";

export interface RangeHistogramProps extends ChartBaseProps {
  /** The values the range filters. Missing and nonfinite samples are left out. */
  samples: ReadonlyArray<number | null>;
  /** The chosen range, low then high, for a range the caller holds. */
  value?: readonly [number, number];
  /**
   * The range chosen at first, for a range the histogram holds itself.
   * Defaults to the whole scale.
   */
  defaultValue?: readonly [number, number];
  /** Called on every change while a thumb is dragged or stepped. */
  onValueChange?: (value: [number, number]) => void;
  /**
   * The scale's low end. Defaults to the least sample, rounded down to a
   * whole bar. A thumb at an end keeps every sample past it.
   */
  min?: number;
  /**
   * The scale's high end. Defaults to the greatest sample, rounded up to a
   * whole bar. A thumb at an end keeps every sample past it.
   */
  max?: number;
  /**
   * How far a thumb moves at a time. Defaults to a round step that divides
   * the samples' span into about a hundred.
   */
  step?: number;
  /** Formats values in the readout, the thumbs' names and the axis. */
  format?: Formatter;
  /**
   * A BCP 47 tag for the values and counts it writes where `format` and
   * `countLabel` are left out. Defaults to the runtime's.
   */
  locale?: string;
  /**
   * Writes how many samples the range keeps out of all of them, after the
   * range in the readout: "214 of 1,032 orders".
   * @default "214 of 1,032"
   */
  countLabel?: (kept: number, total: number) => string;
}

// About this many bars across the scale, each a whole number of steps wide.
const barTarget = 24;
const barsHeight = 72;
// A finger's 44px around the thumbs, held on every pointer so the plot
// keeps one height.
const sliderHeight = 44;
const axisHeight = 14;

// Arithmetic on round steps leaves float residue.
const tidy = (value: number) => Number(value.toPrecision(12));

/** The default `countLabel`, its counts written in a locale. */
const countIn = (locale: string | undefined) => {
  const count = numberIn(locale);
  return (kept: number, total: number) => `${count(kept)} of ${count(total)}`;
};

/**
 * A two-thumb range drawn under the samples' own histogram, such as a
 * price filter over a shop's orders. Bars inside the range are drawn in
 * full and bars outside it muted, and the readout counts how many samples
 * the range keeps.
 */
export function RangeHistogram({
  samples,
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  step,
  locale,
  format = numberIn(locale),
  countLabel = countIn(locale),
  state = "ready",
  summary,
  ...frame
}: RangeHistogramProps) {
  const [held, setHeld] = useState<readonly [number, number] | null>(
    defaultValue ?? null,
  );
  // What a screen reader hears once a change is finished.
  const [settled, setSettled] = useState("");
  const sorted = samples
    .filter(
      (sample): sample is number => sample !== null && Number.isFinite(sample),
    )
    .sort((a, b) => a - b);
  const total = sorted.length;
  const lowest = sorted[0] ?? 0;
  const highest = sorted.at(-1) ?? 0;
  const fine = roundScale(lowest, Math.max(highest, lowest + 1), 100);
  const stride = step ?? tidy((fine.ticks[1] ?? 1) - (fine.ticks[0] ?? 0));
  // Bars a whole number of steps wide, about barTarget across the span,
  // with the ends on whole bars unless given.
  const barSteps = Math.max(
    1,
    Math.ceil(tidy(((max ?? highest) - (min ?? lowest)) / stride) / barTarget),
  );
  const barWidth = tidy(barSteps * stride);
  const start = min ?? tidy(Math.floor(tidy(lowest / barWidth)) * barWidth);
  const end =
    max ??
    tidy(
      Math.max(
        start + barWidth,
        Math.ceil(tidy(highest / barWidth)) * barWidth,
      ),
    );
  const error =
    !Number.isFinite(stride) ||
    stride <= 0 ||
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start >= end
      ? "Supply a min below max and a step above zero."
      : null;
  const resolved =
    state !== "ready" ? state : !total ? "empty" : error ? "error" : "ready";
  const edges: Array<number> = [];
  if (resolved === "ready") {
    for (let i = 0; edges.length <= barTarget * 2; i++) {
      const edge = tidy(start + i * barWidth);
      if (edge >= end) {
        edges.push(end);
        break;
      }
      edges.push(edge);
    }
  }
  const clamp = (at: number) => Math.min(end, Math.max(start, at));
  // Samples past an end count in the bar at that end.
  const counts = countBins(sorted.map(clamp), edges);
  const chosen = value ?? held ?? [start, end];
  const low = clamp(Math.min(chosen[0], chosen[1]));
  const high = clamp(Math.max(chosen[0], chosen[1]));
  const keptBetween = (from: number, to: number) =>
    sorted.filter(
      (sample) =>
        (from <= start || sample >= from) && (to >= end || sample <= to),
    ).length;
  const kept = keptBetween(low, high);
  const peak = Math.max(1, ...counts);
  const percent = (at: number) => (100 * (at - start)) / (end - start);
  const range = `${format(low)} to ${format(high)}`;
  const intervals = counts.map((count, i) => {
    const from = edges[i] ?? start;
    const to = edges[i + 1] ?? end;
    return {
      key: String(from),
      interval: `${format(from)} to ${i === counts.length - 1 ? "" : "under "}${format(to)}`,
      span: to - from,
      count,
    };
  });
  const label = typeof frame.title === "string" ? frame.title : "Range";
  const change = (next: ReadonlyArray<number>) => {
    const pair: [number, number] = [next[0] ?? start, next[1] ?? end];
    setHeld(pair);
    onValueChange?.(pair);
  };
  const bars = (inside: boolean) =>
    intervals.map((bin) => (
      <div key={bin.key} {...stylex.props(s.slot(bin.span))}>
        <div
          {...stylex.props(
            s.bar(`${(100 * bin.count) / peak}%`),
            inside ? s.barInside : s.barOutside,
          )}
        />
      </div>
    ));
  return (
    <ChartFrame
      {...frame}
      height={barsHeight + 4 + sliderHeight + axisHeight}
      state={resolved}
      {...(error && state === "ready" ? { errorMessage: error } : {})}
      {...(resolved === "ready"
        ? {
            summary:
              summary ??
              `Distribution of ${total} samples from ${format(start)} to ${format(end)}. The range from ${range} keeps ${countLabel(kept, total)}.`,
          }
        : {})}
      readout={<Readout value={range} detail={countLabel(kept, total)} />}
      table={{
        columns: [{ label: "Interval" }, { label: "Count", numeric: true }],
        rows: intervals.map((bin) => ({
          key: bin.key,
          cells: [bin.interval, bin.count],
        })),
      }}
    >
      {() => (
        <div {...stylex.props(s.plot)}>
          <div aria-hidden="true" {...stylex.props(s.bars)}>
            <div {...stylex.props(s.layer)}>{bars(false)}</div>
            <div
              data-inside=""
              {...stylex.props(
                s.layer,
                s.inside(`inset(0 ${100 - percent(high)}% 0 ${percent(low)}%)`),
              )}
            >
              {bars(true)}
            </div>
          </div>
          <div {...stylex.props(s.slider)}>
            <Slider<ReadonlyArray<number>>
              value={[low, high]}
              onValueChange={change}
              onValueCommitted={(next) =>
                setSettled(
                  countLabel(
                    keptBetween(next[0] ?? start, next[1] ?? end),
                    total,
                  ),
                )
              }
              min={start}
              max={end}
              step={stride}
              // Page Up and Page Down move a thumb one bar.
              largeStep={barWidth}
              formatValue={format}
              readout="none"
              aria-label={label}
            />
          </div>
          <div aria-hidden="true" {...stylex.props(s.axis)}>
            <span>{format(start)}</span>
            <span>{format(end)}</span>
          </div>
          <span aria-live="polite" {...stylex.props(s.hidden)}>
            {settled}
          </span>
        </div>
      )}
    </ChartFrame>
  );
}

const s = stylex.create({
  // Inset by half a thumb, so a thumb at either end stays inside the plot
  // and the bars line up with the track beneath them.
  plot: {
    display: "flex",
    flexDirection: "column",
    height: "100%",
    paddingInline: 8,
    boxSizing: "border-box",
    direction: "ltr",
  },
  bars: {
    position: "relative",
    flexShrink: 0,
    height: barsHeight,
    marginBottom: 4,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeDefault,
  },
  layer: {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "flex-end",
  },
  // The bars again in full, cut to the range.
  inside: (clip: string) => ({ clipPath: clip }),
  slot: (span: number) => ({
    display: "flex",
    flexDirection: "column",
    justifyContent: "flex-end",
    flexGrow: span,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    height: "100%",
  }),
  bar: (height: string) => ({
    height,
    marginInline: 1,
    borderStartStartRadius: 2,
    borderStartEndRadius: 2,
  }),
  barOutside: { backgroundColor: color.strokeDefault },
  barInside: { backgroundColor: color.data1 },
  slider: {
    display: "flex",
    alignItems: "center",
    flexShrink: 0,
    height: sliderHeight,
  },
  axis: {
    display: "flex",
    justifyContent: "space-between",
    gap: 8,
    height: axisHeight,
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
