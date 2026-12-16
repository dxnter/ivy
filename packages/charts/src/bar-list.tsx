import { Delta } from "@dxnter/ui";
import { media } from "@dxnter/ui/media.stylex";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { chartColor } from "./color.ts";
import type { ChartColor } from "./color.ts";
import type { Formatter } from "./format.ts";
import type { Sentiment } from "./small-multiples.tsx";

/** A row of a BarList: one part and its size. */
export interface BarListItem {
  name: string;
  value: number;
  /** A line under the name, such as what the part is made of. */
  detail?: string;
  /** A small element before the name that says what the row is: an icon. */
  mark?: ReactNode;
  /** Where the name links to. */
  href?: string;
  /** Activate the row as a button when it has no link. */
  onPress?: () => void;
  /** The move from the period before, written before the value. */
  change?: {
    label: string;
    direction?: "up" | "down" | "flat";
    sentiment?: Sentiment;
  };
  /** The rest together, drawn in the reserved gray. */
  other?: boolean;
  /**
   * The most the part should reach, such as a category's monthly budget.
   * The row's bar then measures against it, the value is written as
   * "value of limit", and a row near or over it takes the warning or
   * danger tone. What goes past it is drawn beyond a tick at the limit.
   */
  limit?: number;
}

export interface BarListProps {
  /** What the list shows, as its accessible name: "Space by folder". */
  label: string;
  items: ReadonlyArray<BarListItem>;
  /** How values are written. */
  format: Formatter;
  /** The value a full bar stands for. Defaults to the largest row's. */
  max?: number;
  /** @default 1 */
  color?: ChartColor;
  /**
   * The share of its `limit` from which a row reads as near it and takes
   * the warning tone.
   * @default 0.8
   */
  nearLimit?: number;
  /**
   * Shown when there are no rows.
   * @default "Nothing to show yet."
   */
  emptyMessage?: ReactNode;
}

const finite = (value: number | undefined): value is number =>
  value !== undefined && Number.isFinite(value);

/**
 * Parts ranked by size, each a name and a value over a bar against the
 * largest: what fills a disk, what a bill is made of. Each row reads as
 * text first; the bar shows its size beside its neighbors. A row with a
 * limit measures against it instead, and shows what goes past it.
 */
