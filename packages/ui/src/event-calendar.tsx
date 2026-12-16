"use client";

import * as stylex from "@stylexjs/stylex";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { KeyboardEvent, PointerEvent, ReactNode } from "react";

import { Button, IconButton } from "./button.tsx";
import {
  addMonths,
  dateFormatting,
  firstDayOf,
  isoOfDay,
  lastDayOf,
  monthOf,
  parseDay,
  toWeekday,
  weekdayOf,
} from "./dates.ts";
import type { DateFormatting, Day, IsoDate, Weekday } from "./dates.ts";
import { focus } from "./focus.ts";
import { iconChevronLeft, iconChevronRight } from "./icon-set.ts";
import { media } from "./media.stylex.ts";
import { Popover } from "./popover.tsx";
import { Spinner } from "./spinner.tsx";
import {
  dayOfMoment,
  isDateOnly,
  isoOfMoment,
  layoutLanes,
  minuteOfDay,
  minutesPerDay,
  momentOfDate,
  parseMoment,
  snapDown,
  timeScale,
  utcOfMoment,
} from "./time-scale.ts";
import type { Moment } from "./time-scale.ts";
import { color, motion, radius, text } from "./tokens.stylex.ts";
import { mark, subtle } from "./tone.ts";
import type { Tone } from "./tone.ts";
import { visuallyHidden } from "./visually-hidden.ts";

// A calendar of events by day, week or month. Times are wall-clock local
// times with no zone, `"2026-12-14T09:30"`, the way a person reads them off
// a schedule; the caller converts from instants in the zone it shows. Dates
// and names come from dates.ts and `Intl`, and the time grid's arithmetic,
// minutes to pixels and overlapping events side by side, from time-scale.ts.
//
// Structure: in a week or a day, each day's events are a list of buttons in
// the tab order, named in full. Empty time, when it can be selected, is a
// separate ARIA grid with one tab stop, a row per slot and a column per day,
// so arrow keys move by step and by day without passing through events. A
// month is a grid of days, as Calendar is, and the focused day's events
// follow it in the tab order.

/** An event on an EventCalendar. */
export interface CalendarEvent {
  /** A stable key, unique within the calendar. */
  id: string;
  /** What it is, in a few words: "Design review". */
  title: string;
  /**
   * When it starts, as a local date-time, `"2026-12-14T09:30"`, or a date,
   * `"2026-12-14"`, for an all-day event.
   */
  start: string;
  /**
   * When it ends. A timed event ends at this time, so one ending at
   * `"2026-12-15T00:00"` stays on the 14th. An all-day event ends on this
   * date, which it includes: `"2026-12-16"` runs through the 16th.
   */
  end: string;
  /**
   * Draws it in the band at the top of the day rather than at a time.
   * Defaults to whether `start` and `end` are both dates without a time.
   */
  allDay?: boolean;
  /**
   * Its color: a calendar, a kind or a status.
   * @default "neutral"
   */
  tone?: Tone;
}

/** A span of time a person selected, as local date-times. */
export interface TimeRange {
  /** `"2026-12-14T09:00"` */
  start: string;
  /** `"2026-12-14T10:30"` */
  end: string;
}

export type EventCalendarView = "day" | "week" | "month";

export interface EventCalendarProps {
  /** The events to draw. Those outside the days shown are left out. */
  events: ReadonlyArray<CalendarEvent>;
  /**
   * A day, a week of time rows, or a month of days. On a screen under
   * 640px wide, a week shows one day at a time under a strip of the week's
   * days.
   * @default "week"
   */
  view?: EventCalendarView;
  /**
   * The date shown, as `"2026-12-14"`: the day, or any day of the week or
   * month. On a phone it is the day a week shows, and the day a month
   * lists under its grid.
   */
  date: IsoDate;
  /**
   * Called with the date to show when the header pages, when a day is
   * chosen in the strip or the month, and when the keyboard moves to
   * another day. Without it the calendar stays on `date`.
   */
  onDateChange?: (date: IsoDate) => void;
  /** Called when an event is pressed. Without it, events are not buttons. */
  onEventPress?: (event: CalendarEvent) => void;
  /**
   * Called with the time a person selected by clicking or dragging over
   * empty time in a day or a week, or by pressing Enter on a slot. Without
   * it, empty time cannot be selected.
   */
  onSlotSelect?: (range: TimeRange) => void;
  /**
   * The content of an event's block, in place of its title and time. The
   * block, its tone and its accessible name stay the calendar's.
   */
  renderEvent?: (event: CalendarEvent) => ReactNode;
  /**
   * The first hour of the time grid, 0 to 23. An event before it is drawn
   * at the grid's top edge.
   * @default 0
   */
  startHour?: number;
  /**
   * The hour the time grid ends at, 1 to 24. An event after it is drawn at
   * the grid's bottom edge.
   * @default 24
   */
  endHour?: number;
  /**
   * The minutes a slot covers, which a selection snaps to. 60 divided by
   * it should be a whole number.
   * @default 30
   */
  step?: number;
  /**
   * How many lines a day in a month holds. With more events than that, the
   * last line is "+N more", which opens a list of the day's events.
   * @default 3
   */
  maxEventsPerDay?: number;
  /**
   * The current time, as `"2026-12-15T10:12"`, which draws the line across
   * today and marks today. Defaults to the person's clock once the page has
   * hydrated, so a page rendered on a server draws neither until then.
   */
  now?: string;
  /** 0 is Sunday. Defaults to the locale's first day of the week. */
  firstDayOfWeek?: Weekday;
  /** A BCP 47 tag for names and times. Defaults to the runtime's. */
  locale?: string;
  /** Leaves out the row with the range and the buttons that page it. */
  hideHeader?: boolean;
  /**
   * Keeps the grid and leaves the events out, with a spinner beside the
   * range, while the days shown load.
   */
  loading?: boolean;
  /**
   * Names the calendar for assistive technology.
   * @default "Calendar"
   */
  "aria-label"?: string;
  xstyle?: stylex.StyleXStyles;
}

// Pixels for an hour of the time grid, so 30 minutes is 24px.
const hourHeight = 48;
// The shortest an event is drawn, in minutes, so its title fits.
const shortestDrawn = 30;

// Events ---------------------------------------------------------------------

interface Item {
  event: CalendarEvent;
  start: Moment;
  end: Moment;
  allDay: boolean;
  /** The first and last days it covers, both included. */
  firstDay: Day;
  lastDay: Day;
  name: string;
}

