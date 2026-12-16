// Time on a scale, for a calendar's time grid or a chart's time axis. A
// moment is a wall-clock local time with no zone, as a whole number of
// minutes since 1970-01-01 00:00, so stepping, comparing and snapping are
// integer arithmetic, as dates are in dates.ts. The scale maps minutes to
// pixels, and the lane layout puts overlapping intervals side by side.
// Nothing here is tied to days or to events: an interval is any start and
// end on one axis.

import { dayOf, isoOfDay, parseDay } from "./dates.ts";
import type { Day } from "./dates.ts";

/** Minutes since 1970-01-01 00:00, read as a wall-clock local time. */
export type Moment = number;

export const minutesPerDay = 1440;

const dateTimeFormat =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?)?$/;

/**
 * The moment an ISO local date-time names, `"2026-12-14T09:30"`, or the
 * start of the day for a date, `"2026-12-14"`. Seconds are dropped. Anything
 * else, a zone or an offset included, is null.
 */
export function parseMoment(text: string | null | undefined): Moment | null {
  const match = text == null ? null : dateTimeFormat.exec(text);
  if (!match) {
    return null;
  }
  const day = parseDay(`${match[1]}-${match[2]}-${match[3]}`);
  if (day === null) {
    return null;
  }
  const hour = match[4] === undefined ? 0 : Number(match[4]);
  const minute = match[5] === undefined ? 0 : Number(match[5]);
  // 24:00 is the end of a day, and is allowed as the start of the next.
  if (hour > 24 || minute > 59 || (hour === 24 && minute > 0)) {
    return null;
  }
  return day * minutesPerDay + hour * 60 + minute;
}

/** Whether the text is a date with no time, `"2026-12-14"`. */
export const isDateOnly = (text: string) => parseDay(text) !== null;

const pad = (value: number) => String(value).padStart(2, "0");

/** A moment as an ISO local date-time: `"2026-12-14T09:30"`. */
export function isoOfMoment(moment: Moment): string {
  const day = dayOfMoment(moment);
  const minute = moment - day * minutesPerDay;
  return `${isoOfDay(day)}T${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;
}

export const dayOfMoment = (moment: Moment): Day =>
  Math.floor(moment / minutesPerDay);

/** Minutes past the start of the moment's day, 0 to 1439. */
export const minuteOfDay = (moment: Moment) =>
  moment - dayOfMoment(moment) * minutesPerDay;

/** The moment of a local `Date`'s wall-clock time, to the minute. */
export const momentOfDate = (date: Date): Moment =>
  dayOf(date.getFullYear(), date.getMonth() + 1, date.getDate()) *
    minutesPerDay +
  date.getHours() * 60 +
  date.getMinutes();

/** A moment as a `Date` whose UTC fields hold its wall-clock time. */
export const utcOfMoment = (moment: Moment) => new Date(moment * 60_000);

/** The value rounded down to a multiple of `step`. */
export const snapDown = (value: number, step: number) =>
  Math.floor(value / step) * step;

// Scale ----------------------------------------------------------------------

/**
 * A linear map from a span of minutes to a span of pixels. Nothing in it is
 * particular to minutes: a span of milliseconds maps the same way, with
 * `pixelsPerMinute` read as pixels per millisecond.
 */
export interface TimeScale {
  /** The first minute on the scale. */
  start: number;
  /** The last minute on the scale. */
  end: number;
  /** Pixels for one minute. */
  pixelsPerMinute: number;
  /** The scale's whole length in pixels. */
  length: number;
  /** The offset of a minute from the scale's start, in pixels. */
  toPixels: (minute: number) => number;
  /** The minute at an offset in pixels, clamped to the scale. */
  toMinute: (pixels: number) => number;
}

/**
 * The scale from `start` to `end`, in minutes, at `pixelsPerHour`. To fit a
 * span into a width, pass `(60 * width) / (end - start)`.
 */
export function timeScale(
  start: number,
  end: number,
  pixelsPerHour: number,
): TimeScale {
  const pixelsPerMinute = pixelsPerHour / 60;
  return {
    start,
    end,
    pixelsPerMinute,
    length: (end - start) * pixelsPerMinute,
    toPixels: (minute) => (minute - start) * pixelsPerMinute,
    toMinute: (pixels) =>
      Math.min(Math.max(start + pixels / pixelsPerMinute, start), end),
  };
}

// Lanes ----------------------------------------------------------------------

/** A span on one axis, `start` inclusive and `end` exclusive. */
export interface Interval {
  start: number;
  end: number;
}

/** Where an interval sits among those it overlaps. */
export interface LanePlacement {
  /** Its lane, from 0. */
  lane: number;
  /** How many lanes its group of overlapping intervals needs. */
  lanes: number;
  /**
   * How many lanes it covers from its own: more than 1 when the lanes after
   * it are free for its whole length.
   */
  span: number;
}

const overlaps = (a: Interval, b: Interval) =>
  a.start < b.end && b.start < a.end;

/**
 * Lays overlapping intervals side by side. Intervals that overlap, directly
 * or through others, form a group that shares one count of lanes; each
 * takes the first lane free at its start, earlier and longer intervals
 * first, and then widens into the lanes after it that stay free. The result
 * is in the order of `items`.
 */
export function layoutLanes(
  items: ReadonlyArray<Interval>,
): Array<LanePlacement> {
  interface Entry extends Interval, LanePlacement {}
  const entries: Array<Entry> = items.map((item) => ({
    start: item.start,
    end: item.end,
    lane: 0,
    lanes: 1,
    span: 1,
  }));
  const order = entries.toSorted((a, b) => a.start - b.start || b.end - a.end);

  let group: Array<Entry> = [];
  let laneEnds: Array<number> = [];
  let groupEnd = Number.NEGATIVE_INFINITY;
  const close = () => {
    for (const entry of group) {
      entry.lanes = laneEnds.length;
      let span = 1;
      while (
        entry.lane + span < laneEnds.length &&
        !group.some(
          (other) => other.lane === entry.lane + span && overlaps(entry, other),
        )
      ) {
        span++;
      }
      entry.span = span;
    }
    group = [];
    laneEnds = [];
  };

  for (const entry of order) {
    if (entry.start >= groupEnd) {
      close();
      groupEnd = Number.NEGATIVE_INFINITY;
    }
    let lane = laneEnds.findIndex((end) => end <= entry.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(entry.end);
    } else {
      laneEnds[lane] = entry.end;
    }
    entry.lane = lane;
    group.push(entry);
    groupEnd = Math.max(groupEnd, entry.end);
  }
  close();
  return entries.map(({ lane, lanes, span }) => ({ lane, lanes, span }));
}