export function BarList({
  label,
  items,
  format,
  max,
  color: slot = 1,
  nearLimit = 0.8,
  emptyMessage = "Nothing to show yet.",
}: BarListProps) {
  if (!items.length) {
    return <p {...stylex.props(s.empty)}>{emptyMessage}</p>;
  }
  const largest =
    max ??
    Math.max(
      0,
      ...items.map((item) => (Number.isFinite(item.value) ? item.value : 0)),
    );
  const marked = items.some((item) => item.mark != null);
  const toneOf = (item: BarListItem): "near" | "over" | null => {
    if (!finite(item.limit) || item.limit <= 0 || !finite(item.value)) {
      return null;
    }
    if (item.value > item.limit) {
      return "over";
    }
    return item.value >= item.limit * nearLimit ? "near" : null;
  };
  return (
    <ul aria-label={label} {...stylex.props(s.list)}>
      {items.map((item) => {
        const limited = finite(item.limit) && item.limit > 0;
        // A row with a limit measures against it, or against its own value
        // once past it, so the overage keeps a visible length.
        const whole = limited ? Math.max(item.limit ?? 0, item.value) : largest;
        const share =
          whole > 0 && Number.isFinite(item.value)
            ? Math.min(1, Math.max(0, item.value / whole))
            : 0;
        const tone = toneOf(item);
        const fill =
          tone === "over"
            ? color.dangerSolid
            : tone === "near"
              ? color.warningSolid
              : chartColor(item.other ? "other" : slot);
        const cut =
          tone === "over" && item.limit !== undefined
            ? item.limit / item.value
            : null;
        return (
          <li key={item.name} {...stylex.props(s.row)}>
            <div {...stylex.props(s.head)}>
              {marked && (
                <span aria-hidden="true" {...stylex.props(s.mark)}>
                  {item.mark}
                </span>
              )}
              <span {...stylex.props(s.names)}>
                <span {...stylex.props(s.name)} title={item.name}>
                  {item.href ? (
                    <a href={item.href} {...stylex.props(s.link)}>
                      {item.name}
                    </a>
                  ) : item.onPress ? (
                    <button
                      type="button"
                      onClick={item.onPress}
                      {...stylex.props(s.link, s.button)}
                    >
                      {item.name}
                    </button>
                  ) : (
                    item.name
                  )}
                </span>
                {item.detail && (
                  <span {...stylex.props(s.detail)} title={item.detail}>
                    {item.detail}
                  </span>
                )}
              </span>
              <span {...stylex.props(s.values)}>
                {item.change && (
                  <span {...stylex.props(s.change)}>
                    <Delta {...item.change} />
                  </span>
                )}
                <span
                  data-tone={tone ?? undefined}
                  {...stylex.props(
                    s.value,
                    tone === "near" && s.warningText,
                    tone === "over" && s.dangerText,
                  )}
                >
                  {format(item.value)}
                  {limited && (
                    <span {...stylex.props(s.limit)}>
                      {` of ${format(item.limit ?? 0)}`}
                    </span>
                  )}
                </span>
              </span>
            </div>
            <span aria-hidden="true" {...stylex.props(s.track)}>
              {cut === null ? (
                <span {...stylex.props(s.bar(`${share * 100}%`, fill))} />
              ) : (
                <>
                  <span
                    data-part="within"
                    {...stylex.props(s.bar(`${cut * 100}%`, fill))}
                  />
                  <span
                    data-part="over"
                    {...stylex.props(
                      s.over(`${cut * 100}%`, `${(1 - cut) * 100}%`, fill),
                    )}
                  />
                  <span
                    data-part="limit"
                    {...stylex.props(s.tick(`${cut * 100}%`))}
                  />
                </>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const s = stylex.create({
  list: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
    margin: 0,
    padding: 0,
    listStyle: "none",
    minWidth: 0,
  },
  row: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    gap: 4,
    minWidth: 0,
  },
  head: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    minWidth: 0,
  },
  mark: {
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    width: 20,
    height: 20,
    color: color.textMuted,
  },
  names: {
    display: "flex",
    flexDirection: "column",
    flexGrow: 1,
    minWidth: 0,
  },
  name: {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textPrimary,
  },
  detail: {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
  },
  button: {
    padding: 0,
    margin: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    fontFamily: "inherit",
    fontWeight: "inherit",
    fontSize: "inherit",
    lineHeight: "inherit",
    textAlign: "start",
    cursor: "pointer",
    "::after": { content: '""', position: "absolute", inset: 0, zIndex: 1 },
  },
  link: {
    color: "inherit",
    textDecorationLine: {
      default: "none",
      ":hover": { default: "none", [media.hover]: "underline" },
    },
    borderRadius: 2,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: 2,
  },
  values: {
    display: "flex",
    alignItems: "baseline",
    gap: 8,
    flexShrink: 0,
    whiteSpace: "nowrap",
    fontVariantNumeric: "tabular-nums",
  },
  value: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    fontWeight: 500,
    color: color.textPrimary,
  },
  warningText: { color: color.warningText },
  dangerText: { color: color.dangerText },
  limit: { fontWeight: 400, color: color.textMuted },
  change: { fontSize: text.captionSize, lineHeight: text.captionLeading },
  track: {
    position: "relative",
    display: "block",
    height: 4,
    overflow: "hidden",
    borderRadius: radius.pill,
    backgroundColor: color.surfaceSelected,
  },
  bar: (width: string, fill: string) => ({
    position: "absolute",
    insetBlock: 0,
    insetInlineStart: 0,
    width,
    borderRadius: radius.pill,
    backgroundColor: fill,
  }),
  // What went past the limit: the same tone as the bar, faded, so it
  // reads as the excess rather than more of the same.
  over: (left: string, width: string, fill: string) => ({
    position: "absolute",
    insetBlock: 0,
    insetInlineStart: left,
    width,
    borderRadius: radius.pill,
    backgroundColor: fill,
    opacity: 0.55,
  }),
  // The limit: a hairline across the track in the secondary ink, standing
  // clear of the runs by a sliver of the track on each side.
  tick: (left: string) => ({
    position: "absolute",
    insetBlock: 0,
    insetInlineStart: left,
    width: 2,
    marginInlineStart: -1,
    backgroundColor: color.textSecondary,
    boxShadow: `0 0 0 1px ${color.surfaceSelected}`,
  }),
  empty: {
    margin: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
});
