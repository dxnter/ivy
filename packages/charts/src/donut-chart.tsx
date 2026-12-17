import { media } from "@dxnter/ui/media.stylex";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { chartColor, ink, slotAt } from "./color.ts";
import type { ChartColor } from "./color.ts";
import { numberIn, percentIn } from "./format.ts";
import type { Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { useMarks } from "./interaction.ts";
import { Key } from "./legend.tsx";

/** A slice of a donut: one part of the whole. */
export interface DonutDatum {
  label: string;
  /** The part's size. Must be zero or more. */
  value: number;
  /** A data slot; defaults to the slice's position, then `"other"`. */
  color?: ChartColor;
}

export interface DonutChartProps extends ChartBaseProps {
  /** The parts, largest first reads best. Six before they share the gray. */
  data: ReadonlyArray<DonutDatum>;
  /** How values are written. */
  format?: Formatter;
  /**
   * The word under the total in the middle.
   * @default "Total"
   */
  totalLabel?: string;
  /**
   * The donut's diameter.
   * @default 160
   */
  size?: number;
  /**
   * A BCP 47 tag for the shares, and the values where `format` is left
   * out. Defaults to the runtime's.
   */
  locale?: string;
}

const rowHeight = 28;
// The list needs about this much room beside the donut; less, and it goes
// beneath it.
const listRoom = 200;

const turn = Math.PI * 2;

/** An annular sector from angle `a` to `b`, clockwise from twelve o'clock. */
function arc(
  center: number,
  outer: number,
  inner: number,
  a: number,
  b: number,
): string {
  const point = (r: number, angle: number) =>
    `${center + r * Math.sin(angle)} ${center - r * Math.cos(angle)}`;
  // A whole circle has no distinct ends, so it is drawn as two halves.
  if (b - a >= turn - 1e-6) {
    return `${arc(center, outer, inner, 0, Math.PI)} ${arc(center, outer, inner, Math.PI, turn)}`;
  }
  const large = b - a > Math.PI ? 1 : 0;
  return [
    `M${point(outer, a)}`,
    `A${outer} ${outer} 0 ${large} 1 ${point(outer, b)}`,
    `L${point(inner, b)}`,
    `A${inner} ${inner} 0 ${large} 0 ${point(inner, a)}`,
    "Z",
  ].join(" ");
}

/**
 * Parts of one whole, as a ring with a list beside it that gives each
 * part's value and share. Pointing at a slice or a row lights both, and the
 * middle of the ring reads that part; with nothing inspected it reads the
 * total. Keep it to a few parts: a bar chart compares more.
 */
export function DonutChart({
  data,
  locale,
  format = numberIn(locale),
  totalLabel = "Total",
  size = 160,
  state = "ready",
  summary,
  ...frame
}: DonutChartProps) {
  const invalid = data.some(
    (item) => !Number.isFinite(item.value) || item.value < 0,
  );
  const slices = invalid ? [] : data;
  const total = slices.reduce((sum, item) => sum + item.value, 0);
  const keys = slices.map((item) => item.label);
  const marks = useMarks({ keys });
  const resolved = invalid
    ? "error"
    : state === "ready" && total === 0
      ? "empty"
      : state;
  const formatShare = percentIn(locale);
  const share = (value: number) => formatShare(total ? value / total : 0);
  // From this width the list sits beside the donut.
  const sideFrom = size + 16 + listRoom;
  const side = (width: number) => width >= sideFrom;
  const listHeight = Math.max(1, slices.length) * rowHeight;
  const active = slices.find((item) => item.label === marks.active);
  // Where each slice ends, clockwise from twelve o'clock.
  const ends: Array<number> = [];
  let angle = 0;
  for (const item of slices) {
    angle += total ? (item.value / total) * turn : 0;
    ends.push(angle);
  }
  const drawn = slices.map((item, i) => ({
    ...item,
    start: ends[i - 1] ?? 0,
    end: ends[i] ?? 0,
    fill: item.color ?? slotAt(i),
  }));
  const center = size / 2;
  return (
    <ChartFrame
      {...frame}
      state={resolved}
      {...(invalid
        ? {
            errorMessage: "Every part must be a finite number of zero or more.",
          }
        : {})}
      height={(width) =>
        side(width) ? Math.max(size, listHeight) : size + 12 + listHeight
      }
      breakpoints={[sideFrom]}
      summary={
        summary ??
        `Donut chart of ${slices.length} parts totaling ${format(total)}. ${slices.map((item) => `${item.label} ${share(item.value)}`).join(", ")}.`
      }
      table={{
        columns: [
          { label: "Part" },
          { label: "Value", numeric: true },
          { label: "Share", numeric: true },
        ],
        rows: slices.map((item) => ({
          key: item.label,
          cells: [item.label, format(item.value), share(item.value)],
        })),
      }}
    >
      {(width) => (
        <div
          {...marks.container}
          {...stylex.props(s.layout, side(width) ? s.side : s.stack)}
        >
          <div {...stylex.props(s.ring, s.size(size))}>
            <svg
              aria-hidden="true"
              width={size}
              height={size}
              viewBox={`0 0 ${size} ${size}`}
              {...stylex.props(s.svg)}
            >
              {drawn.map((item) =>
                item.end > item.start ? (
                  <path
                    key={item.label}
                    data-mark={item.label}
                    d={arc(center, center, center * 0.64, item.start, item.end)}
                    fill={chartColor(item.fill)}
                    stroke={ink.surface}
                    strokeWidth={slices.length > 1 ? 2 : 0}
                    onPointerEnter={(event) => {
                      if (event.pointerType === "mouse") {
                        marks.mark(item.label).onPointerEnter(event);
                      }
                    }}
                    {...stylex.props(
                      s.slice,
                      marks.active !== null &&
                        marks.active !== item.label &&
                        s.faded,
                    )}
                  />
                ) : null,
              )}
            </svg>
            <div {...stylex.props(s.middle)}>
              <span {...stylex.props(s.middleValue)}>
                {active ? share(active.value) : format(total)}
              </span>
              <span {...stylex.props(s.middleLabel)}>
                {active ? active.label : totalLabel}
              </span>
            </div>
          </div>
          <ul aria-label="Parts" {...stylex.props(s.list)}>
            {drawn.map((item) => {
              const { onPointerEnter, ...mark } = marks.mark(item.label);
              return (
                <li
                  key={item.label}
                  aria-label={`${item.label}: ${format(item.value)}, ${share(item.value)}`}
                  {...mark}
                  onPointerEnter={onPointerEnter}
                  {...stylex.props(
                    s.row,
                    marks.active === item.label && s.rowActive,
                    marks.ring === item.label && s.rowRing,
                  )}
                >
                  <Key fill={chartColor(item.fill)} />
                  <span {...stylex.props(s.name)}>{item.label}</span>
                  <span {...stylex.props(s.value)}>{format(item.value)}</span>
                  <span {...stylex.props(s.share)}>{share(item.value)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </ChartFrame>
  );
}

const s = stylex.create({
  layout: {
    display: "flex",
    gap: 16,
    height: "100%",
    touchAction: "pan-y",
    userSelect: "none",
    WebkitTapHighlightColor: "transparent",
  },
  side: { flexDirection: "row", alignItems: "center" },
  stack: { flexDirection: "column", alignItems: "stretch", gap: 12 },
  ring: { position: "relative", flexShrink: 0, alignSelf: "center" },
  size: (size: number) => ({ width: size, height: size }),
  svg: { display: "block", overflow: "visible" },
  slice: {
    transitionProperty: "opacity",
    transitionDuration: {
      default: "120ms",
      [media.reducedMotion]: "0s",
    },
  },
  faded: { opacity: 0.35 },
  middle: {
    position: "absolute",
    inset: 0,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    pointerEvents: "none",
    textAlign: "center",
  },
  middleValue: {
    fontSize: text.titleSize,
    lineHeight: text.titleLeading,
    fontWeight: 600,
    color: color.textPrimary,
    fontVariantNumeric: "tabular-nums",
  },
  middleLabel: {
    maxWidth: "56%",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
  },
  list: {
    flexGrow: 1,
    minWidth: 0,
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  row: {
    display: "grid",
    gridTemplateColumns: "auto minmax(0, 1fr) auto 3.25em",
    alignItems: "center",
    columnGap: 8,
    height: rowHeight,
    paddingInline: 6,
    borderRadius: radius.control,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
    cursor: "default",
    outline: "none",
  },
  rowActive: { backgroundColor: color.surfaceHover },
  rowRing: {
    outlineStyle: "solid",
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: -2,
  },
  name: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  value: { color: color.textPrimary, fontVariantNumeric: "tabular-nums" },
  share: {
    textAlign: "end",
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
});
