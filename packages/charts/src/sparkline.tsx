import { color, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useEffectEvent, useId } from "react";

import { chartColor, ink } from "./color.ts";
import type { ChartColor } from "./color.ts";
import { useInspection } from "./interaction.ts";
import { extent, position } from "./scale.ts";

export interface SparklineProps {
  /** The readings in order; null is a gap. */
  values: ReadonlyArray<number | null>;
  /** Bars compare equally spaced counts. Timestamped data keeps its time axis and line. */
  variant?: "line" | "bar";
  /** The line's accessible name, such as "Requests, last 24 hours". */
  label: string;
  /** @default 1 */
  color?: ChartColor;
  /** When each reading was taken, to space them by time rather than evenly. */
  timestamps?: ReadonlyArray<number>;
  /** The span of time the line is drawn across, with `timestamps`. */
  timeRange?: readonly [number, number];
  /**
   * A fixed scale, such as 0 to 100 for a share of a limit. Without one the
   * line fills its height from its lowest reading to its highest.
   */
  valueRange?: readonly [number, number];
  /**
   * Shades beneath the line: down to the scale's start on a fixed scale, so
   * the fill is the reading's share of it, and fading otherwise.
   */
  area?: boolean;
  /** A level marked by a hairline across the line, such as a limit. */
  rule?: number;
  /**
   * The readings are no longer current: the line is drawn faded, so it is
   * not read as how things stand now. Say so beside it as well.
   */
  stale?: boolean;
  /**
   * The line's height in pixels.
   * @default 40
   */
  height?: number;
  /**
   * Makes the line inspectable: called with the index of the reading under
   * the pointer or the keyboard's selection, or null once it clears, and
   * whether the keyboard chose it. Show that reading beside the line.
   */
  onInspect?: (index: number | null, keyboard: boolean) => void;
  /** Inspection time in epoch milliseconds, or a reading index without timestamps. */
  cursorTime?: number | null;
  /** Reports the time or index chosen here, or null on release. */
  onCursorChange?: (time: number | null) => void;
  /** Named instants on the time axis, in the same units as cursorTime. */
  markers?: ReadonlyArray<{ time: number; label: string }>;
}

const finite = (value: number | null | undefined): value is number =>
  value != null && Number.isFinite(value);

/**
 * A small line with no axes, for a trend beside a number: in a metric
 * card, a table row, a list of small multiples. It stretches to its
 * container's width; strokes keep their weight at any width.
 */
