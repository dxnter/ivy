import { color } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useId } from "react";
import type { ReactNode } from "react";

import { truncate } from "./cartesian.tsx";
import { chartColor, ink } from "./color.ts";
import { numberIn, percentIn, signed } from "./format.ts";
import type { Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { useInspection } from "./interaction.ts";
import { Legend } from "./legend.tsx";
import { Readout } from "./readout.tsx";

/** An item of a slope chart: its value at each end. */
export interface SlopeDatum {
  /** Names the item beside its end, in the readout and the table. Unique. */
  label: string;
  /** The value at the start, on the left axis. */
  before: number;
  /** The value at the end, on the right axis. */
  after: number;
}

export interface SlopeChartProps extends ChartBaseProps {
  /** One line per item. Items without both values are left out. */
  data: ReadonlyArray<SlopeDatum>;
  /** Names the two axes, above each: `["Q1 2026", "Q2 2026"]`. */
  axes: readonly [before: string, after: string];
  /**
   * The one line drawn strong while the rest are muted: `"largest"`, the
   * item with the largest change either way; an item's label; or `null`,
   * which draws every line alike.
   * @default "largest"
   */
  emphasis?: string | null;
  /**
   * Draws each line in the tone of its direction: a rise in `data-rise`, a
   * fall in `data-fall` and dashed, so a fall reads without color too. A
   * key names both.
   */
  tone?: boolean;
  /** Formats values beside the axes, in the readout and the table. */
  format?: Formatter;
  /**
   * A BCP 47 tag for the percentage changes it writes, and the values
   * where `format` is left out. Defaults to the runtime's.
   */
  locale?: string;
  /** The plot's height in pixels. Defaults to room for every label. */
  height?: number;
  /** The readout while nothing is inspected. Defaults to the emphasized change, or how many rose and fell. */
  idle?: ReactNode;
}

// The axis names sit above the plot.
const margin = { top: 30, bottom: 10 };
// A label's height in micro text: labels nudged apart keep this between them.
const labelGap = 14;
const characterWidth = 6.4;
const pointRadius = 3;

/**
 * Positions moved apart so no two sit closer than `gap`, each as near its
 * own as it can be, within `top` and `bottom`.
 */
export function spread(
  positions: ReadonlyArray<number>,
  gap: number,
  top: number,
  bottom: number,
): Array<number> {
  const order = positions
    .map((_, i) => i)
    .toSorted((a, b) => (positions[a] ?? 0) - (positions[b] ?? 0));
  const placed = order.map((i) => positions[i] ?? 0);
  // Down from the top, each at least a gap below the one above.
  for (let i = 0; i < placed.length; i++) {
    placed[i] = Math.max(placed[i] ?? 0, i ? (placed[i - 1] ?? 0) + gap : top);
  }
  // Up from the bottom, back inside it where the first pass ran past.
  for (let i = placed.length - 1; i >= 0; i--) {
    placed[i] = Math.min(
      placed[i] ?? 0,
      i === placed.length - 1 ? bottom : (placed[i + 1] ?? 0) - gap,
    );
  }
  const result = Array.from({ length: positions.length }, () => 0);
  order.forEach((index, rank) => {
    result[index] = placed[rank] ?? 0;
  });
  return result;
}

/** Each value's rank from the largest, 1 first; equal values share a rank. */
function ranks(values: ReadonlyArray<number>): Array<number> {
  return values.map(
    (value) => 1 + values.filter((other) => other > value).length,
  );
}

/** The distance from a point to a line segment. */
function toSegment(
  [px, py]: readonly [number, number],
  [ax, ay]: readonly [number, number],
  [bx, by]: readonly [number, number],
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const along = Math.max(
    0,
    Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)),
  );
  return Math.hypot(px - (ax + along * dx), py - (ay + along * dy));
}

const change = (item: SlopeDatum) => item.after - item.before;

// The room the longest label takes, with a gap to the axis.
const longest = (labels: ReadonlyArray<string>) =>
  Math.ceil(
    Math.max(0, ...labels.map((label) => label.length)) * characterWidth + 8,
  );

/**
 * Each item's value at two moments as a line from one axis to the other,
 * such as sales by category in two quarters: the steepest lines changed
 * most, and lines that cross swapped places. One line can be drawn strong
 * against the rest. Labels at both ends are moved apart where they would
 * touch.
 */
