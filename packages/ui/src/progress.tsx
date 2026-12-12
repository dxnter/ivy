"use client";

import { Progress as BaseProgress } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { motion, color, radius, text } from "./tokens.stylex.ts";
import type { Tone } from "./tone.ts";

export type ProgressSize = "sm" | "md" | "lg";

export interface ProgressProps {
  /** Between `min` and `max`; null while the amount of work is unknown. */
  value: number | null;
  /** @default 0 */
  min?: number;
  /** @default 100 */
  max?: number;
  /**
   * What is progressing, shown above a bar and beside a ring. Always set it:
   * with `hideLabel` it still names the progress for assistive technology.
   */
  label: ReactNode;
  hideLabel?: boolean;
  /** Shows the value as a percentage, or as `format` sets. */
  showValue?: boolean;
  /** How the value is written: a percentage by default. */
  format?: Intl.NumberFormatOptions;
  /**
   * A ring where space is square; a bar otherwise.
   * @default "bar"
   */
  shape?: "bar" | "ring";
  /**
   * A bar 4, 6 or 8px tall; a ring 16, 24 or 40px across.
   * @default "md"
   */
  size?: ProgressSize;
  /** @default "accent" */
  tone?: Tone;
  /**
   * A mark inside a ring, in the tone: `"stop"` for a square that says the
   * task can be stopped, as on a download, or an icon from the set or an
   * element. Decorative; the label still names the progress. Rings only.
   */
  inner?: IconSlot | "stop" | undefined;
  xstyle?: stylex.StyleXStyles;
}

const ringSizes: Readonly<Record<ProgressSize, number>> = {
  sm: 16,
  md: 24,
  lg: 40,
};

// An icon inside the ring clears the stroke with room to spare.
const innerIconSizes: Readonly<Record<ProgressSize, number>> = {
  sm: 8,
  md: 12,
  lg: 18,
};

/**
 * How far along a task is, as a bar for a row or a page, or a ring where
 * space is square. A ring fits beside a file name or on a card's corner. A
 * null `value` is work whose length is unknown: the bar slides and the ring
 * spins. The `label` names it for assistive technology even when hidden.
 */
export function Progress({
  value,
  min = 0,
  max = 100,
  label,
  hideLabel = false,
  showValue = false,
  format,
  shape = "bar",
  size = "md",
  tone = "accent",
  inner,
  xstyle,
}: ProgressProps) {
  const ring = shape === "ring";
  const fraction =
    value === null
      ? null
      : Math.min(1, Math.max(0, (value - min) / (max - min)));
  const labelNode = (
    <BaseProgress.Label {...stylex.props(s.label, hideLabel && s.hidden)}>
      {label}
    </BaseProgress.Label>
  );
  const valueNode = showValue && value !== null && (
    <BaseProgress.Value {...stylex.props(s.value)} />
  );
  return (
    <BaseProgress.Root
      value={value}
      min={min}
      max={max}
      {...(format === undefined ? {} : { format })}
      {...stylex.props(ring ? s.ringRoot : s.barRoot, xstyle)}
    >
      {ring ? (
        <>
          <Ring fraction={fraction} size={size} tone={tone} inner={inner} />
          {(!hideLabel || valueNode) && (
            <span {...stylex.props(s.ringText)}>
              {labelNode}
              {valueNode}
            </span>
          )}
          {hideLabel && !valueNode && labelNode}
        </>
      ) : (
        <>
          {(!hideLabel || valueNode) && (
            <span {...stylex.props(s.head)}>
              {labelNode}
              {valueNode}
            </span>
          )}
          {hideLabel && !valueNode && labelNode}
          <BaseProgress.Track {...stylex.props(s.track, heights[size])}>
            <BaseProgress.Indicator
              {...stylex.props(
                s.indicator,
                fills[tone],
                fraction === null && s.indeterminate,
              )}
            />
          </BaseProgress.Track>
        </>
      )}
    </BaseProgress.Root>
  );
}

