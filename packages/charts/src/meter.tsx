import { media } from "@dxnter/ui/media.stylex";
import { motion, color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useId } from "react";
import type { ReactNode } from "react";

import { chartColor } from "./color.ts";
import type { ChartColor } from "./color.ts";
import { formatPercent } from "./format.ts";
import type { Formatter } from "./format.ts";

/** How far a meter's reading has gone toward its levels. */
export type MeterStatus = "normal" | "warning" | "critical";

/** A level marked across the track, named for screen readers. */
export interface MeterMark {
  value: number;
  /** What the level is: "Usual length", "Warning at 85%". */
  label: string;
}

export interface MeterProps {
  /** What is measured, above the track: "System disk". */
  label: ReactNode;
  /** The reading, from zero to `max`; null when it is unavailable. */
  value: number | null;
  /**
   * The whole the reading is measured against.
   * @default 1
   */
  max?: number;
  /** How the reading is written. Defaults to its share of `max` as a percentage. */
  format?: Formatter;
  /**
   * The reading as written at the track's end, where it needs more than
   * `format` says, such as "1.1 / 3.5 GiB". Defaults to `format(value)`.
   */
  reading?: ReactNode;
  /**
   * Written in place of the reading while the value is null.
   * @default "Unavailable"
   */
  unavailable?: ReactNode;
  /** A line under the track: what is left, what it means. */
  description?: ReactNode;
  /**
   * The level a reading should stay under. It is marked across the track,
   * and a reading past it turns the fill to the warning color.
   */
  warning?: number;
  /** Past this level the fill turns to the danger color. */
  critical?: number;
  /**
   * Overrides what the levels say, where the reading's status is known
   * elsewhere, such as from a service's own thresholds.
   */
  status?: MeterStatus;
  /** A level to compare the reading with, such as its usual size. */
  marker?: MeterMark;
  /**
   * Where the reading is heading, such as a month's spend at its rate so
   * far: drawn as a fainter run of the fill beyond the reading.
   */
  projected?: MeterMark;
  /**
   * The fill while the reading is under its levels.
   * @default 1
   */
  color?: ChartColor;
  /**
   * `sm` is a track 4px tall, `md` 6px.
   * @default "md"
   */
  size?: "sm" | "md";
  xstyle?: stylex.StyleXStyles;
}

const finite = (value: number | null | undefined): value is number =>
  value != null && Number.isFinite(value);

/** The status a reading has against its levels. */
export function meterStatus(
  value: number | null,
  {
    warning,
    critical,
  }: { warning?: number | undefined; critical?: number | undefined },
): MeterStatus {
  if (!finite(value)) {
    return "normal";
  }
  if (finite(critical) && value >= critical) {
    return "critical";
  }
  if (finite(warning) && value >= warning) {
    return "warning";
  }
  return "normal";
}

/**
 * A reading against the whole it is measured by: how full a disk is, how
 * much of a budget is spent, how long a task has run against its usual
 * length. The reading is written at the track's end, a level to stay under
 * is marked across it, and the fill turns to the warning or danger color
 * past its levels. A fainter run shows where the reading is heading.
 */