export function SlopeChart({
  data,
  axes,
  emphasis = "largest",
  tone = false,
  locale,
  format = numberIn(locale),
  height,
  idle,
  state = "ready",
  summary,
  ...frame
}: SlopeChartProps) {
  const instructions = useId();
  const changeFormat = signed(percentIn(locale));
  const items = data.filter(
    (item) => Number.isFinite(item.before) && Number.isFinite(item.after),
  );
  const rankBefore = ranks(items.map((item) => item.before));
  const rankAfter = ranks(items.map((item) => item.after));
  const largest = items.reduce<number>(
    (best, item, i) =>
      best === -1 ||
      Math.abs(change(item)) > Math.abs(change(items[best] ?? item))
        ? i
        : best,
    -1,
  );
  const emphasized =
    emphasis === null
      ? -1
      : emphasis === "largest"
        ? largest
        : items.findIndex((item) => item.label === emphasis);
  // Top to bottom at the right end, the order the keyboard reads them in.
  const order = items
    .map((_, i) => i)
    .toSorted(
      (a, b) =>
        (items[b]?.after ?? 0) - (items[a]?.after ?? 0) ||
        (items[b]?.before ?? 0) - (items[a]?.before ?? 0),
    );
  const values = items.flatMap((item) => [item.before, item.after]);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const plotHeight =
    height ??
    Math.max(200, items.length * (labelGap + 2) + margin.top + margin.bottom);
  const inner = plotHeight - margin.top - margin.bottom;
  const yOf = (value: number) =>
    high === low
      ? margin.top + inner / 2
      : margin.top + ((high - value) / (high - low)) * inner;
  const writeChange = (item: SlopeDatum) => {
    const difference = signed(format)(change(item));
    return item.before === 0
      ? difference
      : `${difference} (${changeFormat(change(item) / Math.abs(item.before))})`;
  };
  const leftLabel = (item: SlopeDatum) => format(item.before);
  const rightLabel = (item: SlopeDatum) =>
    `${format(item.after)} ${item.label}`;
  // Room for the longest label, or the axis's name, beside each axis.
  const layout = (width: number) => {
    const left = longest([axes[0], ...items.map(leftLabel)]);
    const room = Math.min(
      longest([axes[1], ...items.map(rightLabel)]),
      Math.round(width * 0.45),
    );
    return { left, right: Math.max(left + 24, width - room) };
  };
  const { selected, keyboard, ring, handlers } = useInspection<number>({
    vertical: true,
    // The line nearest the pointer, anywhere along it.
    pick: (event) => {
      if (!items.length) {
        return null;
      }
      const bounds = event.currentTarget.getBoundingClientRect();
      const { left, right } = layout(bounds.width);
      const point = [
        Math.min(right, Math.max(left, event.clientX - bounds.left)),
        event.clientY - bounds.top,
      ] as const;
      let nearest = 0;
      let distance = Infinity;
      items.forEach((item, i) => {
        const d = toSegment(
          point,
          [left, yOf(item.before)],
          [right, yOf(item.after)],
        );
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
    selected !== null && selected < items.length ? selected : null;
  const inspectedItem = inspected === null ? undefined : items[inspected];
  const lifted = (i: number) => i === inspected || i === emphasized;
  // With tone, the lines not drawn strong keep their color and fade.
  const faded = (i: number) =>
    emphasized !== -1 && !lifted(i) && tone ? 0.4 : 1;
  const rises = items.filter((item) => change(item) > 0).length;
  const falls = items.filter((item) => change(item) < 0).length;
  const counts = `${rises} rose · ${falls} fell${
    items.length - rises - falls
      ? ` · ${items.length - rises - falls} unchanged`
      : ""
  }`;
  const strong = items[emphasized];
  const resolved = state === "ready" && !items.length ? "empty" : state;
  const omitted = data.length - items.length;
  const largestItem = items[largest];
  const describeChart = largestItem
    ? `Slope chart of ${items.length} ${items.length === 1 ? "item" : "items"} from ${axes[0]} to ${axes[1]}: ${rises} rose and ${falls} fell. The largest change is ${largestItem.label}, ${writeChange(largestItem)}.${omitted > 0 ? ` ${omitted} without both values ${omitted === 1 ? "is" : "are"} left out.` : ""}`
    : "Slope chart with no items.";
  const lineColor = (item: SlopeDatum, i: number) => {
    if (tone) {
      const delta = change(item);
      return chartColor(delta > 0 ? "rise" : delta < 0 ? "fall" : "muted");
    }
    return emphasized === -1 || i === emphasized ? chartColor(1) : ink.strong;
  };
  const detailOf = (item: SlopeDatum, i: number) =>
    [
      `${axes[0]} ${format(item.before)}`,
      `${axes[1]} ${format(item.after)}`,
      writeChange(item),
      `Rank ${rankBefore[i]} to ${rankAfter[i]}`,
    ].join(" · ");
  return (
    <ChartFrame
      {...frame}
      state={resolved}
      height={plotHeight}
      summary={summary ?? describeChart}
      legend={
        tone ? (
          <Legend
            items={[
              { key: "rise", label: "Rose", color: "rise", mark: "line" },
              { key: "fall", label: "Fell", color: "fall", mark: "dashed" },
            ]}
          />
        ) : undefined
      }
      readout={
        inspectedItem && inspected !== null ? (
          <Readout
            value={inspectedItem.label}
            detail={detailOf(inspectedItem, inspected)}
            announce={keyboard}
          />
        ) : (
          <Readout
            idle={
              idle ??
              (strong
                ? `${emphasized === largest ? "Largest change: " : ""}${strong.label} ${writeChange(strong)}`
                : counts)
            }
          />
        )
      }
      table={{
        columns: [
          { label: "Item" },
          { label: axes[0], numeric: true },
          { label: axes[1], numeric: true },
          { label: "Change", numeric: true },
          { label: "Rank", numeric: true },
        ],
        rows: order.flatMap((i) => {
          const item = items[i];
          return item
            ? [
                {
                  key: item.label,
                  cells: [
                    item.label,
                    format(item.before),
                    format(item.after),
                    writeChange(item),
                    `${rankBefore[i]} to ${rankAfter[i]}`,
                  ],
                },
              ]
            : [];
        }),
      }}
    >
      {(width) => {
        const { left, right } = layout(width);
        const bottom = margin.top + inner;
        const leftAt = spread(
          items.map((item) => yOf(item.before)),
          labelGap,
          margin.top,
          bottom,
        );
        const rightAt = spread(
          items.map((item) => yOf(item.after)),
          labelGap,
          margin.top,
          bottom,
        );
        const room = width - right - 8;
        // Muted lines first, then the emphasized one, then the inspected one.
        const drawn = items
          .map((item, i) => ({ item, i }))
          .toSorted(
            (a, b) =>
              Number(a.i === inspected) - Number(b.i === inspected) ||
              Number(a.i === emphasized) - Number(b.i === emphasized),
          );
        return (
          <div
            role="group"
            aria-label={typeof frame.title === "string" ? frame.title : "Chart"}
            aria-describedby={instructions}
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the plot is one tab stop, read an item at a time with the arrow keys.
            tabIndex={items.length ? 0 : -1}
            {...handlers}
            {...stylex.props(s.surface, ring && s.ring)}
          >
            <svg
              aria-hidden="true"
              width={width}
              height={plotHeight}
              {...stylex.props(s.svg)}
            >
              {[left, right].map((x, i) => (
                <g key={x}>
                  <line
                    x1={Math.round(x) + 0.5}
                    x2={Math.round(x) + 0.5}
                    y1={margin.top - 6}
                    y2={bottom + 6}
                    stroke={ink.axis}
                  />
                  <text
                    x={x}
                    y={10}
                    textAnchor={i ? "start" : "end"}
                    dominantBaseline="central"
                    fill={ink.muted}
                  >
                    {axes[i]}
                  </text>
                </g>
              ))}
              {drawn.map(({ item, i }) => {
                const stroke =
                  i === inspected &&
                  !tone &&
                  emphasized !== -1 &&
                  i !== emphasized
                    ? ink.text
                    : lineColor(item, i);
                const opacity = faded(i);
                return (
                  <g key={item.label} data-line={item.label} opacity={opacity}>
                    <line
                      x1={left}
                      x2={right}
                      y1={yOf(item.before)}
                      y2={yOf(item.after)}
                      stroke={stroke}
                      strokeWidth={lifted(i) ? 2.5 : 1.5}
                      strokeLinecap="round"
                      strokeDasharray={
                        tone && change(item) < 0 ? "5 4" : undefined
                      }
                    />
                    {[
                      [left, item.before],
                      [right, item.after],
                    ].map(([x = 0, value = 0]) => (
                      <circle
                        key={x}
                        cx={x}
                        cy={yOf(value)}
                        r={lifted(i) ? pointRadius + 0.5 : pointRadius}
                        fill={stroke}
                        stroke={ink.surface}
                        strokeWidth={1.5}
                      />
                    ))}
                  </g>
                );
              })}
              {items.map((item, i) => {
                const fill = lifted(i) ? ink.text : ink.secondary;
                const weight = lifted(i) ? 600 : undefined;
                return (
                  <g key={item.label} fontWeight={weight}>
                    <text
                      x={left - 8}
                      y={leftAt[i]}
                      textAnchor="end"
                      dominantBaseline="central"
                      fill={fill}
                    >
                      {leftLabel(item)}
                    </text>
                    <text
                      x={right + 8}
                      y={rightAt[i]}
                      dominantBaseline="central"
                      fill={fill}
                    >
                      {truncate(rightLabel(item), room)}
                    </text>
                  </g>
                );
              })}
            </svg>
            <span id={instructions} {...stylex.props(s.hidden)}>
              Use the arrow keys to read each item, from the top of the right
              axis down.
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
    direction: "ltr",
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
