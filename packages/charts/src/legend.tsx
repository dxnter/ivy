import { Toggle } from "@dxnter/ui";
import { color, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { chartColor } from "./color.ts";
import type { ChartColor } from "./color.ts";

/**
 * A key's shape, mirroring the mark it names: a square for a filled mark
 * (bar, area, slice), a short stroke for a line, a dashed stroke for a
 * comparison line, a dot for a point, a hatched square for a stretch with
 * no readings, and a dashed square for a comparison bar.
 */
export type KeyMark = "fill" | "line" | "dashed" | "dot" | "gap" | "outline";

/** A swatch in a mark's color and shape. Hidden from assistive tech. */
export function Key({
  fill,
  mark = "fill",
}: {
  fill: string;
  mark?: KeyMark | undefined;
}) {
  if (mark === "dashed") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 2" {...stylex.props(s.dashed)}>
        <line
          x1="0"
          x2="16"
          y1="1"
          y2="1"
          stroke={fill}
          strokeWidth="2"
          strokeDasharray="4 3"
        />
      </svg>
    );
  }
  if (mark === "gap") {
    return <span aria-hidden="true" {...stylex.props(s.key, keys.gap)} />;
  }
  if (mark === "outline") {
    return (
      <span
        aria-hidden="true"
        {...stylex.props(s.key, keys.outline, s.outline(fill))}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      {...stylex.props(s.key, keys[mark], s.fill(fill))}
    />
  );
}

export interface LegendItem {
  /** A stable key; defaults to the label when it is a string. */
  key?: string;
  label: ReactNode;
  color: ChartColor;
  /** A count or other reading, including zero. */
  value?: ReactNode;
  /** Keep this item visible but unavailable for selection. */
  disabled?: boolean;
  /** The key's shape. Defaults to the legend's `mark`. */
  mark?: KeyMark;
}

export interface LegendProps {
  items: ReadonlyArray<LegendItem>;
  /**
   * The shape every key takes unless an item says otherwise.
   * @default "fill"
   */
  mark?: KeyMark;
  /**
   * The list's accessible name.
   * @default "Legend"
   */
  label?: string;
  /** The chosen item key. Selection never changes the plotted data by itself. */
  selectedKey?: string | null;
  /** Makes keyed entries toggles. Press the chosen entry again to clear it. */
  onSelectionChange?: (key: string | null) => void;
}

/**
 * The names of a chart's series or categories, each beside a key in its
 * color. A chart of one series needs none: its title names it.
 */
export function Legend({
  items,
  mark = "fill",
  label = "Legend",
  selectedKey,
  onSelectionChange,
}: LegendProps) {
  return (
    <ul aria-label={label} {...stylex.props(s.legend)}>
      {items.map((item, index) => {
        const key =
          item.key ?? (typeof item.label === "string" ? item.label : undefined);
        const content = (
          <>
            <Key fill={chartColor(item.color)} mark={item.mark ?? mark} />
            {item.label}
            {item.value != null && (
              <span {...stylex.props(s.value)}>{item.value}</span>
            )}
          </>
        );
        return (
          <li key={key ?? index} {...stylex.props(s.item)}>
            {onSelectionChange && key !== undefined ? (
              <Toggle
                size="sm"
                pressed={key === selectedKey}
                disabled={!!item.disabled}
                onPressedChange={(pressed) =>
                  onSelectionChange(pressed ? key : null)
                }
              >
                {content}
              </Toggle>
            ) : (
              content
            )}
          </li>
        );
      })}
    </ul>
  );
}

const s = stylex.create({
  legend: {
    display: "flex",
    flexWrap: "wrap",
    columnGap: 16,
    rowGap: 4,
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  value: { fontVariantNumeric: "tabular-nums", fontWeight: 550 },
  item: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    minWidth: 0,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textSecondary,
  },
  key: { flexShrink: 0, display: "inline-block", alignSelf: "center" },
  fill: (fill: string) => ({ backgroundColor: fill }),
  // The plot's comparison bar: a dashed edge over a faint wash of its ink.
  outline: (fill: string) => ({
    borderColor: fill,
    backgroundColor: `color-mix(in oklab, ${fill} 12%, transparent)`,
  }),
  dashed: {
    flexShrink: 0,
    alignSelf: "center",
    width: 16,
    height: 2,
    overflow: "visible",
  },
});

const keys = stylex.create({
  fill: { width: 10, height: 10, borderRadius: 2 },
  line: { width: 14, height: 2, borderRadius: 1 },
  dot: { width: 8, height: 8, borderRadius: "50%" },
  dashed: {},
  outline: {
    boxSizing: "border-box",
    width: 10,
    height: 10,
    borderRadius: 2,
    borderWidth: 1,
    borderStyle: "dashed",
  },
  // The plot's hatching, in the muted ink the plot draws it with.
  gap: {
    boxSizing: "border-box",
    width: 10,
    height: 10,
    borderRadius: 2,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundImage:
      "repeating-linear-gradient(135deg, var(--ivy-text-muted) 0 1px, transparent 1px 4px)",
  },
});
