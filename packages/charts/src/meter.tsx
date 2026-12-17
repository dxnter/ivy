import { media } from "@dxnter/ui/media.stylex";
import { motion, color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useId } from "react";
import type { ReactNode } from "react";

import { chartColor, slotAt } from "./color.ts";
import type { ChartColor } from "./color.ts";
import { percentIn } from "./format.ts";
import type { Formatter } from "./format.ts";
import { useMarks } from "./interaction.ts";
import { Legend } from "./legend.tsx";

/** How far a meter's reading has gone toward its levels. */
export type MeterStatus = "normal" | "warning" | "critical";

/** A level marked across the track, named for screen readers. */
export interface MeterMark {
  value: number;
  /** What the level is: "Usual length", "Warning at 85%". */
  label: string;
}

/** A part of a meter's reading, such as what one feature used of a plan. */
export interface MeterPart {
  /** What the part is, in the key: "Chat". */
  label: string;
  value: number;
  /** Defaults to the part's position: slots one to six, then other. */
  color?: ChartColor;
}

/**
 * A qualitative range behind the track, such as poor, fair or good. It
 * starts where the band before it ends, or at zero.
 */
export interface MeterBand {
  /** Where the range ends, in the reading's units. */
  to: number;
  /** What a reading in the range means: "Fair". */
  label: string;
}

