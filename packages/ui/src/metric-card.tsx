import * as stylex from "@stylexjs/stylex";
import { useId } from "react";
import type { ComponentProps, ReactNode } from "react";

import { iconArrowDown, iconArrowUp, iconMinus } from "./icon-set.ts";
import { Icon, renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { Skeleton } from "./skeleton.tsx";
import { color, font, radius, text } from "./tokens.stylex.ts";

export interface MetricChange {
  /** The change as written, with its sign: "+12", "−4.1%". */
  label: string;
  direction: "up" | "down" | "flat";
  /**
   * Whether the change is good news. Defaults to up is good and down is bad;
   * set it for metrics where less is better, such as response time.
   */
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
   * its tone, and the note should say why. Pass `stale` to the chart too.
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

const spoken = { up: "Up", down: "Down", flat: "No change" } as const;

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
  const sentiment =
    change?.sentiment ??
    (change?.direction === "up"
      ? "positive"
      : change?.direction === "down"
        ? "negative"
        : "neutral");
  return (
    <Root
      {...(headingLevel === undefined ? {} : { "aria-labelledby": labelId })}
      {...props}
      aria-busy={loading || undefined}
      {...stylex.props(s.card, xstyle)}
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
          <Skeleton width="70%" height={10} xstyle={s.noteSkeleton} />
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
              <span {...stylex.props(s.change, tones[sentiment])}>
                {change.direction === "up" ? (
                  <Icon icon={iconArrowUp} size="xs" />
                ) : change.direction === "down" ? (
                  <Icon icon={iconArrowDown} size="xs" />
                ) : (
                  <Icon icon={iconMinus} size="xs" />
                )}
                <span {...stylex.props(s.hidden)}>
                  {spoken[change.direction]}{" "}
                </span>
                {change.label}
              </span>
            )}
          </div>
          {note != null && (
            <span {...stylex.props(s.note, s.arrives)}>{note}</span>
          )}
        </>
      )}
      {chart != null && <div {...stylex.props(s.chart)}>{chart}</div>}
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
  card: {
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    gap: 2,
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
  arrives: {
    animationName: appear,
    animationDuration: { default: "180ms", [media.reducedMotion]: "0s" },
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
