"use client";

import type * as stylex from "@stylexjs/stylex";

import type { ControlSize } from "./control.ts";
import {
  Segment,
  SegmentGroup,
  SegmentLiteral,
  useSegmentState,
} from "./segments.tsx";

// A time of day typed into segments: hours, minutes, and AM or PM on a 12-hour
// clock. The value is a 24-hour "HH:MM" string, the value a native
// `<input type="time">` holds, with no date and no time zone, as decision 0015
// keeps dates. The order of the segments and the text between them come from
// `Intl.DateTimeFormat` in the field's locale.

export interface TimeFieldProps {
  /** The time as a 24-hour `"14:30"`, or `null` while any segment is empty. */
  value?: string | null;
  defaultValue?: string | null;
  /** Called as the time changes, with `null` when a segment is emptied. */
  onValueChange?: (value: string | null) => void;
  /**
   * A 12-hour clock with an AM/PM segment, or a 24-hour clock. Defaults to
   * the locale's.
   */
  hourCycle?: 12 | 24;
  /**
   * How many minutes Up Arrow and Down Arrow move the minutes. A minute off
   * the step moves to the nearest one in that direction.
   * @default 1
   */
  step?: number;
  /** The earliest time allowed, as `"09:00"`. Earlier times show as invalid. */
  min?: string;
  /** The latest time allowed, as `"17:30"`. Later times show as invalid. */
  max?: string;
  /** Sets the order of the segments, the hour cycle and the AM/PM words. */
  locale?: string;
  /** Submits the time with a form, as `14:30`, under this name. */
  name?: string;
  disabled?: boolean;
  /** Shows the time and keeps it focusable, but it cannot be changed. */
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

type Period = "am" | "pm";

interface TimeSegments {
  /** 0 to 23 on a 24-hour clock, 1 to 12 on a 12-hour clock. */
  hour: number | null;
  minute: number | null;
  period: Period | null;
}

type Piece =
  | { type: "hour" | "minute" | "period" }
  | { type: "literal"; text: string };

interface TimeFormat {
  pieces: ReadonlyArray<Piece>;
  am: string;
  pm: string;
}

const formats = new Map<string, TimeFormat>();

// A fixed instant formatted in UTC: only the order of the parts and the text
// between them is read, so the time zone never enters.
const sample = Date.UTC(2026, 0, 1, 16, 30);

function timeFormat(locale: string | undefined, cycle: 12 | 24): TimeFormat {
  const key = `${locale ?? ""}|${cycle}`;
  const known = formats.get(key);
  if (known) {
    return known;
  }
  const parts = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: cycle === 12 ? "h12" : "h23",
    timeZone: "UTC",
  }).formatToParts(sample);
  const pieces: Array<Piece> = [];
  for (const part of parts) {
    const type = part.type.toLowerCase();
    if (type === "hour" || type === "minute") {
      pieces.push({ type });
    } else if (type === "dayperiod") {
      pieces.push({ type: "period" });
    } else if (type === "literal") {
      pieces.push({ type: "literal", text: part.value });
    }
  }
  // Text before the first segment or after the last has nothing to separate.
  while (pieces[0]?.type === "literal") {
    pieces.shift();
  }
  while (pieces.at(-1)?.type === "literal") {
    pieces.pop();
  }
  if (cycle === 12 && !pieces.some((piece) => piece.type === "period")) {
    pieces.push({ type: "literal", text: " " }, { type: "period" });
  }
  const periodOf = (hour: number) =>
    new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      hourCycle: "h12",
      timeZone: "UTC",
    })
      .formatToParts(Date.UTC(2026, 0, 1, hour))
      .find((part) => part.type.toLowerCase() === "dayperiod")?.value;
  const format = {
    pieces,
    am: periodOf(4) ?? "AM",
    pm: periodOf(16) ?? "PM",
  };
  formats.set(key, format);
  return format;
}

function localeHourCycle(locale: string | undefined): 12 | 24 {
  const cycle = new Intl.DateTimeFormat(locale, {
    hour: "numeric",
  }).resolvedOptions().hourCycle;
  return cycle === "h11" || cycle === "h12" ? 12 : 24;
}

const pad = (value: number) => String(value).padStart(2, "0");

function readTime(value: string | null, cycle: 12 | 24): TimeSegments {
  const match = /^(\d{2}):(\d{2})$/.exec(value ?? "");
  const hour = Number(match?.[1] ?? Number.NaN);
  const minute = Number(match?.[2] ?? Number.NaN);
  if (!(hour >= 0 && hour < 24 && minute >= 0 && minute < 60)) {
    return { hour: null, minute: null, period: null };
  }
  return cycle === 24
    ? { hour, minute, period: null }
    : { hour: hour % 12 || 12, minute, period: hour < 12 ? "am" : "pm" };
}

function writeTime(time: TimeSegments, cycle: 12 | 24): string | null {
  if (time.hour === null || time.minute === null) {
    return null;
  }
  if (cycle === 24) {
    return `${pad(time.hour)}:${pad(time.minute)}`;
  }
  if (time.period === null) {
    return null;
  }
  const hour = (time.hour % 12) + (time.period === "pm" ? 12 : 0);
  return `${pad(hour)}:${pad(time.minute)}`;
}

const wrap = (value: number, count: number) =>
  ((value % count) + count) % count;