function itemsOf(
  events: ReadonlyArray<CalendarEvent>,
  times: TimeFormatting,
): Array<Item> {
  const items: Array<Item> = [];
  for (const event of events) {
    const start = parseMoment(event.start);
    if (start === null) {
      continue;
    }
    const end = Math.max(parseMoment(event.end) ?? start, start);
    const allDay =
      event.allDay ?? (isDateOnly(event.start) && isDateOnly(event.end));
    const firstDay = dayOfMoment(start);
    const lastDay = allDay
      ? Math.max(firstDay, dayOfMoment(end))
      : Math.max(firstDay, dayOfMoment(end - 1));
    const item = { event, start, end, allDay, firstDay, lastDay, name: "" };
    item.name = times.name(item);
    items.push(item);
  }
  return items.toSorted(
    (a, b) =>
      Number(b.allDay) - Number(a.allDay) ||
      a.start - b.start ||
      b.end - a.end ||
      a.event.title.localeCompare(b.event.title),
  );
}

const onDay = (item: Item, day: Day) =>
  item.firstDay <= day && item.lastDay >= day;

// Formatting -----------------------------------------------------------------

interface TimeFormatting {
  /** "9 AM" */
  hour: (minute: number) => string;
  /** "9:30 AM" */
  time: (moment: Moment) => string;
  /** "9:30 – 10:30 AM", or "All day". */
  span: (item: Item) => string;
  /** "Monday, December 14" */
  day: (day: Day) => string;
  /** "Design review, Monday, December 14, 9:30 to 10:30 AM" */
  name: (item: Pick<Item, "event" | "start" | "end" | "allDay">) => string;
}

// ICU builds differ in the spaces around a range's dash and before AM: Node
// writes thin and narrow spaces, browsers plain ones. Plain spaces keep a
// page rendered on a server the same once it runs in the browser.
const plain = (value: string) => value.replaceAll(/[  ]/g, " ");

const timeCache = new Map<string, TimeFormatting>();
const dayOfUtc = (value: Day) => new Date(value * 86_400_000);