export function Meter({
  label,
  value,
  max = 1,
  format,
  reading,
  unavailable = "Unavailable",
  description,
  warning,
  critical,
  status,
  marker,
  projected,
  color: slot = 1,
  size = "md",
  xstyle,
}: MeterProps) {
  const labelId = useId();
  const descriptionId = useId();
  const whole = max > 0 ? max : 1;
  const share = (at: number) => Math.min(1, Math.max(0, at / whole));
  const percent = (at: number) => `${share(at) * 100}%`;
  const write = format ?? ((at: number) => formatPercent(at / whole));
  const known = finite(value);
  const level = status ?? meterStatus(value, { warning, critical });
  const fill =
    level === "critical"
      ? color.dangerSolid
      : level === "warning"
        ? color.warningSolid
        : chartColor(slot);
  const written = known ? (reading ?? write(value)) : unavailable;
  // A level means something only beside a reading: an empty track with a
  // mark on it would read as a reading of zero.
  const marks = !known
    ? []
    : [
        ...(finite(warning)
          ? [{ value: warning, label: `Warning at ${write(warning)}` }]
          : []),
        ...(marker ? [marker] : []),
      ];
  const ahead =
    known && projected && finite(projected.value) && projected.value > value
      ? projected
      : null;
  // What the track says beyond the reading, for screen readers: the levels
  // and the projection, which the eye takes from the marks.
  const spoken = [
    typeof written === "string" ? written : known ? write(value) : "",
    ...(ahead ? [`${ahead.label} ${write(ahead.value)}`] : []),
    ...(marker ? [`${marker.label} ${write(marker.value)}`] : []),
  ]
    .filter(Boolean)
    .join(", ");
  // An unavailable reading has no value to report, so it is a group named
  // by its label rather than a meter.
  return (
    <div
      role={known ? "meter" : "group"}
      aria-labelledby={labelId}
      aria-describedby={description != null ? descriptionId : undefined}
      {...(known
        ? {
            "aria-valuemin": 0,
            "aria-valuemax": whole,
            "aria-valuenow": Math.min(whole, Math.max(0, value)),
            "aria-valuetext": spoken,
          }
        : {})}
      data-status={level}
      {...stylex.props(s.meter, xstyle)}
    >
      <div {...stylex.props(s.head)}>
        <span id={labelId} {...stylex.props(s.label)}>
          {label}
        </span>
        <span
          aria-hidden={known || undefined}
          {...stylex.props(
            s.reading,
            !known && s.unknown,
            level === "warning" && s.warningText,
            level === "critical" && s.dangerText,
          )}
        >
          {written}
        </span>
      </div>
      <div aria-hidden="true" {...stylex.props(s.track, heights[size])}>
        {ahead && (
          <span
            data-part="projected"
            {...stylex.props(
              s.run,
              s.projected,
              s.span(percent(ahead.value)),
              s.fill(fill),
            )}
          />
        )}
        {known && value > 0 && (
          <span
            data-part="fill"
            {...stylex.props(s.run, s.span(percent(value)), s.fill(fill))}
          />
        )}
        {marks.map((mark) => (
          <span
            key={mark.label}
            data-part="mark"
            {...stylex.props(s.mark, s.at(percent(mark.value)))}
          />
        ))}
      </div>
      {description != null && (
        <span id={descriptionId} {...stylex.props(s.description)}>
          {description}
        </span>
      )}
    </div>
  );
}

const s = stylex.create({
  meter: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    minWidth: 0,
  },
  head: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 12,
    minWidth: 0,
  },
  label: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    fontWeight: 500,
    color: color.textPrimary,
  },
  reading: {
    flexShrink: 0,
    whiteSpace: "nowrap",
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
    fontVariantNumeric: "tabular-nums",
  },
  unknown: { color: color.textMuted },
  warningText: { color: color.warningText },
  dangerText: { color: color.dangerText },
  track: {
    position: "relative",
    overflow: "hidden",
    borderRadius: radius.pill,
    backgroundColor: color.surfaceSelected,
  },
  run: {
    position: "absolute",
    insetBlock: 0,
    insetInlineStart: 0,
    borderRadius: radius.pill,
    transitionProperty: "width",
    transitionDuration: { default: motion.panel, [media.reducedMotion]: "0s" },
  },
  span: (width: string) => ({ width }),
  fill: (fill: string) => ({ backgroundColor: fill }),
  // The run ahead of the reading: the fill's color, faint, so it reads as
  // the same thing not yet happened.
  projected: { opacity: 0.32 },
  // A level across the track: a hairline in the strong stroke, standing
  // clear of the fill by a sliver of the track's own color on each side.
  mark: {
    position: "absolute",
    insetBlock: 0,
    width: 2,
    marginInlineStart: -1,
    backgroundColor: color.textSecondary,
    boxShadow: `0 0 0 1px ${color.surfaceSelected}`,
  },
  at: (left: string) => ({ insetInlineStart: left }),
  description: {
    minWidth: 0,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
});

const heights = stylex.create({
  sm: { height: 4 },
  md: { height: 6 },
});