function stepHour(
  time: TimeSegments,
  cycle: 12 | 24,
  direction: 1 | -1,
): TimeSegments {
  if (time.hour === null) {
    return {
      ...time,
      hour: direction === 1 ? (cycle === 12 ? 1 : 0) : cycle === 12 ? 12 : 23,
    };
  }
  if (cycle === 24) {
    return { ...time, hour: wrap(time.hour + direction, 24) };
  }
  if (time.period === null) {
    return { ...time, hour: wrap(time.hour - 1 + direction, 12) + 1 };
  }
  // With AM or PM set, the hour steps through the day: 11 AM up is 12 PM.
  const day = wrap(
    (time.hour % 12) + (time.period === "pm" ? 12 : 0) + direction,
    24,
  );
  return { ...time, hour: day % 12 || 12, period: day < 12 ? "am" : "pm" };
}

function stepMinute(
  time: TimeSegments,
  step: number,
  direction: 1 | -1,
): TimeSegments {
  const last = Math.floor(59 / step) * step;
  if (time.minute === null) {
    return { ...time, minute: direction === 1 ? 0 : last };
  }
  const next =
    direction === 1
      ? (Math.floor(time.minute / step) + 1) * step
      : (Math.ceil(time.minute / step) - 1) * step;
  return { ...time, minute: next > 59 ? 0 : next < 0 ? last : next };
}

/**
 * A time of day typed into segments: hours, minutes, and AM or PM on a
 * 12-hour clock. Typing fills a segment and moves to the next once no
 * further digit could fit, so 4, 3, 0 is 4:30. The arrow keys step a
 * segment and move between them, and Backspace clears one. Inside a `Field`
 * it takes the field's label, description, disabled state and error.
 */
export function TimeField({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  hourCycle,
  step = 1,
  min,
  max,
  locale,
  name,
  disabled = false,
  readOnly = false,
  "aria-label": ariaLabel,
  size = "md",
  xstyle,
}: TimeFieldProps) {
  const cycle = hourCycle ?? localeHourCycle(locale);
  const format = timeFormat(locale, cycle);
  const minuteStep = Math.max(1, Math.min(59, Math.round(step)));
  const [time, setTime] = useSegmentState(
    valueProp,
    defaultValue,
    (value) => readTime(value, cycle),
    (segments) => writeTime(segments, cycle),
    onValueChange,
  );
  const value = writeTime(time, cycle);
  const outOfRange =
    value !== null &&
    ((min !== undefined && value < min) || (max !== undefined && value > max));
  const periodText = (period: Period | null) =>
    period === null ? "" : period === "am" ? format.am : format.pm;
  const widestPeriod =
    format.am.length >= format.pm.length ? format.am : format.pm;

  return (
    <SegmentGroup
      size={size}
      disabled={disabled}
      readOnly={readOnly}
      invalid={outOfRange}
      aria-label={ariaLabel}
      name={name}
      hiddenValue={value ?? ""}
      xstyle={xstyle}
    >
      {(state) =>
        format.pieces.map((piece, index) => {
          const shared = {
            disabled: state.disabled,
            readOnly,
            invalid: state.invalid,
          };
          switch (piece.type) {
            case "literal": {
              return (
                // oxlint-disable-next-line react/no-array-index-key -- a literal is its place.
                <SegmentLiteral key={index}>{piece.text}</SegmentLiteral>
              );
            }
            case "hour": {
              return (
                <Segment
                  key="hour"
                  {...shared}
                  label="Hours"
                  text={time.hour === null ? "" : pad(time.hour)}
                  placeholder="––"
                  widest="00"
                  value={time.hour}
                  min={cycle === 12 ? 1 : 0}
                  max={cycle === 12 ? 12 : 23}
                  valueText={String(time.hour)}
                  onType={(hour) => setTime({ ...time, hour })}
                  onStep={(direction) =>
                    setTime(stepHour(time, cycle, direction))
                  }
                  onClear={() => setTime({ ...time, hour: null })}
                />
              );
            }
            case "minute": {
              return (
                <Segment
                  key="minute"
                  {...shared}
                  label="Minutes"
                  text={time.minute === null ? "" : pad(time.minute)}
                  placeholder="––"
                  widest="00"
                  value={time.minute}
                  min={0}
                  max={59}
                  valueText={time.minute === null ? "" : pad(time.minute)}
                  onType={(minute) => setTime({ ...time, minute })}
                  onStep={(direction) =>
                    setTime(stepMinute(time, minuteStep, direction))
                  }
                  onClear={() => setTime({ ...time, minute: null })}
                />
              );
            }
            default: {
              return (
                <Segment
                  key="period"
                  {...shared}
                  label="AM/PM"
                  text={periodText(time.period)}
                  placeholder="––"
                  widest={widestPeriod}
                  value={
                    time.period === null ? null : time.period === "am" ? 0 : 1
                  }
                  min={0}
                  max={1}
                  valueText={periodText(time.period)}
                  onLetter={(letter) => {
                    const period = periodFromLetter(letter, format);
                    if (period !== null) {
                      setTime({ ...time, period });
                    }
                    return period !== null;
                  }}
                  onStep={(direction) =>
                    setTime({
                      ...time,
                      period:
                        time.period === null
                          ? direction === 1
                            ? "am"
                            : "pm"
                          : time.period === "am"
                            ? "pm"
                            : "am",
                    })
                  }
                  onClear={() => setTime({ ...time, period: null })}
                />
              );
            }
          }
        })
      }
    </SegmentGroup>
  );
}

// A or P sets the period, as does the first letter of the locale's own words.
function periodFromLetter(letter: string, format: TimeFormat): Period | null {
  const typed = letter.toLowerCase();
  const am = format.am.charAt(0).toLowerCase();
  const pm = format.pm.charAt(0).toLowerCase();
  if (typed === "a" || (typed === am && am !== pm)) {
    return "am";
  }
  if (typed === "p" || (typed === pm && am !== pm)) {
    return "pm";
  }
  return null;
}