function timeFormatting(dates: DateFormatting): TimeFormatting {
  const locale = dates.locale;
  const cached = timeCache.get(locale);
  if (cached) {
    return cached;
  }
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
  const hour = format({ hour: "numeric" });
  const time = format({ hour: "numeric", minute: "2-digit" });
  const day = format({ weekday: "long", month: "long", day: "numeric" });
  const dayTime = format({
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  // A range is read aloud with "to" in English; other languages keep the
  // locale's own separator.
  const english = new Intl.Locale(locale).language === "en";
  const spoken = (value: string) =>
    english ? value.replace(/ [–-] /, " to ") : value;
  const formatting: TimeFormatting = {
    hour: (minute) => plain(hour.format(utcOfMoment(minute))),
    time: (moment) => plain(time.format(utcOfMoment(moment))),
    span: (item) => {
      if (item.allDay) {
        return "All day";
      }
      return item.start === item.end
        ? plain(time.format(utcOfMoment(item.start)))
        : plain(
            time.formatRange(utcOfMoment(item.start), utcOfMoment(item.end)),
          );
    },
    day: (value) => plain(day.format(dayOfUtc(value))),
    name: (item) => {
      if (item.allDay) {
        const first = dayOfMoment(item.start);
        const last = Math.max(first, dayOfMoment(item.end));
        const days =
          first === last
            ? plain(day.format(dayOfUtc(first)))
            : spoken(plain(day.formatRange(dayOfUtc(first), dayOfUtc(last))));
        return `${item.event.title}, ${days}, all day`;
      }
      const when =
        item.start === item.end
          ? dayTime.format(utcOfMoment(item.start))
          : spoken(
              plain(
                dayTime.formatRange(
                  utcOfMoment(item.start),
                  utcOfMoment(item.end),
                ),
              ),
            );
      return `${item.event.title}, ${plain(when)}`;
    },
  };
  timeCache.set(locale, formatting);
  return formatting;
}

// Now ------------------------------------------------------------------------

const everyHalfMinute = (notify: () => void) => {
  const id = setInterval(notify, 30_000);
  return () => clearInterval(id);
};
const noSubscription = () => () => {};
const clock = () => momentOfDate(new Date());
const unknown = () => null;

/**
 * The given time, or the person's clock once the page has hydrated: a
 * server cannot know it, and the render that hydrates must match the
 * server's, so both see null until React renders again.
 */
function useNow(now: string | undefined): Moment | null {
  const given = parseMoment(now);
  const live = useSyncExternalStore(
    given === null ? everyHalfMinute : noSubscription,
    clock,
    unknown,
  );
  return given ?? live;
}

// Calendar -------------------------------------------------------------------

/**
 * A calendar of events by day, week or month: timed events at their hours
 * in a week's or a day's time grid, all-day events in a band above it, and
 * a month of days with the first few events in each. Empty time can be
 * selected to create an event. Navigation belongs to the caller, through
 * `date` and `onDateChange`.
 */
export function EventCalendar({
  events,
  view = "week",
  date,
  onDateChange,
  onEventPress,
  onSlotSelect,
  renderEvent,
  startHour = 0,
  endHour = 24,
  step = 30,
  maxEventsPerDay = 3,
  now: nowProp,
  firstDayOfWeek,
  locale,
  hideHeader = false,
  loading = false,
  "aria-label": ariaLabel = "Calendar",
  xstyle,
}: EventCalendarProps) {
  const dates = dateFormatting(locale);
  const times = timeFormatting(dates);
  const weekStart = firstDayOfWeek ?? dates.weekStart;
  const day = parseDay(date) ?? 0;
  const now = useNow(nowProp);
  const today = now === null ? null : dayOfMoment(now);
  const items = loading ? [] : itemsOf(events, times);

  const weekFirst = day - ((weekdayOf(day) - weekStart + 7) % 7);
  const month = monthOf(day);
  const label =
    view === "day"
      ? dates.fullDate(day)
      : view === "week"
        ? dates.range(weekFirst, weekFirst + 6)
        : dates.monthYear(month);
  const unit = view === "day" ? "day" : view === "week" ? "week" : "month";
  const stepDate = (direction: -1 | 1) =>
    view === "day"
      ? day + direction
      : view === "week"
        ? day + direction * 7
        : addMonths(day, direction);
  const go = (next: Day) => {
    if (next !== day) {
      onDateChange?.(isoOfDay(next));
    }
  };

  const shared = {
    items,
    day,
    today,
    dates,
    times,
    weekStart,
    renderEvent,
    onEventPress,
    go,
  };

  return (
    <section
      aria-label={ariaLabel}
      aria-busy={loading || undefined}
      {...stylex.props(s.root, view !== "month" && s.rootTimed, xstyle)}
    >
      {!hideHeader && (
        <div {...stylex.props(s.header)}>
          <div {...stylex.props(s.heading)}>
            <span aria-live="polite" {...stylex.props(s.range)}>
              {label}
            </span>
            {loading && <Spinner size="sm" label="Loading events" />}
          </div>
          <div {...stylex.props(s.nav)}>
            <Button
              size="sm"
              disabled={today === null}
              onClick={() => today !== null && go(today)}
            >
              Today
            </Button>
            <IconButton
              label={`Previous ${unit}`}
              icon={iconChevronLeft}
              size="sm"
              onClick={() => go(stepDate(-1))}
            />
            <IconButton
              label={`Next ${unit}`}
              icon={iconChevronRight}
              size="sm"
              onClick={() => go(stepDate(1))}
            />
          </div>
        </div>
      )}
      {view === "month" ? (
        <MonthView
          {...shared}
          label={`${ariaLabel}, ${label}`}
          maxEventsPerDay={Math.max(1, Math.floor(maxEventsPerDay))}
        />
      ) : (
        <TimeView
          {...shared}
          days={
            view === "day"
              ? [day]
              : Array.from({ length: 7 }, (_, index) => weekFirst + index)
          }
          label={ariaLabel}
          now={now}
          startHour={startHour}
          endHour={endHour}
          step={step}
          onSlotSelect={onSlotSelect}
        />
      )}
    </section>
  );
}

interface SharedViewProps {
  items: ReadonlyArray<Item>;
  /** The date shown. */
  day: Day;
  today: Day | null;
  dates: DateFormatting;
  times: TimeFormatting;
  weekStart: Weekday;
  renderEvent: EventCalendarProps["renderEvent"];
  onEventPress: EventCalendarProps["onEventPress"];
  go: (day: Day) => void;
}

// An event's own element: a button when it can be pressed, or a block. Its
// name comes from its content: the full name, which starts with the title
// drawn, is hidden text, and the drawn content is hidden from assistive
// technology, so what is read always says the day and both times in words.
function EventShell({
  item,
  onEventPress,
  focusable = true,
  xstyle,
  children,
}: {
  item: Item;
  onEventPress: EventCalendarProps["onEventPress"];
  focusable?: boolean;
  xstyle: stylex.StyleXStyles;
  children: ReactNode;
}) {
  const content = (
    <>
      <span {...stylex.props(visuallyHidden.text)}>{item.name}</span>
      <span aria-hidden="true" {...stylex.props(s.eventContent)}>
        {children}
      </span>
    </>
  );
  if (onEventPress) {
    return (
      <button
        type="button"
        tabIndex={focusable ? 0 : -1}
        data-event={item.event.id}
        onClick={() => onEventPress(item.event)}
        {...stylex.props(s.event, s.eventLive, xstyle, focus.ring)}
      >
        {content}
      </button>
    );
  }
  return (
    <div data-event={item.event.id} {...stylex.props(s.event, xstyle)}>
      {content}
    </div>
  );
}

// Time grid ------------------------------------------------------------------

interface TimeViewProps extends SharedViewProps {
  /** The calendar's name, which names its grid of slots. */
  label: string;
  days: ReadonlyArray<Day>;
  now: Moment | null;
  startHour: number;
  endHour: number;
  step: number;
  onSlotSelect: EventCalendarProps["onSlotSelect"];
}

interface Segment {
  item: Item;
  /** Minutes of the day it is drawn from and to. */
  top: number;
  bottom: number;
}

/** The slot a pointer went down on, from its `data-slot`. */
const slotOf = (target: EventTarget) => {
  const element =
    target instanceof Element
      ? target.closest<HTMLElement>("[data-slot]")
      : null;
  const [slotDay, slotMinute] = (element?.dataset.slot ?? "")
    .split(":")
    .map(Number);
  return slotDay === undefined ||
    slotMinute === undefined ||
    Number.isNaN(slotDay) ||
    Number.isNaN(slotMinute)
    ? null
    : { day: slotDay, minute: slotMinute };
};

interface Drag {
  day: Day;
  from: number;
  to: number;
}

function TimeView({
  items,
  day: date,
  days,
  today,
  now,
  dates,
  times,
  renderEvent,
  onEventPress,
  go,
  label,
  startHour,
  endHour,
  step: stepProp,
  onSlotSelect,
}: TimeViewProps) {
  const step = Math.max(5, Math.floor(stepProp));
  const first = Math.min(Math.max(Math.floor(startHour), 0), 23) * 60;
  const last = Math.max(
    Math.min(Math.max(Math.floor(endHour), 1), 24) * 60,
    first + 60,
  );
  const scale = timeScale(first, last, hourHeight);
  const slots = Math.floor((last - first) / step);
  const slotHeight = (step / 60) * hourHeight;
  const single = days.length === 1;
  const creating = onSlotSelect !== undefined;

  // Each day's timed events, cut at midnight and held inside the hours
  // shown, laid side by side where they overlap.
  const columns = days.map((day) => {
    const segments: Array<Segment> = [];
    for (const item of items) {
      if (item.allDay || !onDay(item, day)) {
        continue;
      }
      const dayStart = day * minutesPerDay;
      const from = Math.max(item.start, dayStart) - dayStart;
      const to = Math.min(item.end, dayStart + minutesPerDay) - dayStart;
      let top = Math.min(Math.max(from, first), last);
      let bottom = Math.min(Math.max(to, first), last);
      bottom = Math.max(bottom, top + shortestDrawn);
      if (bottom > last) {
        top = Math.max(first, last - shortestDrawn);
        bottom = last;
      }
      segments.push({ item, top, bottom });
    }
    const lanes = layoutLanes(
      segments.map((segment) => ({
        start: segment.top,
        end: segment.bottom,
      })),
    );
    return { day, segments, lanes };
  });

  const allDay = items.filter(
    (item) =>
      item.allDay &&
      item.lastDay >= (days[0] ?? 0) &&
      item.firstDay <= (days.at(-1) ?? 0),
  );

  // The hour the grid opens on: the first event shown, or 8 in the morning.
  let earliest = Number.POSITIVE_INFINITY;
  for (const column of columns) {
    for (const segment of column.segments) {
      earliest = Math.min(earliest, segment.top);
    }
  }
  const opening = Math.min(
    Math.max(Number.isFinite(earliest) ? snapDown(earliest, 60) : 480, first),
    last,
  );

  const scroller = useRef<HTMLDivElement>(null);
  // Whether the hours scroll, so a grid with nothing to focus can take focus
  // itself and a keyboard can scroll it (WCAG 2.1.1).
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const element = scroller.current;
    if (!element || typeof ResizeObserver === "undefined") {
      return;
    }
    const measure = () =>
      setScrolls(element.scrollHeight > element.clientHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  // Opens on the first event, or 8 in the morning, and moves there again
  // when the view, its hours or its first event change, as when a page of
  // events arrives.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) {
      return;
    }
    const target = (opening - first) * (hourHeight / 60);
    const scrollable = () => element.scrollHeight > element.clientHeight;
    element.scrollTop = target;
    // A grid drawn before its height is known, as in a panel that opens
    // later, takes the hour once it can scroll.
    if (scrollable() || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(() => {
      if (scrollable()) {
        element.scrollTop = target;
        observer.disconnect();
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [single, first, opening]);

  // The slot that holds the tab stop. It follows the date shown, so on a
  // phone it stays in the one day drawn.
  const [cursor, setCursor] = useState<{ day: Day; minute: number } | null>(
    null,
  );
  const [seenDate, setSeenDate] = useState(date);
  if (seenDate !== date) {
    setSeenDate(date);
    setCursor((current) => current && { ...current, day: date });
  }
  const lastSlot = first + (slots - 1) * step;
  const activeDay =
    cursor !== null && days.includes(cursor.day) ? cursor.day : date;
  const activeMinute = Math.min(
    Math.max(snapDown(cursor?.minute ?? opening, step), first),
    lastSlot,
  );
  const grid = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  // oxlint-disable-next-line @nkzw/require-use-effect-arguments -- after every render, focus follows a keyboard move once the grid has drawn its target
  useEffect(() => {
    if (!moved.current) {
      return;
    }
    moved.current = false;
    grid.current
      ?.querySelector<HTMLElement>(`[data-slot="${activeDay}:${activeMinute}"]`)
      ?.focus();
  });

  const [drag, setDrag] = useState<Drag | null>(null);
  const tap = useRef<{ x: number; y: number; day: Day; minute: number } | null>(
    null,
  );
  const select = (day: Day, from: number, to: number) => {
    const start = Math.min(from, to);
    const end = Math.max(from, to) + step;
    onSlotSelect?.({
      start: isoOfMoment(day * minutesPerDay + start),
      end: isoOfMoment(day * minutesPerDay + Math.min(end, last)),
    });
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button > 0) {
      return;
    }
    const slot = slotOf(event.target);
    if (slot === null) {
      return;
    }
    setCursor(slot);
    // A finger scrolls the grid, so a touch selects one slot on a tap.
    if (event.pointerType === "touch") {
      tap.current = { x: event.clientX, y: event.clientY, ...slot };
      return;
    }
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setDrag({ day: slot.day, from: slot.minute, to: slot.minute });
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (drag === null) {
      return;
    }
    const box = event.currentTarget.getBoundingClientRect();
    const minute = Math.min(
      snapDown(scale.toMinute(event.clientY - box.top), step),
      lastSlot,
    );
    if (minute !== drag.to) {
      setDrag({ ...drag, to: minute });
    }
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (drag !== null) {
      setDrag(null);
      select(drag.day, drag.from, drag.to);
      return;
    }
    const start = tap.current;
    tap.current = null;
    if (
      start !== null &&
      Math.hypot(event.clientX - start.x, event.clientY - start.y) < 10
    ) {
      select(start.day, start.minute, start.minute);
    }
  };
  const onPointerCancel = () => {
    setDrag(null);
    tap.current = null;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!(event.target instanceof HTMLElement) || !event.target.dataset.slot) {
      return;
    }
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    let nextDay = activeDay;
    let nextMinute = activeMinute;
    switch (event.key) {
      case "ArrowUp":
        nextMinute = Math.max(activeMinute - step, first);
        break;
      case "ArrowDown":
        nextMinute = Math.min(activeMinute + step, lastSlot);
        break;
      case "ArrowLeft":
        nextDay = activeDay + (rtl ? 1 : -1);
        break;
      case "ArrowRight":
        nextDay = activeDay + (rtl ? -1 : 1);
        break;
      case "Home":
        nextMinute = first;
        break;
      case "End":
        nextMinute = lastSlot;
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        select(activeDay, activeMinute, activeMinute);
        return;
      case "Escape":
        if (drag !== null) {
          event.preventDefault();
          setDrag(null);
        }
        return;
      default:
        return;
    }
    event.preventDefault();
    setCursor({ day: nextDay, minute: nextMinute });
    moved.current = true;
    if (nextDay !== activeDay) {
      go(nextDay);
    }
  };

  const hours = Array.from(
    { length: (last - first) / 60 },
    (_, index) => first + index * 60,
  );
  const isOff = (day: Day) => !single && day !== date;
  // Something inside can take focus: a slot, or an event in the shown day,
  // the one day a phone draws.
  const holdsFocus =
    creating ||
    (onEventPress !== undefined &&
      columns.some(
        (column) => column.day === date && column.segments.length > 0,
      ));
  const offDay = (day: Day) => isOff(day) && s.offDay;
  const nowMinute = now === null ? null : minuteOfDay(now);

  return (
    <div {...stylex.props(s.frame)}>
      <div {...stylex.props(s.top)}>
        {!single && (
          <div {...stylex.props(s.strip)}>
            {days.map((day) => (
              <button
                key={day}
                type="button"
                aria-pressed={day === date}
                aria-current={day === today ? "date" : undefined}
                onClick={() => go(day)}
                {...stylex.props(
                  s.stripDay,
                  day === date && s.stripDayShown,
                  focus.ring,
                )}
              >
                <span {...stylex.props(visuallyHidden.text)}>
                  {dates.fullDate(day)}
                </span>
                <span
                  aria-hidden="true"
                  {...stylex.props(
                    s.stripWeekday,
                    day === date && s.stripWeekdayShown,
                  )}
                >
                  {dates.weekday(weekdayOf(day), "short")}
                </span>
                <span
                  aria-hidden="true"
                  {...stylex.props(
                    s.stripNumber,
                    day === today && day !== date && s.todayText,
                  )}
                >
                  {dates.dayNumber(day)}
                </span>
              </button>
            ))}
          </div>
        )}
        <div
          aria-hidden="true"
          {...stylex.props(s.headings, !single && s.headingsWeek)}
        >
          <span />
          {days.map((day) => (
            <span
              key={day}
              {...stylex.props(s.columnHeading, isOff(day) && s.offDayFlex)}
            >
              <span {...stylex.props(s.columnWeekday)}>
                {dates.weekday(weekdayOf(day), "short")}
              </span>
              <span
                {...stylex.props(s.columnNumber, day === today && s.todayText)}
              >
                {dates.dayNumber(day)}
              </span>
            </span>
          ))}
        </div>
        {allDay.length > 0 && (
          <AllDayBand
            items={allDay}
            days={days}
            date={date}
            single={single}
            times={times}
            renderEvent={renderEvent}
            onEventPress={onEventPress}
          />
        )}
      </div>
      {/* Hours that scroll with nothing inside to focus take focus
          themselves, named, so a keyboard can scroll them. */}
      <div
        ref={scroller}
        {...(scrolls && !holdsFocus
          ? { tabIndex: 0, role: "group", "aria-label": `${label} hours` }
          : {})}
        {...stylex.props(s.scroller, focus.ring, s.scrollerRing)}
      >
        <div {...stylex.props(s.body)}>
          <div aria-hidden="true" {...stylex.props(s.gutter)}>
            {hours.map((minute) => (
              <span
                key={minute}
                {...stylex.props(s.hour, s.at(scale.toPixels(minute)))}
              >
                {times.hour(minute)}
              </span>
            ))}
          </div>
          <div {...stylex.props(s.plot, s.height(scale.length))}>
            {creating && (
              // oxlint-disable-next-line jsx-a11y/interactive-supports-focus -- the grid's one tab stop is its active slot, as in the WAI-ARIA grid pattern
              <div
                ref={grid}
                role="grid"
                aria-label={`${label} time slots`}
                onKeyDown={onKeyDown}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerCancel}
                {...stylex.props(
                  s.slots,
                  !single && s.columnsWeek,
                  s.slotRows(slotHeight),
                )}
              >
                {Array.from({ length: slots }, (_, row) => {
                  const minute = first + row * step;
                  return (
                    <div key={minute} role="row" {...stylex.props(s.row)}>
                      {days.map((day) => (
                        <div
                          key={day}
                          role="gridcell"
                          tabIndex={
                            day === activeDay && minute === activeMinute
                              ? 0
                              : -1
                          }
                          data-slot={`${day}:${minute}`}
                          aria-label={`${times.day(day)}, ${times.time(day * minutesPerDay + minute)}`}
                          onFocus={() => {
                            if (day !== activeDay || minute !== activeMinute) {
                              setCursor({ day, minute });
                            }
                          }}
                          {...stylex.props(
                            s.slot,
                            offDay(day),
                            focus.ring,
                            s.slotRing,
                          )}
                        />
                      ))}
                    </div>
                  );
                })}
              </div>
            )}
            <div {...stylex.props(s.overlay, !single && s.columnsWeek)}>
              {columns.map(({ day, segments, lanes }) => (
                <div key={day} {...stylex.props(s.column, offDay(day))}>
                  {segments.length > 0 && (
                    <ul {...stylex.props(s.columnList)}>
                      {segments.map((segment, index) => {
                        const lane = lanes[index] ?? {
                          lane: 0,
                          lanes: 1,
                          span: 1,
                        };
                        const tone = segment.item.event.tone ?? "neutral";
                        const short = segment.bottom - segment.top < 45;
                        return (
                          <li
                            key={segment.item.event.id}
                            {...stylex.props(
                              s.placed(
                                scale.toPixels(segment.top),
                                (segment.bottom - segment.top) *
                                  scale.pixelsPerMinute,
                                (lane.lane / lane.lanes) * 100,
                                (lane.span / lane.lanes) * 100,
                              ),
                            )}
                          >
                            <EventShell
                              item={segment.item}
                              onEventPress={onEventPress}
                              xstyle={[subtle[tone], bars[tone], s.block]}
                            >
                              {renderEvent ? (
                                renderEvent(segment.item.event)
                              ) : (
                                <span
                                  {...stylex.props(
                                    s.blockText,
                                    short && s.blockTextShort,
                                  )}
                                >
                                  <span {...stylex.props(s.title)}>
                                    {segment.item.event.title}
                                  </span>
                                  <span
                                    {...stylex.props(
                                      s.time,
                                      short && s.timeShort,
                                    )}
                                  >
                                    {short
                                      ? times.time(segment.item.start)
                                      : times.span(segment.item)}
                                  </span>
                                </span>
                              )}
                            </EventShell>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {drag !== null && drag.day === day && (
                    <div
                      aria-hidden="true"
                      {...stylex.props(
                        s.selection,
                        s.placed(
                          scale.toPixels(Math.min(drag.from, drag.to)),
                          (Math.abs(drag.to - drag.from) + step) *
                            scale.pixelsPerMinute,
                          0,
                          100,
                        ),
                      )}
                    >
                      {times.time(
                        day * minutesPerDay + Math.min(drag.from, drag.to),
                      )}
                    </div>
                  )}
                  {day === today &&
                    nowMinute !== null &&
                    nowMinute >= first &&
                    nowMinute <= last && (
                      <div
                        aria-hidden="true"
                        {...stylex.props(
                          s.now,
                          s.at(scale.toPixels(nowMinute)),
                        )}
                      />
                    )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AllDayBand({
  items,
  days,
  date,
  single,
  times,
  renderEvent,
  onEventPress,
}: {
  items: ReadonlyArray<Item>;
  days: ReadonlyArray<Day>;
  date: Day;
  single: boolean;
  times: TimeFormatting;
  renderEvent: EventCalendarProps["renderEvent"];
  onEventPress: EventCalendarProps["onEventPress"];
}) {
  const first = days[0] ?? 0;
  const last = days.at(-1) ?? first;
  const spans = items.map((item) => ({
    start: Math.max(item.firstDay, first) - first,
    end: Math.min(item.lastDay, last) - first + 1,
  }));
  // A week's band draws each event across its days, one per row where they
  // overlap; on a phone it lists the one day's events instead.
  const rows = layoutLanes(spans);
  const content = (item: Item) =>
    renderEvent ? (
      renderEvent(item.event)
    ) : (
      <span {...stylex.props(s.title)}>{item.event.title}</span>
    );
  return (
    <div {...stylex.props(s.band)}>
      <span aria-hidden="true" {...stylex.props(s.bandLabel)}>
        All day
      </span>
      <ul
        {...stylex.props(
          s.bandList,
          !single && s.columnsWeek,
          !single && s.bandWide,
        )}
      >
        {items.map((item, index) => {
          const span = spans[index] ?? { start: 0, end: 1 };
          const tone = item.event.tone ?? "neutral";
          return (
            <li
              key={item.event.id}
              {...stylex.props(
                s.bandCell(
                  span.start + 1,
                  span.end + 1,
                  (rows[index]?.lane ?? 0) + 1,
                ),
              )}
            >
              <EventShell
                item={item}
                onEventPress={onEventPress}
                xstyle={[subtle[tone], bars[tone], s.bar]}
              >
                {content(item)}
              </EventShell>
            </li>
          );
        })}
      </ul>
      {!single && (
        <ul {...stylex.props(s.bandList, s.bandNarrow)}>
          {items
            .filter((item) => onDay(item, date))
            .map((item) => {
              const tone = item.event.tone ?? "neutral";
              return (
                <li key={item.event.id}>
                  <EventShell
                    item={item}
                    onEventPress={onEventPress}
                    xstyle={[subtle[tone], bars[tone], s.bar]}
                  >
                    {content(item)}
                    {item.firstDay !== item.lastDay && (
                      <span {...stylex.props(s.time)}>
                        {times.day(item.firstDay)} – {times.day(item.lastDay)}
                      </span>
                    )}
                  </EventShell>
                </li>
              );
            })}
        </ul>
      )}
    </div>
  );
}

// Month ----------------------------------------------------------------------

interface MonthViewProps extends SharedViewProps {
  label: string;
  maxEventsPerDay: number;
}

const weeks = [0, 1, 2, 3, 4, 5] as const;
const weekColumns = [0, 1, 2, 3, 4, 5, 6] as const;

function MonthView({
  items,
  day: date,
  today,
  dates,
  times,
  weekStart,
  renderEvent,
  onEventPress,
  go,
  label,
  maxEventsPerDay,
}: MonthViewProps) {
  const month = monthOf(date);
  const first = firstDayOf(month);
  const last = lastDayOf(month);
  const gridStart = first - ((weekdayOf(first) - weekStart + 7) % 7);
  const gridEnd = gridStart + 41;

  const [cursor, setCursor] = useState<Day | null>(null);
  const [seenDate, setSeenDate] = useState(date);
  if (seenDate !== date) {
    setSeenDate(date);
    setCursor(null);
  }
  const active =
    cursor !== null && cursor >= gridStart && cursor <= gridEnd ? cursor : date;
  const [openDay, setOpenDay] = useState<Day | null>(null);
  const table = useRef<HTMLTableElement>(null);
  const moved = useRef(false);
  const agendaId = useId();
  // oxlint-disable-next-line @nkzw/require-use-effect-arguments -- after every render, focus follows a keyboard move once the grid has drawn its target
  useEffect(() => {
    if (!moved.current) {
      return;
    }
    moved.current = false;
    table.current
      ?.querySelector<HTMLElement>(`[data-day="${isoOfDay(active)}"]`)
      ?.focus();
  });

  const moveTo = (next: Day) => {
    setCursor(next);
    moved.current = true;
    go(next);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    if (!(event.target instanceof HTMLElement) || !event.target.dataset.day) {
      return;
    }
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const offset = (weekdayOf(active) - weekStart + 7) % 7;
    const years = event.shiftKey ? 12 : 1;
    let next: Day;
    switch (event.key) {
      case "ArrowLeft":
        next = active + (rtl ? 1 : -1);
        break;
      case "ArrowRight":
        next = active + (rtl ? -1 : 1);
        break;
      case "ArrowUp":
        next = active - 7;
        break;
      case "ArrowDown":
        next = active + 7;
        break;
      case "PageUp":
        next = addMonths(active, -years);
        break;
      case "PageDown":
        next = addMonths(active, years);
        break;
      case "Home":
        next = active - offset;
        break;
      case "End":
        next = active - offset + 6;
        break;
      default:
        return;
    }
    event.preventDefault();
    moveTo(next);
  };

  const dayItems = (day: Day) => items.filter((item) => onDay(item, day));
  const shownItems = dayItems(date);

  const line = (item: Item, day: Day, focusable: boolean) => {
    const tone = item.event.tone ?? "neutral";
    return (
      <EventShell
        item={item}
        onEventPress={onEventPress}
        focusable={focusable}
        xstyle={[s.line, item.allDay && subtle[tone]]}
      >
        {renderEvent ? (
          renderEvent(item.event)
        ) : (
          <>
            {!item.allDay && (
              <span
                aria-hidden="true"
                {...stylex.props(s.lineDot, mark[tone])}
              />
            )}
            <span {...stylex.props(s.lineTitle)}>{item.event.title}</span>
            {!item.allDay && dayOfMoment(item.start) === day && (
              <span {...stylex.props(s.lineTime)}>
                {times.time(item.start)}
              </span>
            )}
          </>
        )}
      </EventShell>
    );
  };

  const row = (item: Item, focusable = true) => {
    const tone = item.event.tone ?? "neutral";
    return (
      <EventShell
        item={item}
        onEventPress={onEventPress}
        focusable={focusable}
        xstyle={[s.listRow, bars[tone]]}
      >
        {renderEvent ? (
          renderEvent(item.event)
        ) : (
          <>
            <span {...stylex.props(s.title)}>{item.event.title}</span>
            <span {...stylex.props(s.listTime)}>{times.span(item)}</span>
          </>
        )}
      </EventShell>
    );
  };

  return (
    <div {...stylex.props(s.monthWrap)}>
      <div {...stylex.props(s.frame)}>
        <table
          ref={table}
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- a month of days is a table exposed as a grid, as Calendar's is
          role="grid"
          aria-label={label}
          onKeyDown={onKeyDown}
          {...stylex.props(s.monthGrid)}
        >
          <thead>
            <tr>
              {weekColumns.map((column) => {
                const weekday = toWeekday(weekStart + column);
                return (
                  <th
                    key={column}
                    scope="col"
                    aria-label={dates.weekday(weekday, "long")}
                    {...stylex.props(s.monthWeekday)}
                  >
                    {dates.weekday(weekday, "short")}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week}>
                {weekColumns.map((column) => {
                  const day = gridStart + week * 7 + column;
                  const inMonth = day >= first && day <= last;
                  const here = dayItems(day);
                  const overflow = here.length > maxEventsPerDay;
                  const visible = overflow
                    ? here.slice(0, maxEventsPerDay - 1)
                    : here;
                  const hidden = here.length - visible.length;
                  const count =
                    here.length === 0
                      ? "no events"
                      : here.length === 1
                        ? "1 event"
                        : `${here.length} events`;
                  return (
                    <td
                      key={column}
                      // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- a td is a gridcell only inside a grid; saying so keeps every browser and test query in step
                      role="gridcell"
                      tabIndex={day === active ? 0 : -1}
                      data-day={isoOfDay(day)}
                      aria-selected={day === date}
                      aria-current={day === today ? "date" : undefined}
                      onClick={() => {
                        setCursor(day);
                        go(day);
                      }}
                      onFocus={(event) => {
                        if (event.target === event.currentTarget) {
                          setCursor(day);
                        }
                      }}
                      {...stylex.props(s.monthCell, focus.ring, s.cellRing)}
                    >
                      <span {...stylex.props(visuallyHidden.text)}>
                        {`${dates.fullDate(day)}, ${count}`}
                      </span>
                      <span
                        aria-hidden="true"
                        {...stylex.props(
                          s.monthNumber,
                          !inMonth && s.monthNumberOutside,
                          day === date && s.monthNumberShown,
                          day === today && s.monthNumberToday,
                        )}
                      >
                        {dates.dayNumber(day)}
                      </span>
                      {here.length > 0 && (
                        <span aria-hidden="true" {...stylex.props(s.dots)}>
                          {here.slice(0, 3).map((item) => (
                            <span
                              key={item.event.id}
                              {...stylex.props(
                                s.dot,
                                mark[item.event.tone ?? "neutral"],
                              )}
                            />
                          ))}
                        </span>
                      )}
                      {here.length > 0 && (
                        <ul {...stylex.props(s.lines)}>
                          {visible.map((item) => (
                            <li key={item.event.id}>
                              {line(item, day, day === active)}
                            </li>
                          ))}
                          {hidden > 0 && (
                            <li>
                              <Popover
                                open={openDay === day}
                                onOpenChange={(open) =>
                                  setOpenDay(open ? day : null)
                                }
                                title={times.day(day)}
                                align="start"
                                trigger={
                                  <button
                                    type="button"
                                    tabIndex={day === active ? 0 : -1}
                                    {...stylex.props(s.more, focus.ring)}
                                  >
                                    <span aria-hidden="true">+</span>
                                    {hidden} more
                                    <span
                                      {...stylex.props(visuallyHidden.text)}
                                    >
                                      {` events on ${times.day(day)}`}
                                    </span>
                                  </button>
                                }
                              >
                                <ul {...stylex.props(s.list)}>
                                  {here.map((item) => (
                                    <li key={item.event.id}>{row(item)}</li>
                                  ))}
                                </ul>
                              </Popover>
                            </li>
                          )}
                        </ul>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div {...stylex.props(s.agenda)}>
        <span id={agendaId} {...stylex.props(s.agendaHeading)}>
          {dates.fullDate(date)}
        </span>
        {shownItems.length > 0 ? (
          <ul aria-labelledby={agendaId} {...stylex.props(s.list)}>
            {shownItems.map((item) => (
              <li key={item.event.id}>{row(item)}</li>
            ))}
          </ul>
        ) : (
          <span {...stylex.props(s.agendaEmpty)}>No events</span>
        )}
      </div>
    </div>
  );
}

// Styles ---------------------------------------------------------------------

// Under 640px wide, a week shows one day and a month shows dots.
const narrow = "@container ivy-event-calendar (max-width: 639px)";

/** A bar at the start of an event in its tone. */
const bars = stylex.create({
  neutral: { borderInlineStartColor: color.textMuted },
  accent: { borderInlineStartColor: color.accentSolid },
  success: { borderInlineStartColor: color.successSolid },
  warning: { borderInlineStartColor: color.warningSolid },
  danger: { borderInlineStartColor: color.dangerSolid },
  info: { borderInlineStartColor: color.infoSolid },
});

const gutterWidth = 52;

const s = stylex.create({
  root: {
    containerName: "ivy-event-calendar",
    containerType: "inline-size",
    display: "flex",
    flexDirection: "column",
    gap: 12,
    // Its width comes from its container, which a container query needs:
    // in a box that shrinks to fit, it would otherwise have none.
    width: "100%",
    minWidth: 0,
    color: color.textPrimary,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
  },
  // A week or a day scrolls its hours inside 640px; set a height in xstyle
  // to fill a page instead.
  rootTimed: { maxHeight: 640 },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minWidth: 0,
  },
  heading: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    minWidth: 0,
  },
  range: {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: text.titleSize,
    lineHeight: text.titleLeading,
    fontWeight: 600,
  },
  nav: { display: "flex", alignItems: "center", gap: 4, flexShrink: 0 },
  frame: {
    display: "flex",
    flexDirection: "column",
    minHeight: 0,
    flexGrow: 1,
    overflow: "hidden",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    borderRadius: radius.card,
    backgroundColor: color.surfaceCanvas,
  },

  // Week and day ----------------------------------------------------------
  // The rows above the hours keep the scroller's scrollbar gutter, so their
  // columns line up with the days under them.
  top: {
    flexShrink: 0,
    overflowX: "hidden",
    overflowY: "hidden",
    scrollbarGutter: "stable",
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeDefault,
  },
  strip: {
    display: { default: "none", [narrow]: "grid" },
    gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
    gap: 2,
    padding: 4,
  },
  stripDay: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 2,
    minWidth: 0,
    minHeight: 44,
    paddingBlock: 4,
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: radius.control,
    backgroundColor: {
      default: "transparent",
      ":active": color.surfaceSelected,
      [media.hover]: {
        default: "transparent",
        ":hover": color.surfaceHover,
        ":active": color.surfaceSelected,
      },
    },
    color: color.textPrimary,
    fontFamily: "inherit",
    cursor: "pointer",
    touchAction: "manipulation",
    WebkitTapHighlightColor: "transparent",
    transitionProperty: "background-color, color",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
  },
  stripDayShown: {
    backgroundColor: {
      default: color.accentSolid,
      ":active": color.accentSolidHover,
      [media.hover]: {
        default: color.accentSolid,
        ":hover": color.accentSolidHover,
        ":active": color.accentSolidHover,
      },
    },
    color: color.accentOnSolid,
  },
  stripWeekday: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
  },
  stripWeekdayShown: { color: "inherit" },
  stripNumber: {
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    fontWeight: 600,
    fontVariantNumeric: "tabular-nums",
  },
  headings: {
    display: "grid",
    gridTemplateColumns: `${gutterWidth}px minmax(0, 1fr)`,
    paddingBlock: 8,
  },
  headingsWeek: {
    display: { default: "grid", [narrow]: "none" },
    gridTemplateColumns: `${gutterWidth}px repeat(7, minmax(0, 1fr))`,
  },
  columnHeading: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    minWidth: 0,
  },
  columnWeekday: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
  },
  columnNumber: {
    fontSize: text.titleSize,
    lineHeight: text.titleLeading,
    fontWeight: 600,
    fontVariantNumeric: "tabular-nums",
  },
  todayText: { color: color.accentText },
  band: {
    display: "grid",
    gridTemplateColumns: `${gutterWidth}px minmax(0, 1fr)`,
    alignItems: "start",
    paddingBlock: 4,
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.strokeSubtle,
  },
  bandLabel: {
    paddingInlineEnd: 8,
    textAlign: "end",
    fontSize: text.microSize,
    lineHeight: "24px",
    color: color.textMuted,
  },
  bandList: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: 2,
    margin: 0,
    paddingBlock: 0,
    paddingInline: 2,
    listStyle: "none",
  },
  bandWide: { display: { default: "grid", [narrow]: "none" } },
  bandNarrow: { display: { default: "none", [narrow]: "grid" } },
  bandCell: (start: number, end: number, row: number) => ({
    gridColumnStart: start,
    gridColumnEnd: end,
    gridRowStart: row,
    minWidth: 0,
  }),
  bar: {
    width: "100%",
    minHeight: 24,
    paddingBlock: 2,
    paddingInline: 6,
  },
  scroller: {
    position: "relative",
    flexGrow: 1,
    minHeight: 0,
    overflowX: "hidden",
    overflowY: "auto",
    overscrollBehaviorY: "contain",
    scrollbarGutter: "stable",
  },
  body: {
    display: "grid",
    gridTemplateColumns: `${gutterWidth}px minmax(0, 1fr)`,
    paddingBlock: 8,
  },
  scrollerRing: { outlineOffset: -2 },
  gutter: { position: "relative" },
  hour: {
    position: "absolute",
    insetInlineEnd: 8,
    transform: "translateY(-50%)",
    fontSize: text.microSize,
    lineHeight: text.microLeading,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },
  at: (top: number) => ({ top: `${top}px` }),
  height: (px: number) => ({ height: `${px}px` }),
  // Hour lines, drawn behind the slots and the events.
  plot: {
    position: "relative",
    backgroundImage: `linear-gradient(to bottom, ${color.strokeSubtle} 1px, transparent 1px)`,
    backgroundSize: `100% ${hourHeight}px`,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
  },
  slots: {
    position: "absolute",
    inset: 0,
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    touchAction: "pan-y pinch-zoom",
  },
  columnsWeek: {
    gridTemplateColumns: {
      default: "repeat(7, minmax(0, 1fr))",
      [narrow]: "minmax(0, 1fr)",
    },
  },
  slotRows: (px: number) => ({ gridAutoRows: `${px}px` }),
  row: { display: "contents" },
  slot: {
    minWidth: 0,
    cursor: "cell",
    backgroundColor: {
      default: "transparent",
      [media.hover]: { default: "transparent", ":hover": color.surfaceHover },
    },
  },
  // The ring sits inside a slot, so its neighbors never cover it.
  slotRing: { outlineOffset: -2, borderRadius: radius.control },
  // Off the shown day on a phone, where a week draws one day.
  offDay: { display: { default: "block", [narrow]: "none" } },
  offDayFlex: { display: { default: "flex", [narrow]: "none" } },
  overlay: {
    position: "absolute",
    inset: 0,
    zIndex: 1,
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    pointerEvents: "none",
  },
  column: {
    position: "relative",
    minWidth: 0,
    borderInlineStartWidth: 1,
    borderInlineStartStyle: "solid",
    borderInlineStartColor: color.strokeSubtle,
  },
  columnList: { margin: 0, padding: 0, listStyle: "none" },
  placed: (top: number, height: number, start: number, width: number) => ({
    position: "absolute",
    top: `${top}px`,
    height: `${Math.max(height - 1, 1)}px`,
    insetInlineStart: `calc(${start}% + 2px)`,
    width: `calc(${width}% - 4px)`,
    pointerEvents: "auto",
  }),
  event: {
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    alignItems: "stretch",
    minWidth: 0,
    margin: 0,
    overflow: "hidden",
    borderWidth: 0,
    borderInlineStartWidth: 3,
    borderStyle: "solid",
    borderRadius: 4,
    fontFamily: "inherit",
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    textAlign: "start",
  },
  eventLive: {
    cursor: "pointer",
    touchAction: "manipulation",
    WebkitTapHighlightColor: "transparent",
    boxShadow: {
      default: "none",
      ":active": "inset 0 0 0 1px currentColor",
      [media.hover]: {
        default: "none",
        ":hover": "inset 0 0 0 1px currentColor",
      },
    },
  },
  eventContent: { display: "contents" },
  block: {
    width: "100%",
    height: "100%",
    paddingBlock: 3,
    paddingInline: 6,
  },
  blockText: {
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
  },
  blockTextShort: { flexDirection: "row", gap: 6, alignItems: "baseline" },
  // A short event keeps its title whole first and gives the time what is
  // left.
  timeShort: { flexShrink: 1000 },
  title: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontWeight: 600,
    color: color.textPrimary,
  },
  time: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontVariantNumeric: "tabular-nums",
    flexShrink: 0,
  },
  selection: {
    zIndex: 1,
    paddingBlock: 2,
    paddingInline: 6,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.accentStroke,
    borderRadius: 4,
    backgroundColor: color.accentSubtle,
    color: color.accentText,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontVariantNumeric: "tabular-nums",
    pointerEvents: "none",
  },
  now: {
    position: "absolute",
    insetInline: 0,
    zIndex: 2,
    height: 2,
    marginTop: -1,
    backgroundColor: color.accentSolid,
    pointerEvents: "none",
    "::before": {
      content: "''",
      position: "absolute",
      insetInlineStart: -4,
      top: -3,
      width: 8,
      height: 8,
      borderRadius: radius.pill,
      backgroundColor: color.accentSolid,
    },
  },

  // Month -------------------------------------------------------------------
  monthWrap: { display: "flex", flexDirection: "column", gap: 16 },
  monthGrid: {
    width: "100%",
    tableLayout: "fixed",
    borderCollapse: "collapse",
  },
  monthWeekday: {
    height: 32,
    padding: 0,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
    textAlign: "center",
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeDefault,
  },
  monthCell: {
    height: { default: 112, [narrow]: 52 },
    padding: 4,
    verticalAlign: "top",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    borderTopWidth: 0,
    cursor: "pointer",
    backgroundColor: {
      default: "transparent",
      [media.hover]: { default: "transparent", ":hover": color.surfaceHover },
    },
    ":first-child": { borderInlineStartWidth: 0 },
    ":last-child": { borderInlineEndWidth: 0 },
  },
  cellRing: { outlineOffset: -2 },
  monthNumber: {
    display: "grid",
    placeItems: "center",
    width: 24,
    height: 24,
    marginInline: { default: 0, [narrow]: "auto" },
    borderRadius: radius.pill,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    fontWeight: 500,
    fontVariantNumeric: "tabular-nums",
  },
  monthNumberOutside: { color: color.textMuted },
  monthNumberShown: { backgroundColor: color.surfaceSelected },
  monthNumberToday: {
    backgroundColor: color.accentSolid,
    color: color.accentOnSolid,
    fontWeight: 600,
  },
  dots: {
    display: { default: "none", [narrow]: "flex" },
    justifyContent: "center",
    gap: 3,
    marginTop: 4,
  },
  dot: { width: 5, height: 5, borderRadius: radius.pill },
  lines: {
    display: { default: "flex", [narrow]: "none" },
    flexDirection: "column",
    gap: 2,
    margin: 0,
    marginTop: 2,
    padding: 0,
    listStyle: "none",
  },
  line: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    width: "100%",
    height: 24,
    paddingInline: 6,
    borderInlineStartWidth: 0,
    backgroundColor: "transparent",
    color: color.textPrimary,
  },
  lineDot: { flexShrink: 0, width: 6, height: 6, borderRadius: radius.pill },
  // The title comes first and keeps its width; the time takes what is left.
  lineTitle: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  lineTime: {
    flexShrink: 1000,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    color: color.textSecondary,
    fontVariantNumeric: "tabular-nums",
  },
  more: {
    display: "flex",
    alignItems: "center",
    width: "100%",
    height: 24,
    paddingInline: 6,
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: {
      default: "transparent",
      ":active": color.surfaceSelected,
      [media.hover]: {
        default: "transparent",
        ":hover": color.surfaceSelected,
        ":active": color.surfaceSelected,
      },
    },
    color: color.textSecondary,
    fontFamily: "inherit",
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    fontWeight: 500,
    textAlign: "start",
    cursor: "pointer",
  },
  list: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    minWidth: 200,
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  listRow: {
    width: "100%",
    paddingBlock: 6,
    paddingInline: 10,
    backgroundColor: color.surfaceSunken,
    color: color.textPrimary,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
  },
  listTime: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
    fontVariantNumeric: "tabular-nums",
  },
  agenda: {
    display: { default: "none", [narrow]: "flex" },
    flexDirection: "column",
    gap: 8,
  },
  agendaHeading: {
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    fontWeight: 600,
  },
  agendaEmpty: { color: color.textMuted },
});
