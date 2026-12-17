import { color, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { numberIn, percentIn } from "./format.ts";
import type { Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { useMarks } from "./interaction.ts";
import { Readout } from "./readout.tsx";

export interface HistogramProps extends ChartBaseProps {
  /** Missing and nonfinite samples are reported separately. */
  samples: ReadonlyArray<number | null>;
  /** Increasing, evenly spaced boundaries covering the samples. */
  edges: ReadonlyArray<number>;
  /** Report the share strictly above this level. */
  target?: number;
  /** Formats values and boundaries in the original unit. */
  format?: Formatter;
  /**
   * A BCP 47 tag for the shares it writes, and the values where `format`
   * is left out. Defaults to the runtime's.
   */
  locale?: string;
}

/**
 * How many samples, sorted from least to greatest, fall in each interval
 * between increasing `edges`. An interval holds its lower boundary and not
 * its upper one, except the last, which holds both. Samples outside the
 * edges are not counted.
 */
export function countBins(
  sorted: ReadonlyArray<number>,
  edges: ReadonlyArray<number>,
): Array<number> {
  const last = edges.at(-1) ?? 0;
  // A sorted sample advances exactly once, including values on an edge.
  let cursor = 0;
  while (cursor < sorted.length && (sorted[cursor] ?? 0) < (edges[0] ?? 0)) {
    cursor++;
  }
  return edges.slice(1).map((high) => {
    const start = cursor;
    while (
      cursor < sorted.length &&
      ((sorted[cursor] ?? Infinity) < high ||
        (high === last && (sorted[cursor] ?? Infinity) <= last))
    ) {
      cursor++;
    }
    return cursor - start;
  });
}

/** A distribution over equal intervals with the last boundary included. */
export function Histogram({
  samples,
  edges,
  target,
  locale,
  format = numberIn(locale),
  state = "ready",
  summary,
  ...frame
}: HistogramProps) {
  const formatShare = percentIn(locale);
  const sorted = samples
    .filter(
      (value): value is number => value !== null && Number.isFinite(value),
    )
    .sort((a, b) => a - b);
  const total = sorted.length;
  const first = edges[0] ?? 0;
  const last = edges.at(-1) ?? 0;
  const step = (last - first) / (edges.length - 1);
  const malformed =
    edges.length < 2 ||
    !Number.isFinite(step) ||
    step <= 0 ||
    edges.some((edge, i) => {
      const prior = edges[i - 1];
      return (
        !Number.isFinite(edge) ||
        (prior !== undefined &&
          (edge <= prior || Math.abs(edge - prior - step) > step * 1e-8))
      );
    });
  const error = malformed
    ? "Supply at least two increasing, equally spaced edges."
    : (sorted[0] ?? first) < first || (sorted.at(-1) ?? last) > last
      ? "Extend the edges to include every sample."
      : target !== undefined && !Number.isFinite(target)
        ? "Supply a finite target."
        : null;
  const resolved =
    state !== "ready" ? state : !total ? "empty" : error ? "error" : "ready";
  const middle = Math.floor(total / 2);
  const right = sorted[middle] ?? 0;
  const median = total % 2 ? right : (sorted[middle - 1] ?? 0) / 2 + right / 2;
  const missing = samples.length - total;
  const above =
    target === undefined
      ? null
      : sorted.filter((sample) => sample > target).length;
  const detail = `Median ${format(median)} · ${total} samples${missing ? ` · ${missing} missing` : ""}${above !== null && target !== undefined ? ` · ${above} (${formatShare(above / total)}) above ${format(target)}` : ""}`;
  const bins: Array<{
    key: string;
    interval: string;
    count: number;
    share: string;
    cumulative: string;
  }> = [];
  if (resolved === "ready") {
    let running = 0;
    for (const [i, count] of countBins(sorted, edges).entries()) {
      const low = edges[i] ?? first;
      const high = edges[i + 1] ?? last;
      running += count;
      const interval = `${format(low)} to ${high === last ? "" : "under "}${format(high)}`;
      bins.push({
        key: String(low),
        interval,
        count,
        share: formatShare(count / total),
        cumulative: formatShare(running / total),
      });
    }
  }
  const marks = useMarks({ keys: bins.map((bin) => bin.key) });
  const peak = bins.reduce((max, bin) => Math.max(bin.count, max), 1);
  const active = bins.find((bin) => bin.key === marks.active);
  const explain = (bin: (typeof bins)[number]) =>
    `${bin.count} (${bin.share}) · ${bin.cumulative} cumulative`;
  return (
    <ChartFrame
      {...frame}
      height={204}
      state={resolved}
      {...(error && state === "ready" ? { errorMessage: error } : {})}
      {...(resolved === "ready" ? { summary: summary ?? detail } : {})}
      readout={
        <Readout
          idle={detail}
          value={active?.interval}
          detail={active && explain(active)}
        />
      }
      table={{
        columns: [
          { label: "Interval" },
          { label: "Count", numeric: true },
          { label: "Share", numeric: true },
          { label: "Cumulative", numeric: true },
        ],
        rows: bins.map((bin) => ({
          key: bin.key,
          cells: [bin.interval, bin.count, bin.share, bin.cumulative],
        })),
      }}
    >
      {() => (
        <div {...stylex.props(s.plot)}>
          <div
            role="group"
            aria-label="Intervals"
            {...marks.container}
            {...stylex.props(s.bins)}
          >
            {bins.map((bin) => (
              <div
                key={bin.key}
                role="img"
                aria-label={`${bin.interval}, ${explain(bin)}`}
                {...marks.mark(bin.key)}
                {...stylex.props(
                  s.slot,
                  bin === active && s.active,
                  marks.ring === bin.key && s.ring,
                )}
              >
                <div {...stylex.props(s.bar(`${(100 * bin.count) / peak}%`))} />
              </div>
            ))}
            {target !== undefined && target >= first && target <= last && (
              <span
                aria-hidden="true"
                {...stylex.props(
                  s.target(`${(100 * (target - first)) / (last - first)}%`),
                )}
              />
            )}
          </div>
          <div {...stylex.props(s.axis)}>
            <span>{format(first)}</span>
            {bins.length > 1 && (
              <span>{format(first + (last - first) / 2)}</span>
            )}
            <span>{format(last)}</span>
          </div>
        </div>
      )}
    </ChartFrame>
  );
}

const s = stylex.create({
  plot: {
    display: "flex",
    flexDirection: "column",
    height: "100%",
    gap: 4,
    direction: "ltr",
  },
  bins: {
    display: "flex",
    position: "relative",
    flexGrow: 1,
    touchAction: "pan-y",
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeDefault,
  },
  slot: {
    display: "flex",
    flexDirection: "column",
    flex: "1 1 0",
    minWidth: 0,
    justifyContent: "flex-end",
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
  bar: (height: string) => ({
    height,
    marginInline: 1,
    borderStartStartRadius: 3,
    borderStartEndRadius: 3,
    backgroundColor: color.data1,
    pointerEvents: "none",
  }),
  target: (left: string) => ({
    position: "absolute",
    left,
    top: 0,
    bottom: 0,
    borderInlineStartWidth: 2,
    borderInlineStartStyle: "dashed",
    borderInlineStartColor: color.warningText,
    pointerEvents: "none",
    boxShadow: `0 0 0 1px ${color.surfaceRaised}`,
  }),
  axis: {
    display: "flex",
    justifyContent: "space-between",
    gap: 8,
    color: color.textMuted,
    fontSize: text.captionSize,
    fontVariantNumeric: "tabular-nums",
  },
});