export function Sparkline({
  values,
  variant = "line",
  label,
  color: slot = 1,
  timestamps,
  timeRange,
  valueRange,
  area = false,
  rule,
  stale = false,
  height = 40,
  onInspect,
  cursorTime,
  onCursorChange,
  markers = [],
}: SparklineProps) {
  const gradient = useId();
  const instructions = useId();
  const stroke = chartColor(slot);
  // The readings a selection can rest on, in order.
  const observed = values.flatMap((value, index) =>
    finite(value) ? [index] : [],
  );
  const bars = variant === "bar" && timestamps === undefined;
  const step = 100 / Math.max(1, values.length);
  const x = (index: number) => {
    if (bars) {
      return (index + 0.5) * step;
    }
    const at = timestamps?.[index];
    return timeRange && at !== undefined
      ? ((at - timeRange[0]) / (timeRange[1] - timeRange[0] || 1)) * 100
      : values.length === 1
        ? 50
        : (index / (values.length - 1)) * 100;
  };
  const positionOf = (time: number) => {
    if (timeRange && timestamps) {
      return ((time - timeRange[0]) / (timeRange[1] - timeRange[0] || 1)) * 100;
    }
    const index = timestamps ? timestamps.indexOf(time) : time;
    return index >= 0 && index < values.length ? x(index) : Number.NaN;
  };
  const nearestIndex = (at: number, includeGaps: boolean) => {
    if (!(at >= 0 && at <= 100)) {
      return null;
    }
    return values.reduce<number | null>((best, value, index) => {
      if (!includeGaps && !finite(value)) {
        return best;
      }
      return best === null || Math.abs(x(index) - at) < Math.abs(x(best) - at)
        ? index
        : best;
    }, null);
  };
  const match =
    cursorTime == null
      ? cursorTime
      : nearestIndex(positionOf(cursorTime), true);
  const { selected, keyboard, ring, handlers } = useInspection<number>({
    value: match,
    onChange:
      onCursorChange &&
      ((index) =>
        onCursorChange(index === null ? null : (timestamps?.[index] ?? index))),
    pick: (event) => {
      const bounds = event.currentTarget.getBoundingClientRect();
      const at = ((event.clientX - bounds.left) / (bounds.width || 1)) * 100;
      // A linked pointer can name the time of a missing reading.
      return nearestIndex(
        Math.max(0, Math.min(100, at)),
        onCursorChange !== undefined,
      );
    },
    step: (current, key) => {
      if (current !== null && !finite(values[current])) {
        if (key === "ArrowLeft") {
          return (
            observed.findLast((index) => index < current) ?? observed[0] ?? null
          );
        }
        if (key === "ArrowRight") {
          return (
            observed.find((index) => index > current) ?? observed.at(-1) ?? null
          );
        }
      }
      const position =
        current === null ? observed.length - 1 : observed.indexOf(current);
      const next =
        key === "ArrowLeft"
          ? position - 1
          : key === "ArrowRight"
            ? position + 1
            : key === "Home"
              ? 0
              : observed.length - 1;
      return observed[Math.max(0, Math.min(observed.length - 1, next))] ?? null;
    },
  });
  const report = useEffectEvent(() =>
    onInspect?.(
      selected !== null && finite(values[selected]) ? selected : null,
      keyboard,
    ),
  );
  useEffect(() => {
    report();
  }, [selected, keyboard]);
  if (!observed.length) {
    return (
      <div {...stylex.props(s.empty, s.height(height))}>
        <span {...stylex.props(s.emptyText)}>No readings</span>
      </div>
    );
  }
  const [bottom, top] = valueRange ?? extent(values);
  const min = bars ? Math.min(0, bottom) : bottom;
  const max = bars ? Math.max(0, top) : top;
  const scale = { minimum: min, maximum: max, ticks: [], log: false };
  // The drawing is 100 by 40 units, stretched to the element; 2 units of
  // room top and bottom keep the stroke's caps inside it.
  const y = (value: number) =>
    max === min
      ? bars
        ? 38
        : 20
      : 38 - position(scale, Math.min(max, Math.max(min, value))) * 36;
  // Runs of consecutive readings; a missing one ends a run.
  const runs: Array<Array<[number, number]>> = [];
  values.forEach((value, index) => {
    if (!finite(value)) {
      if (runs.at(-1)?.length) {
        runs.push([]);
      }
      return;
    }
    if (!runs.length) {
      runs.push([]);
    }
    runs.at(-1)?.push([x(index), y(value)]);
  });
  const segments = runs.filter((run) => run.length);
  const path = segments
    .map((run) =>
      run.map(([at, value], i) => `${i ? "L" : "M"}${at} ${value}`).join(" "),
    )
    .join(" ");
  const floor = valueRange ? y(min) : 40;
  const shade = segments
    .flatMap((run) =>
      run.length > 1
        ? [
            `M${run[0]?.[0]} ${floor} ${run.map(([at, value]) => `L${at} ${value}`).join(" ")} L${run.at(-1)?.[0]} ${floor} Z`,
          ]
        : [],
    )
    .join(" ");
  const inspectable = onInspect !== undefined || onCursorChange !== undefined;
  const cursor =
    cursorTime != null
      ? positionOf(cursorTime)
      : selected === null
        ? Number.NaN
        : x(selected);
  const marked = selected === null ? null : values[selected];
  return (
    <>
      <svg
        role="img"
        aria-label={
          bars
            ? `${label}, ${values.length} periods, first ${values[0] ?? "no reading"}, last ${values.at(-1) ?? "no reading"}`
            : label
        }
        viewBox="0 0 100 40"
        preserveAspectRatio="none"
        {...(inspectable
          ? { tabIndex: 0, "aria-describedby": instructions, ...handlers }
          : {})}
        {...stylex.props(
          s.line,
          s.height(height),
          inspectable && s.inspectable,
          ring && s.ring,
        )}
      >
        {rule !== undefined && (
          <line
            x1="0"
            x2="100"
            y1={y(rule)}
            y2={y(rule)}
            stroke={ink.muted}
            strokeWidth="1"
            strokeDasharray="2 2"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {bars ? (
          <g>
            <line
              x1={0}
              x2={100}
              y1={y(0)}
              y2={y(0)}
              stroke={ink.muted}
              vectorEffect="non-scaling-stroke"
            />
            {observed.map((i) => (
              <rect
                key={i}
                x={x(i) - step * 0.4}
                width={step * 0.8}
                y={Math.min(y(0), y(values[i] ?? 0))}
                height={Math.abs(y(values[i] ?? 0) - y(0))}
                fill={stroke}
              />
            ))}
          </g>
        ) : (
          <>
            {area && shade && (
              <>
                <defs>
                  <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={stroke} stopOpacity={0.24} />
                    <stop
                      offset="100%"
                      stopColor={stroke}
                      stopOpacity={valueRange ? 0.24 : 0}
                    />
                  </linearGradient>
                </defs>
                <path
                  d={shade}
                  fill={`url(#${gradient})`}
                  stroke="none"
                  opacity={stale ? 0.5 : undefined}
                />
              </>
            )}
            <path
              d={path}
              fill="none"
              stroke={stroke}
              opacity={stale ? 0.45 : undefined}
              strokeDasharray={stale ? "3 3" : undefined}
              strokeWidth="1.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
            {values.map((value, index) =>
              finite(value) &&
              !finite(values[index - 1]) &&
              !finite(values[index + 1]) ? (
                // A lone reading: a round cap on a zero-length stroke that does
                // not scale, so the stretched drawing cannot flatten it.
                <path
                  // oxlint-disable-next-line react/no-array-index-key -- a reading's position identifies it in this ordered series.
                  key={index}
                  d={`M${x(index)} ${y(value)}h0`}
                  stroke={stroke}
                  strokeWidth="4"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              ) : null,
            )}
          </>
        )}
        {markers.map(({ time, label: name }) => {
          const at = positionOf(time);
          return at >= 0 && at <= 100 ? (
            <line
              key={time + "-" + name}
              x1={at}
              x2={at}
              y1="0"
              y2="40"
              stroke={ink.muted}
              strokeDasharray="2 2"
              vectorEffect="non-scaling-stroke"
            >
              <title>{name}</title>
            </line>
          ) : null;
        })}
        {cursor >= 0 && cursor <= 100 && (
          <line
            x1={cursor}
            x2={cursor}
            y1="0"
            y2="40"
            stroke={ink.strong}
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {selected !== null && finite(marked) && (
          <g>
            <path
              d={`M${x(selected)} ${y(marked)}h0`}
              stroke={ink.surface}
              strokeWidth="9"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={`M${x(selected)} ${y(marked)}h0`}
              stroke={stroke}
              strokeWidth="6"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        )}
      </svg>
      {inspectable && (
        <span id={instructions} {...stylex.props(s.hidden)}>
          Use the arrow keys to read each point.
        </span>
      )}
    </>
  );
}

const s = stylex.create({
  line: { display: "block", width: "100%", overflow: "visible" },
  height: (height: number) => ({ height }),
  inspectable: {
    touchAction: "pan-y",
    userSelect: "none",
    WebkitTapHighlightColor: "transparent",
    outline: "none",
    borderRadius: 2,
  },
  ring: {
    outlineStyle: "solid",
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: 2,
  },
  empty: { display: "flex", alignItems: "center" },
  emptyText: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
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
