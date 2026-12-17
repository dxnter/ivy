import { media } from "@dxnter/ui/media.stylex";
import { motion, color, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useId } from "react";
import type { ReactNode } from "react";

import type { Datum } from "./cartesian.tsx";
import { chartColor } from "./color.ts";
import type { ChartColor } from "./color.ts";
import { numberIn } from "./format.ts";
import type { Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { useInspection } from "./interaction.ts";
import { Readout } from "./readout.tsx";
import type { Sentiment } from "./small-multiples.tsx";

/** A part of each column: one kind of count, such as those that failed. */
export interface CountStripPart {
  /** The key of the part's count in each datum. */
  key: string;
  /** The part's name, in the readout and the table. */
  label: string;
  /**
   * What the part means, which colors it: `positive` in the success color,
   * `negative` in the danger color, `neutral` in the reserved gray. A
   * status reads as a status, not as one of the data slots.
   */
  sentiment?: Sentiment;
  /**
   * A data color instead, for parts that are kinds rather than outcomes.
   * @default 1
   */
  color?: ChartColor;
}

export interface CountStripProps extends ChartBaseProps {
  /** One datum per period, oldest first. */
  data: ReadonlyArray<Datum>;
  /** The key of each datum's period, such as its start in epoch milliseconds. */
  x: string;
  /** The parts each column stacks, from the baseline up. */
  parts: ReadonlyArray<CountStripPart>;
  /** Names the inspected period in the readout: "2:00 to 2:15 PM". */
  describe: (value: string | number, index: number) => string;
  /** How counts are written. Defaults to grouped thousands. */
  format?: Formatter;
  /**
   * A BCP 47 tag for the values it writes where `format` is left out.
   * Defaults to the runtime's.
   */
  locale?: string;
  /** What the strip's two ends are, under it: a time and "Now". */
  ends?: readonly [ReactNode, ReactNode];
  /** The readout while nothing is inspected: a total, say. */
  idle?: ReactNode;
  /**
   * The strip's height in pixels.
   * @default 64
   */
  height?: number;
  /**
   * The readout for a period with no counts.
   * @default "None"
   */
  none?: string;
  /** The raw x value of the selected period. */
  selectedX?: string | number | null;
  /** Called on activation with a period, or null to clear it. */
  onSelectionChange?: (x: string | number | null) => void;
}

const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const sentimentColor: Record<Sentiment, string> = {
  positive: color.successSolid,
  negative: color.dangerSolid,
  neutral: chartColor("other"),
};

/**
 * Counts over time as a compact strip of stacked columns, with no axis but
 * its two ends: jobs finished each quarter hour, orders each day. Each
 * column stacks its parts, colored by what they mean. A mouse, a finger
 * or the arrow keys read one column at a time in the readout.
 */
export function CountStrip({
  data,
  x,
  parts,
  describe,
  locale,
  format = numberIn(locale),
  ends,
  idle,
  height = 64,
  none = "None",
  selectedX,
  onSelectionChange,
  state = "ready",
  summary,
  ...frame
}: CountStripProps) {
  const instructions = useId();
  const counts = data.map((datum) =>
    parts.map((part) => {
      const value = datum[part.key];
      if (value === null) {
        return null;
      }
      return finite(value) && value > 0 ? value : 0;
    }),
  );
  const totals = counts.map((row) =>
    row.reduce<number>((sum, value) => sum + (value ?? 0), 0),
  );
  const partial = counts.map((row) => row.includes(null));
  const tallest = Math.max(0, ...totals);
  const fills = parts.map((part) =>
    part.sentiment
      ? sentimentColor[part.sentiment]
      : chartColor(part.color ?? 1),
  );
  const last = data.length - 1;
  const chosen =
    selectedX == null ? -1 : data.findIndex((d) => d[x] === selectedX);
  const {
    selected: inspected,
    keyboard,
    ring,
    handlers,
  } = useInspection<number>({
    onActivate:
      onSelectionChange &&
      ((i) => {
        const key = data[i]?.[x];
        if (key != null) {
          onSelectionChange(key === selectedX ? null : key);
        }
      }),
    pick: (event) => {
      const bounds = event.currentTarget.getBoundingClientRect();
      if (!data.length) {
        return null;
      }
      const at = (event.clientX - bounds.left) / (bounds.width || 1);
      return Math.min(last, Math.max(0, Math.floor(at * data.length)));
    },
    step: (current, key) =>
      key === "Home"
        ? 0
        : key === "End"
          ? last
          : key === "ArrowLeft"
            ? Math.max(0, (current ?? last + 1) - 1)
            : Math.min(last, (current ?? -1) + 1),
  });
  const selected = inspected ?? (chosen < 0 ? null : chosen);
  const nameOf = (index: number) => {
    const value = data[index]?.[x];
    return value == null ? "" : describe(value, index);
  };
  const resolved = state === "ready" && !data.length ? "empty" : state;
  const total = totals.reduce((sum, value) => sum + value, 0);
  const reading =
    selected === null ? (
      <Readout
        idle={
          partial.includes(true) ? <>Partial total · {format(total)}</> : idle
        }
      />
    ) : (
      <Readout
        value={nameOf(selected)}
        detail={
          partial[selected]
            ? "Partial total"
            : (totals[selected] ?? 0) > 0
              ? undefined
              : none
        }
        entries={parts.flatMap((part, i) => {
          const count = counts[selected]?.[i];
          if (count === null) {
            return [{ key: part.key, label: part.label, value: "No reading" }];
          }
          if (count === undefined) {
            return [];
          }
          return count > 0
            ? [
                {
                  key: part.key,
                  label: part.label,
                  value: format(count),
                  // A status part is named by its label; its color is not
                  // one of the data colors a key can draw.
                  ...(part.sentiment ? {} : { color: part.color ?? 1 }),
                },
              ]
            : [];
        })}
        announce={keyboard}
      />
    );

  return (
    <ChartFrame
      {...frame}
      state={resolved}
      height={height}
      summary={
        summary ??
        (partial.includes(true)
          ? `Partial total: ${format(total)} across ${data.length} periods. Missing readings are excluded.`
          : `${format(total)} in all across ${data.length} periods; the most in one period is ${format(tallest)}.`)
      }
      readout={reading}
      table={{
        columns: [
          { label: "Period" },
          ...parts.map((part) => ({ label: part.label, numeric: true })),
        ],
        rows: data.map((_, index) => ({
          key: String(index),
          cells: [
            partial[index] ? nameOf(index) + " (partial)" : nameOf(index),
            ...parts.map((_, i) =>
              counts[index]?.[i] === null
                ? "No reading"
                : format(counts[index]?.[i] ?? 0),
            ),
          ],
        })),
      }}
    >
      {() => (
        <div {...stylex.props(s.wrap)}>
          <div
            role={onSelectionChange ? "group" : "img"}
            tabIndex={0}
            aria-label={
              typeof frame.title === "string" ? frame.title : "Counts over time"
            }
            aria-describedby={instructions}
            {...handlers}
            {...stylex.props(s.strip, ring && s.ring)}
          >
            {counts.map((row, index) => (
              <span
                // oxlint-disable-next-line react/no-array-index-key -- a period's position identifies it in this ordered strip.
                key={index}
                data-column={index}
                {...stylex.props(
                  s.column,
                  chosen === index && s.chosen,
                  partial[index] && s.missing,
                  selected !== null && selected !== index && s.dimmed,
                )}
              >
                {(totals[index] ?? 0) > 0 ? (
                  row.map((count, i) =>
                    count !== null && count > 0 ? (
                      <span
                        key={parts[i]?.key}
                        {...stylex.props(
                          s.part(
                            `${(count / (tallest || 1)) * 100}%`,
                            fills[i] ?? chartColor(1),
                          ),
                        )}
                      />
                    ) : null,
                  )
                ) : (
                  <span {...stylex.props(s.baseline)} />
                )}
              </span>
            ))}
          </div>
          <span id={instructions} {...stylex.props(s.hidden)}>
            Use the arrow keys to read each period.
            {onSelectionChange && " Press Enter or Space to toggle selection."}
          </span>
          {ends && (
            <div aria-hidden="true" {...stylex.props(s.ends)}>
              <span>{ends[0]}</span>
              <span>{ends[1]}</span>
            </div>
          )}
        </div>
      )}
    </ChartFrame>
  );
}

const s = stylex.create({
  wrap: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    height: "100%",
  },
  strip: {
    display: "flex",
    alignItems: "flex-end",
    gap: 2,
    flexGrow: 1,
    minHeight: 0,
    cursor: "crosshair",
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
  chosen: {
    outlineWidth: 1,
    outlineStyle: "solid",
    outlineColor: color.textPrimary,
    outlineOffset: 1,
  },
  column: {
    flex: "1 1 0",
    minWidth: 0,
    height: "100%",
    display: "flex",
    flexDirection: "column-reverse",
    gap: 1,
    borderRadius: 2,
    overflow: "hidden",
    transitionProperty: "opacity",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
  },
  missing: {
    backgroundImage: `repeating-linear-gradient(135deg,transparent 0 3px,${color.strokeStrong} 3px 4px)`,
  },
  dimmed: { opacity: 0.35 },
  part: (height: string, fill: string) => ({
    flexShrink: 0,
    height,
    backgroundColor: fill,
  }),
  baseline: {
    flexShrink: 0,
    height: 2,
    borderRadius: 1,
    backgroundColor: color.strokeSubtle,
  },
  ends: {
    display: "flex",
    justifyContent: "space-between",
    gap: 8,
    fontSize: text.microSize,
    lineHeight: text.microLeading,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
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