export interface MeterProps {
  /** What is measured, above the track: "System disk". */
  label: ReactNode;
  /**
   * The reading, from zero to `max`; null when it is unavailable. Leave it
   * out when `parts` is given: their total is the reading.
   */
  value?: number | null;
  /**
   * The reading split into parts by category, drawn as consecutive runs in
   * the data slots and named with their values in a key under the track.
   * Their total is the reading. The levels tone the written reading, not
   * the parts.
   */
  parts?: ReadonlyArray<MeterPart>;
  /**
   * Qualitative ranges drawn as steps behind the track, in order. The
   * range the reading falls in is named after it.
   */
  bands?: ReadonlyArray<MeterBand>;
  /**
   * The whole the reading is measured against.
   * @default 1
   */
  max?: number;
  /** How the reading is written. Defaults to its share of `max` as a percentage. */
  format?: Formatter;
  /**
   * A BCP 47 tag for the percentage it writes where `format` is left out.
   * Defaults to the runtime's.
   */
  locale?: string;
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
   * and a reading past it turns the fill to the warning color. With
   * `parts`, only the written reading turns; the parts keep their slots.
   */
  warning?: number;
  /**
   * Past this level the fill turns to the danger color; with `parts`, the
   * written reading does.
   */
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
 * past its levels. A fainter run shows where the reading is heading. The
 * fill can be split into parts by category, and ranges such as poor, fair
 * and good can be shaded behind it.
 */
export function Meter({
  label,
  value: given,
  parts,
  bands,
  max = 1,
  format,
  locale,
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
  // Parts with nothing in them draw no run and take no slot in the key.
  const drawn = (parts ?? []).flatMap((part, index) =>
    finite(part.value) && part.value > 0
      ? [{ ...part, fill: part.color ?? slotAt(index) }]
      : [],
  );
  const value =
    given === null
      ? null
      : parts
        ? drawn.reduce((sum, part) => sum + part.value, 0)
        : (given ?? null);
  const marks = useMarks({ keys: drawn.map((part) => part.label) });
  const inspected = drawn.some((part) => part.label === marks.active)
    ? marks.active
    : null;
  const whole = max > 0 ? max : 1;
  const share = (at: number) => Math.min(1, Math.max(0, at / whole));
  const percent = (at: number) => `${share(at) * 100}%`;
  const formatShare = percentIn(locale);
  const write = format ?? ((at: number) => formatShare(at / whole));
  const known = finite(value);
  const level = status ?? meterStatus(value, { warning, critical });
  const fill =
    level === "critical"
      ? color.dangerSolid
      : level === "warning"
        ? color.warningSolid
        : chartColor(slot);
  const written = known ? (reading ?? write(value)) : unavailable;
  const ranges = (bands ?? [])
    .filter((band) => finite(band.to))
    .toSorted((a, b) => a.to - b.to);
  const range = known ? ranges.find((band) => value <= band.to) : undefined;
  // A level means something only beside a reading: an empty track with a
  // mark on it would read as a reading of zero.
  const levels = !known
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
    ...(range ? [range.label] : []),
    ...drawn.map((part) => `${part.label} ${write(part.value)}`),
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
          {range && (
            <span data-part="range" {...stylex.props(s.range)}>
              {` · ${range.label}`}
            </span>
          )}
        </span>
      </div>
      <div
        aria-hidden="true"
        {...(parts ? marks.container : {})}
        {...stylex.props(
          s.track,
          ranges.length ? banded[size] : heights[size],
          parts && s.inspectable,
        )}
      >
        {/* Shaded ranges on an empty track would read as a reading, so an
            unavailable one keeps only the taller track. */}
        {(known ? ranges : []).map((band, index) => {
          const from = ranges[index - 1]?.to ?? 0;
          return (
            <span
              key={band.label}
              data-part="band"
              {...stylex.props(
                s.band,
                s.at(percent(from)),
                s.span(`${(share(band.to) - share(from)) * 100}%`),
                s.shade(shadeOf(index, ranges.length)),
              )}
            />
          );
        })}
        {ahead && (
          <span
            data-part="projected"
            {...stylex.props(
              s.run,
              ranges.length > 0 && insets[size],
              s.projected,
              s.span(percent(ahead.value)),
              // The run ahead belongs to no one part, so a split reading's
              // is drawn in the neutral ink.
              s.fill(parts ? color.textMuted : fill),
            )}
          />
        )}
        {known && value > 0 && !parts && (
          <span
            data-part="fill"
            {...stylex.props(
              s.run,
              ranges.length > 0 && insets[size],
              s.span(percent(value)),
              s.fill(fill),
            )}
          />
        )}
        {known && drawn.length > 0 && (
          <span
            data-part="fill"
            {...stylex.props(
              s.run,
              s.parts,
              ranges.length > 0 && insets[size],
              s.span(percent(value)),
            )}
          >
            {drawn.map((part) => (
              <span
                key={part.label}
                data-part="part"
                data-mark={part.label}
                onPointerEnter={marks.mark(part.label).onPointerEnter}
                {...stylex.props(
                  s.segment,
                  s.grow(part.value),
                  s.fill(chartColor(part.fill)),
                  inspected !== null && inspected !== part.label && s.faded,
                )}
              />
            ))}
          </span>
        )}
        {levels.map((mark) => (
          <span
            key={mark.label}
            data-part="mark"
            {...stylex.props(s.mark, s.at(percent(mark.value)))}
          />
        ))}
      </div>
      {/* The key repeats what aria-valuetext says, like the reading. */}
      {known && drawn.length > 0 && (
        <div aria-hidden="true">
          <Legend
            label="Parts"
            items={drawn.map((part) => ({
              key: part.label,
              color: part.fill,
              label: (
                <span
                  data-inspected={inspected === part.label || undefined}
                  {...stylex.props(
                    s.keyLabel,
                    inspected !== null &&
                      (inspected === part.label ? s.keyActive : s.keyQuiet),
                  )}
                >
                  {part.label}
                  <span {...stylex.props(s.keyValue)}>{write(part.value)}</span>
                </span>
              ),
            }))}
          />
        </div>
      )}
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
  range: { color: color.textMuted },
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
  // A split reading: its parts side by side in one run, a sliver of the
  // track between each, so neighbors in close slots stay apart.
  parts: { display: "flex", gap: 2, overflow: "hidden" },
  segment: {
    minWidth: 0,
    flexBasis: 0,
    transitionProperty: "opacity",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
  },
  grow: (grow: number) => ({ flexGrow: grow }),
  faded: { opacity: 0.35 },
  // A finger reads the part it lands on and drags across the rest; a
  // vertical drag still scrolls the page.
  inspectable: {
    touchAction: "pan-y",
    userSelect: "none",
    WebkitTapHighlightColor: "transparent",
  },
  // A range behind the track: the primary ink, faint, strongest for the
  // first range and fainter for each after it.
  band: {
    position: "absolute",
    insetBlock: 0,
    backgroundColor: color.textPrimary,
  },
  shade: (opacity: number) => ({ opacity }),
  keyLabel: {
    display: "inline-flex",
    gap: 4,
    transitionProperty: "color",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
  },
  keyValue: { color: color.textMuted, fontVariantNumeric: "tabular-nums" },
  keyActive: { color: color.textPrimary },
  keyQuiet: { color: color.textMuted },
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

// With ranges behind it the track grows so the ranges show above and below
// the fill, which keeps the height it has without them.
const banded = stylex.create({
  sm: { height: 8 },
  md: { height: 12 },
});

const insets = stylex.create({
  sm: { insetBlock: 2 },
  md: { insetBlock: 3 },
});

/** A range's opacity: 0.16 for the first, stepping down to 0.04 for the last. */
function shadeOf(index: number, count: number): number {
  return count < 2 ? 0.1 : 0.16 - (0.12 * index) / (count - 1);
}