// The ring is drawn rather than built from Track and Indicator: a faint full
// circle with an arc over it that runs clockwise from twelve o'clock.
function Ring({
  fraction,
  size,
  tone,
  inner,
}: {
  fraction: number | null;
  size: ProgressSize;
  tone: Tone;
  inner: ProgressProps["inner"];
}) {
  const px = ringSizes[size];
  const stroke = px <= 16 ? 2.5 : px <= 24 ? 3 : 4;
  const r = (px - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const shown = fraction ?? 0.25;
  const ring = (
    <svg
      width={px}
      height={px}
      viewBox={`0 0 ${px} ${px}`}
      aria-hidden="true"
      {...stylex.props(s.ring, fraction === null && s.spin)}
    >
      <circle
        cx={px / 2}
        cy={px / 2}
        r={r}
        fill="none"
        strokeWidth={stroke}
        {...stylex.props(s.ringTrack)}
      />
      <circle
        cx={px / 2}
        cy={px / 2}
        r={r}
        fill="none"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={`${circumference * shown} ${circumference}`}
        transform={`rotate(-90 ${px / 2} ${px / 2})`}
        {...stylex.props(s.ringArc, strokes[tone])}
      />
    </svg>
  );
  if (inner == null) {
    return ring;
  }
  // The mark stays still while an unknown amount spins the ring around it.
  return (
    <span {...stylex.props(s.ringBox)}>
      {ring}
      <span aria-hidden="true" {...stylex.props(s.inner, inks[tone])}>
        {inner === "stop" ? (
          <span {...stylex.props(s.stop, stops[size], fills[tone])} />
        ) : (
          renderIcon(inner, innerIconSizes[size])
        )}
      </span>
    </span>
  );
}

const slide = stylex.keyframes({
  from: { transform: "translateX(-100%)" },
  to: { transform: "translateX(250%)" },
});

const turn = stylex.keyframes({
  from: { rotate: "0deg" },
  to: { rotate: "360deg" },
});

const s = stylex.create({
  barRoot: { display: "flex", flexDirection: "column", gap: 6, minWidth: 0 },
  ringRoot: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    minWidth: 0,
  },
  head: {
    display: "flex",
    alignItems: "baseline",
    gap: 12,
    minWidth: 0,
  },
  ringText: {
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
  },
  label: {
    flexGrow: 1,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
  },
  value: {
    flexShrink: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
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
  track: {
    position: "relative",
    overflow: "hidden",
    borderRadius: radius.pill,
    backgroundColor: color.surfaceSelected,
  },
  indicator: {
    height: "100%",
    borderRadius: radius.pill,
    transitionProperty: "width",
    transitionDuration: {
      default: motion.panel,
      [media.reducedMotion]: "0s",
    },
    transitionTimingFunction: "ease-out",
  },
  // Unknown length: a short segment crossing the track, or, with reduced
  // motion, a still segment that says work is under way without moving.
  indeterminate: {
    width: "40%",
    animationName: {
      default: slide,
      [media.reducedMotion]: "none",
    },
    animationDuration: "1.4s",
    animationTimingFunction: "ease-in-out",
    animationIterationCount: "infinite",
  },
  ring: { flexShrink: 0, overflow: "visible" },
  ringBox: { position: "relative", display: "inline-grid", flexShrink: 0 },
  inner: {
    position: "absolute",
    inset: 0,
    display: "grid",
    placeItems: "center",
  },
  stop: { display: "block" },
  spin: {
    animationName: { default: turn, [media.reducedMotion]: "none" },
    animationDuration: "900ms",
    animationTimingFunction: "linear",
    animationIterationCount: "infinite",
  },
  ringTrack: { stroke: color.surfaceSelected },
  ringArc: {
    transitionProperty: "stroke-dasharray",
    transitionDuration: {
      default: motion.panel,
      [media.reducedMotion]: "0s",
    },
  },
});

const heights = stylex.create({
  sm: { height: 4 },
  md: { height: 6 },
  lg: { height: 8 },
});

const fills = stylex.create({
  neutral: { backgroundColor: color.textSecondary },
  accent: { backgroundColor: color.accentSolid },
  success: { backgroundColor: color.successSolid },
  warning: { backgroundColor: color.warningSolid },
  danger: { backgroundColor: color.dangerSolid },
  info: { backgroundColor: color.infoSolid },
});

// A stop square scaled to the ring, with corners just softened.
const stops = stylex.create({
  sm: { width: 6, height: 6, borderRadius: 1 },
  md: { width: 8, height: 8, borderRadius: 1.5 },
  lg: { width: 12, height: 12, borderRadius: 2 },
});

const inks = stylex.create({
  neutral: { color: color.textSecondary },
  accent: { color: color.accentSolid },
  success: { color: color.successSolid },
  warning: { color: color.warningSolid },
  danger: { color: color.dangerSolid },
  info: { color: color.infoSolid },
});

const strokes = stylex.create({
  neutral: { stroke: color.textSecondary },
  accent: { stroke: color.accentSolid },
  success: { stroke: color.successSolid },
  warning: { stroke: color.warningSolid },
  danger: { stroke: color.dangerSolid },
  info: { stroke: color.infoSolid },
});
