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
  /** The move from the period before, written before the value. */
  change?: { label: string; sentiment?: Sentiment };
  /** The rest together, drawn in the reserved gray. */
  other?: boolean;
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
   * Shown when there are no rows.
   * @default "Nothing to show yet."
   */
  emptyMessage?: ReactNode;
}

/**
 * Parts ranked by size, each a name and a value over a bar against the
 * largest: what fills a disk, what a bill is made of. Each row reads as
 * text first; the bar shows its size beside its neighbors.
 */
export function BarList({
  label,
  items,
  format,
  max,
  color: slot = 1,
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
  return (
    <ul aria-label={label} {...stylex.props(s.list)}>
      {items.map((item) => {
        const share =
          largest > 0 && Number.isFinite(item.value)
            ? Math.min(1, Math.max(0, item.value / largest))
            : 0;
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
                  <span
                    {...stylex.props(
                      s.change,
                      tones[item.change.sentiment ?? "neutral"],
                    )}
                  >
                    {item.change.label}
                  </span>
                )}
                <span {...stylex.props(s.value)}>{format(item.value)}</span>
              </span>
            </div>
            <span aria-hidden="true" {...stylex.props(s.track)}>
              <span
                {...stylex.props(
                  s.bar(
                    `${share * 100}%`,
                    chartColor(item.other ? "other" : slot),
                  ),
                )}
              />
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
  row: { display: "flex", flexDirection: "column", gap: 4, minWidth: 0 },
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
  empty: {
    margin: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
});

const tones = stylex.create({
  positive: { color: color.successText },
  negative: { color: color.dangerText },
  neutral: { color: color.textMuted },
});
