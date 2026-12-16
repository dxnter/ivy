"use client";

import type * as stylex from "@stylexjs/stylex";

import type { ControlSize } from "./control.ts";
import {
  Segment,
  SegmentGroup,
  SegmentLiteral,
  useSegmentState,
} from "./segments.tsx";

// A length of time typed into segments of hours, minutes and seconds. The
// value is an ISO 8601 duration such as "PT1H30M", a string for the same
// reasons decision 0015 gives for dates: it serializes unchanged, and it is
// `Temporal.Duration`'s own `toString()`.

/** A segment of a DurationField: hours, minutes or seconds. */
export type DurationUnit = "h" | "m" | "s";

const order: ReadonlyArray<DurationUnit> = ["h", "m", "s"];

const seconds: Record<DurationUnit, number> = { h: 3600, m: 60, s: 1 };

const names: Record<DurationUnit, { unit: string; label: string }> = {
  h: { unit: "hour", label: "Hours" },
  m: { unit: "minute", label: "Minutes" },
  s: { unit: "second", label: "Seconds" },
};

// The first segment takes up to two digits; the rest hold what is left over
// from the one before, such as 0 to 59 minutes under hours.
const leadingMax = 99;

/**
 * Reads an ISO 8601 duration of days, hours, minutes and seconds, such as
 * `"PT1H30M"` or `"P1DT2H"`, as a whole number of seconds. A day counts as
 * 24 hours and a fraction of a second is dropped. Returns `null` for text
 * that is not such a duration, including one with years, months or weeks,
 * whose length in seconds depends on the calendar.
 */
export function parseDuration(text: string | null | undefined): number | null {
  const match =
    /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)(?:[.,]\d+)?S)?)?$/.exec(
      text ?? "",
    );
  if (!match || text === "P" || text?.endsWith("T")) {
    return null;
  }
  const [, days, hours, minutes, secs] = match;
  return (
    Number(days ?? 0) * 86_400 +
    Number(hours ?? 0) * 3600 +
    Number(minutes ?? 0) * 60 +
    Number(secs ?? 0)
  );
}

/**
 * Writes a number of seconds as an ISO 8601 duration in hours, minutes and
 * seconds, leaving out the parts that are zero: 5400 is `"PT1H30M"`, and zero
 * is `"PT0S"`. A negative or fractional count is rounded down to whole
 * seconds from zero.
 */
export function formatDuration(totalSeconds: number): string {
  const total = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (total === 0) {
    return "PT0S";
  }
  return `PT${hours > 0 ? `${hours}H` : ""}${minutes > 0 ? `${minutes}M` : ""}${secs > 0 ? `${secs}S` : ""}`;
}

export interface DurationFieldProps {
  /**
   * The duration as an ISO 8601 string, such as `"PT1H30M"`, or `null` while
   * every segment is empty.
   */
  value?: string | null;
  defaultValue?: string | null;
  /**
   * Called as the duration changes, with the largest units filled first:
   * 90 minutes is `"PT1H30M"`, and zero is `"PT0S"`.
   */
  onValueChange?: (value: string | null) => void;
  /**
   * The segments, from hours, minutes and seconds. The first one shown holds
   * up to 99 and takes whatever the others cannot.
   * @default ["h", "m"]
   */
  units?: ReadonlyArray<DurationUnit>;
  /** Sets the unit names, such as "hr" and "min". */
  locale?: string;
  /** Submits the duration with a form, as `PT1H30M`, under this name. */
  name?: string;
  disabled?: boolean;
  /** Shows the duration and keeps it focusable, but it cannot be changed. */
  readOnly?: boolean;
  /** Names the field when no `Field` label does. */
  "aria-label"?: string;
  /**
   * Matches Button's sizes, so controls in a row line up.
   * @default "md"
   */
  size?: ControlSize;
  xstyle?: stylex.StyleXStyles;
}

type Segments = Partial<Record<DurationUnit, number | null>>;

// Splits seconds across the shown units, largest first; what is less than
// the smallest unit is dropped.
function spread(total: number, units: ReadonlyArray<DurationUnit>): Segments {
  const result: Segments = {};
  let left = total;
  for (const unit of units) {
    const count = Math.floor(left / seconds[unit]);
    result[unit] = count;
    left -= count * seconds[unit];
  }
  return result;
}

