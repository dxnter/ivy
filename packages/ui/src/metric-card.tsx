"use client";

import * as stylex from "@stylexjs/stylex";
import { Children, createContext, useContext, useId } from "react";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import { iconArrowDown, iconArrowUp, iconMinus } from "./icon-set.ts";
import { Icon, renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { Skeleton } from "./skeleton.tsx";
import { motion, color, font, radius, text } from "./tokens.stylex.ts";

export interface MetricChange {
  /** The change as written, with its sign: "+12", "−4.1%". */
  label: string;
  direction?: "up" | "down" | "flat";
  /** Meaning is independent of direction. Defaults to neutral. */
  sentiment?: "positive" | "negative" | "neutral";
}

export interface MetricCardProps extends Omit<
  ComponentProps<"div">,
  "className" | "style" | "children"
> {
  label: ReactNode;
  /** The number, already formatted: "1,904", "61%". */
  value: ReactNode;
  /** A unit after the value in smaller type: "ms", "GB". */
  unit?: ReactNode;
  change?: MetricChange;
  /** A line of context under the value: "Median, last hour". */
  note?: ReactNode;
  /** Keep space for a Delta, a caption or an empty note during inspection. */
  reserveNote?: boolean;
  /** A 16px icon beside the label: an icon from the set, or an element. */
  icon?: IconSlot | undefined;
  /**
   * A control at the head's end, such as a small IconButton that opens the
   * reading's detail. Its target reaches into the card's padding.
   */
  action?: ReactNode;
  /**
   * The value's color when the reading itself is the news: `warning` or
   * `danger` past a threshold.
   * @default "neutral"
   */
  tone?: "neutral" | "warning" | "danger";
  /**
   * The reading cannot be confirmed as current: the value is muted whatever
   * its tone, and the note should say why. The chart and change are muted with the value.
   */
  stale?: boolean;
  /**
   * Draws the label as a heading of this level and the card as a section it
   * names, for a page whose outline lists its tiles.
   */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  /** A small chart under the value, such as a sparkline. */
  chart?: ReactNode;
  /** Shows skeletons the size of the value and note. */
  loading?: boolean;
  xstyle?: stylex.StyleXStyles;
}

export interface DeltaProps extends Omit<MetricChange, "label"> {
  /** A signed, formatted change. Null means no comparison. */
  label: string | null;
}

/** A change with an optional direction and an explicit interpretation. */
export function Delta({ label, direction, sentiment = "neutral" }: DeltaProps) {
  const icon =
    direction === "up"
      ? iconArrowUp
      : direction === "down"
        ? iconArrowDown
        : iconMinus;
  return (
    <span
      {...stylex.props(s.change, tones[label === null ? "neutral" : sentiment])}
    >
      {label !== null && direction !== undefined && (
        <Icon icon={icon} size="xs" />
      )}
      {label ?? "–"}
      {label === null ? (
        <span {...stylex.props(s.hidden)}>No comparison</span>
      ) : (
        sentiment !== "neutral" && (
          <span {...stylex.props(s.hidden)}>
            {sentiment === "positive" ? " improvement" : " deterioration"}
          </span>
        )
      )}
    </span>
  );
}

const Grouped = createContext(false);
export interface MetricGroupProps {
  /** What the readings describe together. */
  label: string;
  /** Context shared by every reading. */
  period?: ReactNode;
  /** Two to four related cards in reading order. */
  children: ReadonlyArray<ReactElement<MetricCardProps>>;
}

/** Related metrics with one frame and one comparison period. */
export function MetricGroup({ label, period, children }: MetricGroupProps) {
  const count = Children.count(children);
  return (
    <div role="group" aria-label={label} {...stylex.props(s.group)}>
      <div
        {...stylex.props(
          s.cells,
          count === 3 ? s.thirds : count === 4 && s.quarters,
        )}
      >
        <Grouped value>{children}</Grouped>
      </div>
      {period != null && <div {...stylex.props(s.period)}>{period}</div>}
    </div>
  );
}

/**
 * One number with its label, change and context: a tile on an overview.
 * Tiles in a row share a height, so lay them out in a grid.
 */
export function MetricCard({
  label,
  value,
  unit,
  change,
  note,
  reserveNote = false,
  icon,
  chart,
  action,
  tone = "neutral",
  stale = false,
  headingLevel,
  loading = false,
  xstyle,
  ...props
}: MetricCardProps) {
  const labelId = useId();
  const Root = headingLevel === undefined ? "div" : "section";
  const Label =
    headingLevel === undefined ? "span" : (`h${headingLevel}` as const);
  const grouped = useContext(Grouped);
  return (
    <Root
      {...(headingLevel === undefined ? {} : { "aria-labelledby": labelId })}
      {...props}
      aria-busy={loading || undefined}
      {...stylex.props(s.card, grouped && s.grouped, xstyle)}
    >
      <div {...stylex.props(s.head, action != null && s.headWithAction)}>
        <Label id={labelId} {...stylex.props(s.label)}>
          {label}
        </Label>
        {icon != null && (
          <span aria-hidden="true" {...stylex.props(s.icon)}>
            {renderIcon(icon, "md")}
          </span>
        )}
        {action}
      </div>
      {loading ? (
        <>
          <Skeleton width="55%" height={28} xstyle={s.valueSkeleton} />
          {(reserveNote || note != null) && (
            <Skeleton
              width="70%"
              height={reserveNote ? 12 : 10}
              xstyle={s.noteSkeleton}
            />
          )}
        </>
      ) : (
        <>
          <div {...stylex.props(s.valueRow)}>
            <span
              {...stylex.props(
                s.value,
                stale ? s.stale : valueTones[tone],
                s.arrives,
              )}
            >
              {value}
              {unit != null && <span {...stylex.props(s.unit)}>{unit}</span>}
            </span>
            {change !== undefined && (
              <Delta {...change} {...(stale ? { sentiment: "neutral" } : {})} />
            )}
          </div>
          {(reserveNote || note != null) && (
            <span
              {...stylex.props(s.note, reserveNote && s.reserved, s.arrives)}
            >
              {note}
            </span>
          )}
        </>
      )}
      {chart != null && (
        <div {...stylex.props(s.chart, stale && s.faded, loading && s.pending)}>
          {chart}
        </div>
      )}
    </Root>
  );
}

// A card narrower than this, two to a phone's row, sets its value a size
// down and gives its note two lines from the first frame.
const compact = "@container ivy-metric-card (max-width: 219px)";

// A value or note that arrives fades in rather than snapping over the
// skeleton that held its place.
const appear = stylex.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

const s = stylex.create({
  group: {
    minWidth: 0,
    containerType: "inline-size",
    containerName: "ivy-metrics",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    borderRadius: radius.card,
    overflow: "hidden",
  },
  cells: {
    display: "grid",
    gap: 1,
    backgroundColor: color.strokeSubtle,
    gridTemplateColumns: {
      default: "1fr",
      "@container ivy-metrics (min-width: 440px)": "repeat(2,minmax(0,1fr))",
    },
  },
  thirds: {
    gridTemplateColumns: {
      default: "1fr",
      "@container ivy-metrics (min-width: 440px)": "1fr",
      "@container ivy-metrics (min-width: 660px)": "repeat(3,minmax(0,1fr))",
    },
  },
  quarters: {
    gridTemplateColumns: {
      "@container ivy-metrics (min-width: 881px)": "repeat(4,minmax(0,1fr))",
      default: "1fr",
      "@container ivy-metrics (min-width: 440px)": "repeat(2,minmax(0,1fr))",
    },
  },
  grouped: { borderWidth: 0, borderRadius: 0 },
  period: {
    paddingBlock: 8,
    paddingInline: 12,
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.strokeSubtle,
    backgroundColor: color.surfaceRaised,
    color: color.textMuted,
    fontSize: text.smallSize,
  },
  pending: { visibility: "hidden" },
  faded: { opacity: 0.55 },
  card: {
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    gap: 4,
    minWidth: 0,
    containerType: "inline-size",
    containerName: "ivy-metric-card",
    padding: 12,
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    backgroundColor: color.surfaceRaised,
    color: color.textPrimary,
  },
  head: { display: "flex", alignItems: "center", gap: 8 },
  // The action's target reaches into the padding, its glyph stays clear.
  headWithAction: { marginBlock: -4, marginInlineEnd: -6 },
  label: {
    flexGrow: 1,
    minWidth: 0,
    margin: 0,
    fontWeight: "inherit",
    overflowWrap: "break-word",
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textSecondary,
  },
  icon: {
    display: "grid",
    placeItems: "center",
    width: 16,
    height: 16,
    color: color.textMuted,
  },
  valueRow: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "baseline",
    columnGap: 8,
  },
  value: {
    overflowWrap: "anywhere",
    minWidth: 0,
    fontSize: { default: text.displaySize, [compact]: text.headingSize },
    lineHeight: {
      default: text.displayLeading,
      [compact]: text.headingLeading,
    },
    fontWeight: 600,
    letterSpacing: font.trackingHeading,
    fontVariantNumeric: "tabular-nums",
  },
  unit: {
    marginInlineStart: 3,
    fontSize: text.bodySize,
    fontWeight: 500,
    letterSpacing: 0,
    color: color.textSecondary,
  },
  change: {
    display: "inline-flex",
    alignItems: "center",
    gap: 2,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    fontWeight: 500,
    fontVariantNumeric: "tabular-nums",
  },
  // A reading that cannot be confirmed is not drawn as current.
  stale: { color: color.textMuted },
  note: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
    overflow: "hidden",
    display: "-webkit-box",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: 2,
    minHeight: { default: null, [compact]: "2lh" },
  },
  reserved: {
    minHeight: {
      default: text.smallLeading,
      [compact]: `calc(${text.smallLeading} + ${text.captionLeading})`,
    },
  },
  arrives: {
    animationName: appear,
    animationDuration: { default: motion.enter, [media.reducedMotion]: "0s" },
    animationTimingFunction: "ease-out",
  },
  // Placeholders match the value's line and the note's: one line, or two in
  // a compact card.
  valueSkeleton: { marginBlock: { default: 4, [compact]: 2 } },
  noteSkeleton: {
    marginTop: 3,
    marginBottom: {
      default: 3,
      [compact]: `calc(3px + ${text.captionLeading})`,
    },
  },
  // Charts sit at the foot, so a row of cards lines them up whatever their
  // notes take.
  chart: { marginTop: "auto", paddingTop: 8 },
  hidden: {
    position: "absolute",
    width: 1,
    height: 1,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
  },
});

const valueTones = stylex.create({
  neutral: {},
  warning: { color: color.warningText },
  danger: { color: color.dangerText },
});

const tones = stylex.create({
  positive: { color: color.successText },
  negative: { color: color.dangerText },
  neutral: { color: color.textMuted },
});
