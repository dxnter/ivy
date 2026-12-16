import { color, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { chartColor } from "./color.ts";
import type { ChartColor } from "./color.ts";
import { Key } from "./legend.tsx";
import type { KeyMark } from "./legend.tsx";

/** One series' value in a readout that reads several at once. */
export interface ReadoutEntry {
  /** A stable key; defaults to the label when it is a string. */
  key?: string;
  /** The series' name, after its value. */
  label: ReactNode;
  /** The value, already formatted. */
  value: ReactNode;
  /** The series' color, drawn as a key before the value. */
  color?: ChartColor;
  /**
   * The key's shape, mirroring the series' mark.
   * @default "fill"
   */
  mark?: KeyMark;
}

export interface ReadoutProps {
  /**
   * The reading for the inspected mark, strong. Leave it out while nothing
   * is inspected, and `idle` shows instead.
   */
  value?: ReactNode;
  /** What the value is, after it: the mark's name and context. */
  detail?: ReactNode;
  /** Several series read at once, each with its key. Follows `detail`. */
  entries?: ReadonlyArray<ReadoutEntry>;
  /** Shown while nothing is inspected: what a mark means, or a total. */
  idle?: ReactNode;
  /**
   * Whether screen readers hear changes. Turn it on when the keyboard
   * moved the reading, and off for a pointer's, which would chatter.
   */
  announce?: boolean;
}

/**
 * The line beneath a chart that reports the one mark under the pointer or
 * holding focus: its value strong, then what it is. Charts in Ivy read out
 * here rather than in a floating tooltip, so nothing covers the marks, a
 * finger can read a chart, and the page never moves: the line holds its
 * height whether it reads a mark or not.
 */
export function Readout({
  value,
  detail,
  entries,
  idle,
  announce = false,
}: ReadoutProps) {
  const reading = value != null || (entries?.length ?? 0) > 0;
  return (
    <div
      aria-live={announce ? "polite" : "off"}
      aria-atomic="true"
      {...stylex.props(s.readout)}
    >
      {reading ? (
        <>
          {value != null && <span {...stylex.props(s.value)}>{value}</span>}
          {detail != null && <span {...stylex.props(s.detail)}>{detail}</span>}
          {entries?.map((entry, index) => (
            <span
              key={
                entry.key ??
                (typeof entry.label === "string" ? entry.label : index)
              }
              {...stylex.props(s.entry)}
            >
              {entry.color !== undefined && (
                <Key fill={chartColor(entry.color)} mark={entry.mark} />
              )}
              <span {...stylex.props(s.value)}>{entry.value}</span>
              <span {...stylex.props(s.detail)}>{entry.label}</span>
            </span>
          ))}
        </>
      ) : (
        idle != null && <span {...stylex.props(s.detail)}>{idle}</span>
      )}
    </div>
  );
}

// Let the browser wrap a representative reading at the actual plot width.
// It holds the row open when moving focus to a control below the chart.
export function ReadoutSpace({
  sample,
  children,
}: {
  sample: ReactNode;
  children: ReactNode;
}) {
  if (sample == null) {
    return children;
  }
  return (
    <div {...stylex.props(s.space)}>
      <div {...stylex.props(s.layer)}>{children}</div>
      <div inert aria-hidden="true" {...stylex.props(s.layer, s.sample)}>
        {sample}
      </div>
    </div>
  );
}

const s = stylex.create({
  space: { display: "grid", gridTemplateColumns: "minmax(0,1fr)" },
  layer: { gridArea: "1 / 1" },
  sample: { visibility: "hidden", pointerEvents: "none" },
  readout: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "baseline",
    columnGap: 8,
    rowGap: 2,
    minHeight: text.bodyLeading,
    fontSize: text.smallSize,
    lineHeight: text.bodyLeading,
    color: color.textSecondary,
    fontVariantNumeric: "tabular-nums",
  },
  value: { color: color.textPrimary, fontWeight: 600 },
  detail: { color: color.textMuted },
  entry: {
    display: "inline-flex",
    alignItems: "baseline",
    gap: 6,
    marginInlineStart: 4,
  },
});