function totalOf(
  segments: Segments,
  units: ReadonlyArray<DurationUnit>,
): number | null {
  if (units.every((unit) => (segments[unit] ?? null) === null)) {
    return null;
  }
  return units.reduce(
    (sum, unit) => sum + (segments[unit] ?? 0) * seconds[unit],
    0,
  );
}

const numberFormats = new Map<string, Intl.NumberFormat>();

function unitFormat(
  locale: string | undefined,
  unit: DurationUnit,
  display: "short" | "long",
): Intl.NumberFormat {
  const key = `${locale ?? ""}|${unit}|${display}`;
  let format = numberFormats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(locale, {
      style: "unit",
      unit: names[unit].unit,
      unitDisplay: display,
    });
    numberFormats.set(key, format);
  }
  return format;
}

// The unit's short name as the locale writes it after this count, such as
// "hr" or "min".
const unitText = (
  locale: string | undefined,
  unit: DurationUnit,
  count: number,
) =>
  unitFormat(locale, unit, "short")
    .formatToParts(count)
    .filter((part) => part.type === "unit")
    .map((part) => part.value)
    .join("");

/**
 * A length of time typed into segments of hours, minutes and seconds, each
 * followed by its unit. Typing fills a segment and moves on once no further
 * digit could fit; the arrow keys step a segment, carrying into the next
 * unit up, so 59 minutes and one more is an hour. Inside a `Field` it takes
 * the field's label, description, disabled state and error.
 */
export function DurationField({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  units: unitsProp = ["h", "m"],
  locale,
  name,
  disabled = false,
  readOnly = false,
  "aria-label": ariaLabel,
  size = "md",
  xstyle,
}: DurationFieldProps) {
  const picked = order.filter((unit) => unitsProp.includes(unit));
  const units = picked.length > 0 ? picked : order.slice(0, 2);
  const leading = units[0] ?? "h";
  const smallest = units.at(-1) ?? "m";
  const maxTotal = (leadingMax + 1) * seconds[leading] - seconds[smallest];
  const maxOf = (unit: DurationUnit, index: number) => {
    const above = units[index - 1];
    return above === undefined
      ? leadingMax
      : seconds[above] / seconds[unit] - 1;
  };

  const write = (segments: Segments) => {
    const total = totalOf(segments, units);
    return total === null ? null : formatDuration(total);
  };
  const [segments, setSegments] = useSegmentState(
    valueProp,
    defaultValue,
    (value) => {
      const total = parseDuration(value);
      return total === null ? {} : spread(total, units);
    },
    write,
    onValueChange,
  );
  const value = write(segments);

  // A step moves the whole duration, so it carries into the next unit up and
  // back, and stops at zero and at the most the segments can show.
  const step = (unit: DurationUnit, direction: 1 | -1) => {
    const total = totalOf(segments, units) ?? 0;
    const next = Math.min(
      maxTotal,
      Math.max(0, total + direction * seconds[unit]),
    );
    setSegments(spread(next, units));
  };

  return (
    <SegmentGroup
      size={size}
      disabled={disabled}
      readOnly={readOnly}
      invalid={false}
      aria-label={ariaLabel}
      name={name}
      hiddenValue={value ?? ""}
      xstyle={xstyle}
    >
      {(state) =>
        units.map((unit, index) => {
          const count = segments[unit] ?? null;
          const max = maxOf(unit, index);
          return [
            <Segment
              key={unit}
              disabled={state.disabled}
              readOnly={readOnly}
              invalid={state.invalid}
              label={names[unit].label}
              text={count === null ? "" : String(count)}
              placeholder="––"
              value={count}
              min={0}
              max={max}
              valueText={
                count === null
                  ? ""
                  : unitFormat(locale, unit, "long").format(count)
              }
              onType={(typed) => setSegments({ ...segments, [unit]: typed })}
              onStep={(direction) => step(unit, direction)}
              onClear={() => setSegments({ ...segments, [unit]: null })}
            />,
            <SegmentLiteral
              key={`${unit}-unit`}
              unit
              apart={index < units.length - 1}
            >
              {unitText(locale, unit, count ?? 0)}
            </SegmentLiteral>,
          ];
        })
      }
    </SegmentGroup>
  );
}
