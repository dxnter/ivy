"use client";

import * as stylex from "@stylexjs/stylex";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { KeyboardEvent, PointerEvent, ReactNode } from "react";

import { IconButton } from "./button.tsx";
import {
  addMonths,
  clamp,
  dateFormatting,
  firstDayOf,
  isoOfDay,
  isoOfMonth,
  lastDayOf,
  monthOf,
  parseDay,
  parseMonth,
  today,
  toWeekday,
  weekdayOf,
} from "./dates.ts";
import type {
  DateFormatting,
  DateRange,
  Day,
  IsoDate,
  IsoMonth,
  Month,
  Weekday,
} from "./dates.ts";
import { focus } from "./focus.ts";
import { iconChevronLeft, iconChevronRight } from "./icon-set.ts";
import { media } from "./media.stylex.ts";
import { motion, color, radius, size, text } from "./tokens.stylex.ts";
import { useControlled } from "./use-controlled.ts";
import { visuallyHidden } from "./visually-hidden.ts";

// A month grid for choosing a date or a range, following the WAI-ARIA date
// grid: one tab stop, arrow keys by day and week, Page Up and Page Down by
// month (with Shift, by year), Home and End to the ends of the week. Months
// always draw six weeks, so stepping between months never changes the
// calendar's height. The week layout draws one week of the same grid as a
// row of day pills, and the same keys move through it.

/**
 * Set by a picker that shows its calendar in a sheet: the calendar fills the
 * sheet's width, so its cells grow past the 44px touch minimum.
 */
export const CalendarFill = createContext(false);

interface CalendarSharedProps {
  /**
   * The first month shown, as `"2026-12"`. Pass it with `onMonthChange` to
   * control paging; leave it out and the calendar opens on the month of its
   * value, or of today.
   */
  month?: IsoMonth;
  /**
   * The first month shown at first, when paging is not controlled. A server
   * cannot know the person's today, so on a page rendered there a calendar
   * with no value and no month stays hidden until it runs in the browser;
   * give it a month to draw it from the first paint.
   */
  defaultMonth?: IsoMonth;
  /** Called with the first month shown whenever the calendar pages. */
  onMonthChange?: (month: IsoMonth) => void;
  /** The earliest date that can be chosen or reached, as `"2026-01-01"`. */
  min?: IsoDate;
  /** The latest date that can be chosen or reached. */
  max?: IsoDate;
  /**
   * Marks dates that can be reached but not chosen, such as weekends or
   * booked days. They are struck through and announced as unavailable.
   */
  isDateUnavailable?: (date: IsoDate) => boolean;
  /**
   * Draws a dot under dates that have something on them, such as entries or
   * events. Say what a mark means with `markLabel`.
   */
  isDateMarked?: (date: IsoDate) => boolean;
  /**
   * What a mark means, added to a marked date's accessible name: "Has entries".
   * @default "Marked"
   */
  markLabel?: string;
  /**
   * Fills its container's width, as in a sheet or a dialog, the dates
   * growing past the 44px touch minimum. A picker's sheet sets it for its
   * calendar.
   */
  fill?: boolean;
  /**
   * How many months to show side by side. They wrap on narrow screens.
   * @default 1
   */
  visibleMonths?: number;
  /** 0 is Sunday. Defaults to the locale's first day of the week. */
  firstDayOfWeek?: Weekday;
  /** A BCP 47 tag for month and weekday names. Defaults to the runtime's. */
  locale?: string;
  /** Nothing can be focused or chosen, and the calendar is drawn muted. */
  disabled?: boolean;
  /** Dates can be focused and read, but not chosen. */
  readOnly?: boolean;
  /** Focuses the focused date on mount. */
  autoFocus?: boolean;
  /** Names the calendar for assistive technology. */
  "aria-label"?: string;
  xstyle?: stylex.StyleXStyles;
}

export interface CalendarProps extends CalendarSharedProps {
  /** The chosen date, as `"2026-12-10"`. Pass `null` for none. */
  value?: IsoDate | null;
  defaultValue?: IsoDate | null;
  onValueChange?: (value: IsoDate) => void;
  /**
   * `week` draws one week as a row of day pills, each a weekday over its
   * date, for a phone or a narrow panel. It pages by week, and the arrow
   * keys move by day into the weeks on either side. `visibleMonths` does not
   * apply to it.
   * @default "month"
   */
  layout?: "month" | "week";
}

export interface RangeCalendarProps extends CalendarSharedProps {
  /** The chosen range. Pass `null` for none. */
  value?: DateRange | null;
  defaultValue?: DateRange | null;
  /**
   * Called once both ends are chosen, with `start` on or before `end`. A range
   * never spans an unavailable date.
   */
  onValueChange?: (value: DateRange) => void;
}

/** A month grid, or a row of a week's days, for choosing one date. */
export function Calendar({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  layout = "month",
  ...props
}: CalendarProps) {
  const [value, setValue] = useControlled(
    valueProp === undefined ? undefined : parseDay(valueProp),
    parseDay(defaultValue),
  );
  return (
    <CalendarView
      {...props}
      week={layout === "week"}
      selection={value === null ? null : { start: value, end: value }}
      anchor={null}
      onSelect={(day) => {
        setValue(day);
        onValueChange?.(isoOfDay(day));
      }}
    />
  );
}

const toDays = (range: DateRange | null) => {
  const start = parseDay(range?.start);
  const end = parseDay(range?.end);
  return start === null || end === null
    ? null
    : { start: Math.min(start, end), end: Math.max(start, end) };
};

/**
 * A month grid for choosing a range: the first date pressed starts it, the
 * second ends it, and the range follows the pointer or the focused date in
 * between. Escape lets go of a range in progress.
 */
export function RangeCalendar({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  ...props
}: RangeCalendarProps) {
  const [value, setValue] = useControlled(
    valueProp === undefined ? undefined : toDays(valueProp),
    toDays(defaultValue),
  );
  const [anchor, setAnchor] = useState<Day | null>(null);
  return (
    <CalendarView
      {...props}
      range
      selection={value}
      anchor={anchor}
      onSelect={(day) => {
        if (anchor === null) {
          setAnchor(day);
          return;
        }
        const next = {
          start: Math.min(anchor, day),
          end: Math.max(anchor, day),
        };
        setAnchor(null);
        setValue(next);
        onValueChange?.({
          start: isoOfDay(next.start),
          end: isoOfDay(next.end),
        });
      }}
      onCancel={() => {
        if (anchor === null) {
          return false;
        }
        setAnchor(null);
        return true;
      }}
    />
  );
}

interface CalendarViewProps extends CalendarSharedProps {
  range?: boolean;
  /** One week as a row of day pills, in place of months. */
  week?: boolean;
  selection: { start: Day; end: Day } | null;
  /** The first end of a range being chosen. */
  anchor: Day | null;
  onSelect: (day: Day) => void;
  /** Escape was pressed; returns whether the calendar used it. */
  onCancel?: () => boolean;
}

function CalendarView({
  month: monthProp,
  defaultMonth,
  onMonthChange,
  min,
  max,
  isDateUnavailable,
  isDateMarked,
  markLabel = "Marked",
  fill: fillProp,
  visibleMonths = 1,
  firstDayOfWeek,
  locale,
  disabled = false,
  readOnly = false,
  autoFocus = false,
  "aria-label": ariaLabel,
  xstyle,
  range = false,
  week = false,
  selection,
  anchor,
  onSelect,
  onCancel,
}: CalendarViewProps) {
  const format = dateFormatting(locale);
  const weekStart = firstDayOfWeek ?? format.weekStart;
  const inSheet = useContext(CalendarFill);
  const fill = fillProp ?? inSheet;
  // A sheet on a phone shows one month at full width; a swipe pages it. A
  // week holds the month of its focused date as its one month.
  const count = inSheet || week ? 1 : Math.max(1, Math.floor(visibleMonths));
  const minDay = parseDay(min) ?? Number.NEGATIVE_INFINITY;
  const maxDay = parseDay(max) ?? Number.POSITIVE_INFINITY;
  const bound = (day: Day) => clamp(day, minDay, maxDay);

  // With no value and no month to open on, the calendar opens on today's
  // month. On a server, and while hydrating, today is not known yet: the
  // calendar draws a stand-in month, hidden, and settles on today's month
  // once it runs in the browser. Until the person pages, it follows today.
  const now = useToday();
  const home = now === null ? null : bound(now);
  const [ownFocused, setFocused] = useState<Day | null>(() => {
    const initial = anchor ?? selection?.start ?? null;
    return initial === null ? null : bound(initial);
  });
  const [ownStart, setOwnStart] = useControlled<Month | null>(
    parseMonth(monthProp) ?? undefined,
    parseMonth(defaultMonth) ??
      (ownFocused === null ? null : monthOf(ownFocused)),
  );
  const pending = ownStart === null && home === null;
  const start = ownStart ?? monthOf(home ?? bound(0));
  const focused = ownFocused ?? home ?? bound(firstDayOf(start));
  const setStart = (next: Month) => {
    if (next === start) {
      return;
    }
    setOwnStart(next);
    onMonthChange?.(isoOfMonth(next));
  };
  const firstShown = firstDayOf(start);
  const lastShown = lastDayOf(start + count - 1);
  // The focused date stays in view: when paging moves the view away from it,
  // the same day of the first month shown takes the tab stop.
  // A week opens on the first week of its month instead, so a week given a
  // month draws the same week before and after today is known.
  const active =
    focused >= firstShown && focused <= lastShown
      ? focused
      : bound(week ? firstShown : addMonths(focused, start - monthOf(focused)));
  // The week shown is the one that holds the tab stop.
  const weekFirst = active - ((weekdayOf(active) - weekStart + 7) % 7);

  const [hovered, setHovered] = useState<Day | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const root = useRef<HTMLFieldSetElement>(null);
  const moved = useRef(autoFocus);
  const titleId = useId();

  // oxlint-disable-next-line @nkzw/require-use-effect-arguments -- after every render, focus follows a keyboard move once the grid has drawn its target
  useEffect(() => {
    if (!moved.current) {
      return;
    }
    moved.current = false;
    root.current
      ?.querySelector<HTMLElement>(`[data-day="${isoOfDay(active)}"]`)
      ?.focus();
  });

  const unavailable = (day: Day) => isDateUnavailable?.(isoOfDay(day)) ?? false;

  // While a range is being chosen it cannot cross an unavailable date, so the
  // dates past the nearest one on either side of the anchor are disabled.
  let lowest = minDay;
  let highest = maxDay;
  if (anchor !== null && isDateUnavailable) {
    for (let day = anchor - 1; day >= Math.max(minDay, firstShown); day--) {
      if (unavailable(day)) {
        lowest = day + 1;
        break;
      }
    }
    for (let day = anchor + 1; day <= Math.min(maxDay, lastShown); day++) {
      if (unavailable(day)) {
        highest = day - 1;
        break;
      }
    }
  }

  const shown =
    anchor === null
      ? selection
      : (() => {
          const end = clamp(hovered ?? active, lowest, highest);
          return { start: Math.min(anchor, end), end: Math.max(anchor, end) };
        })();

  const selectable = (day: Day) =>
    !disabled &&
    !readOnly &&
    day >= lowest &&
    day <= highest &&
    !unavailable(day);

  // A week can show dates of two months. Its month follows the focused date,
  // so a date of the other month keeps the tab stop where it is put.
  const focusDay = (day: Day) => {
    setFocused(day);
    if (week && monthOf(day) !== start) {
      setStart(monthOf(day));
    }
  };

  const moveTo = (day: Day) => {
    const next = bound(day);
    setFocused(next);
    setHovered(null);
    const month = monthOf(next);
    if (month < start) {
      setStart(month);
    } else if (month > start + count - 1) {
      setStart(month - count + 1);
    }
    moved.current = true;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const weekOffset = (weekdayOf(active) - weekStart + 7) % 7;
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
        next = active - weekOffset;
        break;
      case "End":
        next = active - weekOffset + 6;
        break;
      case "Escape":
        if (onCancel?.()) {
          event.preventDefault();
          event.stopPropagation();
        }
        return;
      default:
        return;
    }
    event.preventDefault();
    moveTo(next);
  };

  const pageWeek = (direction: -1 | 1) => {
    const next = bound(active + direction * 7);
    focusDay(next);
    const first = next - ((weekdayOf(next) - weekStart + 7) % 7);
    // As with months, a step button this page disables sends focus into the
    // grid.
    if (direction < 0 ? first - 1 < minDay : first + 7 > maxDay) {
      moved.current = true;
    }
    setAnnouncement(format.range(first, first + 6));
  };

  const page = (direction: -1 | 1) => {
    if (week) {
      pageWeek(direction);
      return;
    }
    let next = start + direction * count;
    if (direction < 0 && Number.isFinite(minDay)) {
      next = Math.max(next, monthOf(minDay));
    }
    if (direction > 0 && Number.isFinite(maxDay)) {
      next = Math.min(next, monthOf(maxDay) - count + 1);
    }
    setStart(next);
    setFocused(bound(addMonths(active, next - start)));
    // A step button that this page disables would drop focus to the page, so
    // focus moves into the grid instead.
    if (
      direction < 0
        ? lastDayOf(next - 1) < minDay
        : firstDayOf(next + count) > maxDay
    ) {
      moved.current = true;
    }
    setAnnouncement(
      count === 1
        ? format.monthYear(next)
        : `${format.monthYear(next)} – ${format.monthYear(next + count - 1)}`,
    );
  };
  const canGoBack =
    !disabled && (week ? weekFirst - 1 : lastDayOf(start - 1)) >= minDay;
  const canGoOn =
    !disabled && (week ? weekFirst + 7 : firstDayOf(start + count)) <= maxDay;
  const pointer = useGridPointer(
    (direction) => {
      if (direction < 0 ? canGoBack : canGoOn) {
        page(direction);
      }
    },
    () => setHovered(null),
  );

  const days: DayProps = {
    format,
    range,
    now,
    active,
    shown,
    isOutOfBounds: (day) => disabled || day < minDay || day > maxDay,
    isUnavailable: unavailable,
    isBeyondRange: (day) => anchor !== null && (day < lowest || day > highest),
    isSelectable: selectable,
    isMarked: (day) => isDateMarked?.(isoOfDay(day)) ?? false,
    markLabel,
    onPress: (day) => {
      if (pointer.swallowClick()) {
        return;
      }
      focusDay(day);
      if (selectable(day)) {
        onSelect(day);
      }
    },
    onFocusDay: (day) => {
      if (day !== focused) {
        focusDay(day);
      }
    },
    onHover: anchor === null ? undefined : setHovered,
    pressed: pointer.pressed,
    onPressStart: pointer.press,
  };

  return (
    <fieldset
      ref={root}
      aria-label={ariaLabel}
      {...stylex.props(
        s.root,
        fill && s.rootFill,
        pending && s.pending,
        xstyle,
      )}
    >
      <div {...stylex.props(s.months)}>
        {week && (
          <div {...stylex.props(s.month, fill && s.monthFill)}>
            <CalendarHeader
              titleId={`${titleId}-0`}
              title={format.range(weekFirst, weekFirst + 6)}
              previous={{
                label: "Previous week",
                disabled: !canGoBack,
                onPress: () => page(-1),
              }}
              next={{
                label: "Next week",
                disabled: !canGoOn,
                onPress: () => page(1),
              }}
            />
            <WeekGrid
              first={weekFirst}
              titleId={`${titleId}-0`}
              gridEvents={{ ...pointer.handlers, onKeyDown }}
              {...days}
            />
          </div>
        )}
        {Array.from({ length: week ? 0 : count }, (_, index) => {
          const month = start + index;
          return (
            <div key={month} {...stylex.props(s.month, fill && s.monthFill)}>
              <CalendarHeader
                titleId={`${titleId}-${index}`}
                title={format.monthYear(month)}
                previous={
                  index === 0
                    ? {
                        label: "Previous month",
                        disabled: !canGoBack,
                        onPress: () => page(-1),
                      }
                    : null
                }
                next={
                  index === count - 1
                    ? {
                        label: "Next month",
                        disabled: !canGoOn,
                        onPress: () => page(1),
                      }
                    : null
                }
              />
              <MonthGrid
                month={month}
                titleId={`${titleId}-${index}`}
                weekStart={weekStart}
                gridEvents={{ ...pointer.handlers, onKeyDown }}
                {...days}
              />
            </div>
          );
        })}
      </div>
      <span aria-live="polite" {...stylex.props(calendarParts.hidden)}>
        {announcement}
      </span>
    </fieldset>
  );
}

/** What every date of a grid needs from its calendar. */
interface DayProps {
  format: DateFormatting;
  range: boolean;
  /** Today, once known. */
  now: Day | null;
  active: Day;
  shown: { start: Day; end: Day } | null;
  isOutOfBounds: (day: Day) => boolean;
  isUnavailable: (day: Day) => boolean;
  isBeyondRange: (day: Day) => boolean;
  isSelectable: (day: Day) => boolean;
  isMarked: (day: Day) => boolean;
  markLabel: string;
  onPress: (day: Day) => void;
  onFocusDay: (day: Day) => void;
  onHover: ((day: Day) => void) | undefined;
  pressed: Day | null;
  onPressStart: (day: Day) => void;
}

interface MonthGridProps extends DayProps {
  month: Month;
  titleId: string;
  weekStart: Weekday;
  gridEvents: GridEvents;
}

const weeks = [0, 1, 2, 3, 4, 5] as const;
const columns = [0, 1, 2, 3, 4, 5, 6] as const;

function MonthGrid({
  month,
  titleId,
  weekStart,
  gridEvents,
  ...days
}: MonthGridProps) {
  const { format, range } = days;
  const first = firstDayOf(month);
  const last = lastDayOf(month);
  const gridStart = first - ((weekdayOf(first) - weekStart + 7) % 7);
  return (
    <table
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- the WAI-ARIA date grid is a table exposed as a grid
      role="grid"
      aria-labelledby={titleId}
      aria-multiselectable={range || undefined}
      {...gridEvents}
      {...stylex.props(s.grid)}
    >
      <thead>
        <tr>
          {columns.map((column) => {
            const weekday = toWeekday(weekStart + column);
            return (
              <th
                key={column}
                scope="col"
                aria-label={format.weekday(weekday, "long")}
                {...stylex.props(s.weekday)}
              >
                {format.weekday(weekday, "short")}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week) => (
          <tr key={week}>
            {columns.map((column) => {
              const day = gridStart + week * 7 + column;
              if (day < first || day > last) {
                return <td key={column} {...stylex.props(s.cell)} />;
              }
              return (
                <DayCell
                  key={column}
                  day={day}
                  opensBand={column === 0 || day === first}
                  closesBand={column === 6 || day === last}
                  {...days}
                />
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

interface WeekGridProps extends DayProps {
  /** The week's first date. */
  first: Day;
  titleId: string;
  gridEvents: GridEvents;
}

/**
 * One week as a grid of a single row: each date a pill with its weekday
 * over its number, so the row needs no column headers.
 */
function WeekGrid({ first, titleId, gridEvents, ...days }: WeekGridProps) {
  return (
    <table
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- the WAI-ARIA date grid is a table exposed as a grid
      role="grid"
      aria-labelledby={titleId}
      {...gridEvents}
      {...stylex.props(s.grid, s.weekGrid)}
    >
      <tbody>
        <tr>
          {columns.map((column) => (
            <DayCell
              key={column}
              day={first + column}
              pill
              opensBand={column === 0}
              closesBand={column === 6}
              {...days}
            />
          ))}
        </tr>
      </tbody>
    </table>
  );
}

interface DayCellProps extends DayProps {
  day: Day;
  /** Draws the weekday over the date, for the week layout. */
  pill?: boolean;
  /** A range's band is rounded at this cell's start: its row or month begins. */
  opensBand: boolean;
  /** A range's band is rounded at this cell's end. */
  closesBand: boolean;
}

/** One date of a grid: its cell, and the button inside it. */
function DayCell({
  day,
  pill = false,
  opensBand,
  closesBand,
  format,
  now,
  active,
  shown,
  isOutOfBounds,
  isUnavailable,
  isBeyondRange,
  isSelectable,
  isMarked,
  markLabel,
  onPress,
  onFocusDay,
  onHover,
  pressed,
  onPressStart,
}: DayCellProps) {
  const spans = shown !== null && shown.start !== shown.end;
  const outOfBounds = isOutOfBounds(day);
  const unavailable = !outOfBounds && isUnavailable(day);
  const beyond = !outOfBounds && !unavailable && isBeyondRange(day);
  const live = !outOfBounds && !unavailable && !beyond;
  const inShown = shown !== null && day >= shown.start && day <= shown.end;
  const end = inShown && (day === shown.start || day === shown.end);
  // A date drawn solid: an end of the range, or the one date.
  const solid = end || (inShown && !spans);
  const marked = isMarked(day);
  const label = [format.fullDate(day), marked ? markLabel : null]
    .filter(Boolean)
    .join(", ");
  return (
    <td
      // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- a td is a gridcell only inside a grid; saying so keeps every browser and test query in step
      role="gridcell"
      aria-selected={inShown || undefined}
      aria-disabled={!isSelectable(day) || undefined}
      {...stylex.props(
        s.cell,
        pill && s.cellPill,
        spans && inShown && (outOfBounds ? s.bandMuted : s.band),
        spans && inShown && (day === shown.start || opensBand) && s.bandStart,
        spans && inShown && (day === shown.end || closesBand) && s.bandEnd,
      )}
    >
      <button
        type="button"
        data-day={isoOfDay(day)}
        tabIndex={day === active ? 0 : -1}
        disabled={outOfBounds}
        // A pill draws "Sun 10", which is not part of "Sunday, May 10, 2026",
        // so it takes its name from hidden text in place of a label.
        aria-label={pill ? undefined : label}
        aria-current={day === now ? "date" : undefined}
        aria-disabled={
          (unavailable || beyond) && !outOfBounds ? true : undefined
        }
        onClick={() => onPress(day)}
        onFocus={() => onFocusDay(day)}
        onPointerEnter={onHover && (() => onHover(day))}
        onPointerDown={() => onPressStart(day)}
        {...stylex.props(
          s.day,
          pill && s.dayPill,
          live && s.dayLive,
          inShown && !end && !outOfBounds && s.dayInRange,
          solid && (outOfBounds ? s.daySelectedMuted : s.daySelected),
          day === now && !solid && s.today,
          pressed === day &&
            live &&
            (solid
              ? s.daySelectedPressed
              : inShown
                ? s.dayInRangePressed
                : s.dayPressed),
          unavailable && s.unavailable,
          (outOfBounds || beyond) && s.dayDisabled,
          focus.ring,
        )}
      >
        {pill ? (
          <>
            <span {...stylex.props(visuallyHidden.text)}>{label}</span>
            <span
              aria-hidden="true"
              {...stylex.props(
                s.pillWeekday,
                (solid || !live) && s.pillWeekdayInherit,
              )}
            >
              {format.weekday(weekdayOf(day), "short")}
            </span>
            <span aria-hidden="true">{format.dayNumber(day)}</span>
          </>
        ) : (
          format.dayNumber(day)
        )}
        {marked && (
          <span
            aria-hidden="true"
            {...stylex.props(s.mark, solid && !outOfBounds && s.markOnSolid)}
          />
        )}
      </button>
    </td>
  );
}

const noSubscription = () => () => {};
const unknown = () => null;

/**
 * Today, as a day, for the calendars, or null where it is not known yet. A
 * server cannot know the person's today, and the render that hydrates its
 * page must match it, so both see null; React renders again with today as
 * soon as the page has hydrated. A calendar that mounts in the browser, as
 * in a client-only app or a picker opened later, knows today from its first
 * render.
 */
export function useToday(): Day | null {
  return parseDay(useSyncExternalStore(noSubscription, today, unknown));
}

/** Events a calendar's grid listens to. */
export interface GridEvents {
  onKeyDown: (event: KeyboardEvent<HTMLTableElement>) => void;
  onPointerDown: (event: PointerEvent<HTMLTableElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLTableElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLTableElement>) => void;
  onPointerCancel: () => void;
  onPointerLeave: () => void;
}

/**
 * Pointer handling a calendar's grid shares with MonthCalendar's.
 *
 * A press shows on the cell the moment it starts, from state rather than
 * `:active`, which touch browsers delay or skip. Moving the pointer away
 * lets go of it.
 *
 * A horizontal swipe by touch or pen pages the grid: toward the start of the
 * line for the next page, as a page turns. The grid lets the browser scroll
 * vertically and handles horizontal movement itself. The tap that ends a
 * swipe must not also choose a date, so `swallowClick` reports it.
 */
export function useGridPointer(
  onSwipe: (direction: -1 | 1) => void,
  onLeave?: () => void,
) {
  const from = useRef<{ x: number; y: number; id: number } | null>(null);
  const swiped = useRef(false);
  const [pressed, setPressed] = useState<number | null>(null);
  const handlers: Omit<GridEvents, "onKeyDown"> = {
    onPointerDown: (event) => {
      swiped.current = false;
      from.current = {
        x: event.clientX,
        y: event.clientY,
        id: event.pointerId,
      };
    },
    onPointerMove: (event) => {
      const start = from.current;
      if (start === null || pressed === null) {
        return;
      }
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) {
        setPressed(null);
      }
    },
    onPointerUp: (event) => {
      setPressed(null);
      const start = from.current;
      from.current = null;
      if (event.pointerType === "mouse") {
        return;
      }
      if (start === null || start.id !== event.pointerId) {
        return;
      }
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) {
        return;
      }
      swiped.current = true;
      const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
      onSwipe(dx < 0 !== rtl ? 1 : -1);
    },
    onPointerCancel: () => {
      from.current = null;
      setPressed(null);
    },
    onPointerLeave: () => {
      setPressed(null);
      onLeave?.();
    },
  };
  return {
    handlers,
    /** The cell being pressed: a day or a month. */
    pressed,
    /** Call from a cell's pointerdown. */
    press: (key: number) => setPressed(key),
    swallowClick: () => {
      const was = swiped.current;
      swiped.current = false;
      return was;
    },
  };
}

interface Step {
  label: string;
  disabled: boolean;
  onPress: () => void;
}

/**
 * The row above a calendar grid: its title, which names the grid, between the
 * buttons that page back and on. Shared with MonthCalendar.
 */
export function CalendarHeader({
  titleId,
  title,
  previous,
  next,
}: {
  titleId: string;
  title: ReactNode;
  previous: Step | null;
  next: Step | null;
}) {
  const button = (step: Step | null, icon: typeof iconChevronLeft) =>
    step === null ? (
      <span {...stylex.props(s.navSpacer)} />
    ) : (
      <IconButton
        label={step.label}
        icon={icon}
        size="sm"
        disabled={step.disabled}
        onClick={step.onPress}
      />
    );
  return (
    <div {...stylex.props(s.header)}>
      {button(previous, iconChevronLeft)}
      <h2 id={titleId} {...stylex.props(s.title)}>
        {title}
      </h2>
      {button(next, iconChevronRight)}
    </div>
  );
}

export const calendarParts = stylex.create({
  hidden: {
    position: "absolute",
    width: 1,
    height: 1,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
  },
});

// A pill's height: its padding, the weekday, the date and the mark's row.
const pillHeight = 56;

const s = stylex.create({
  root: {
    position: "relative",
    minWidth: 0,
    margin: 0,
    padding: 0,
    borderWidth: 0,
    display: "inline-flex",
    flexDirection: "column",
    maxWidth: "100%",
    color: color.textPrimary,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTouchCallout: "none",
  },
  rootFill: { display: "flex", width: "100%" },
  // Drawn hidden, at its full size, until it knows which month to show.
  pending: { visibility: "hidden" },
  months: {
    display: "flex",
    flexWrap: "wrap",
    columnGap: 24,
    rowGap: 16,
  },
  month: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    width: `calc(7 * ${size.controlLg})`,
    maxWidth: "100%",
  },
  monthFill: { flexGrow: 1, flexBasis: `calc(7 * ${size.controlLg})` },
  header: {
    display: "grid",
    gridTemplateColumns: `${size.controlSm} minmax(0, 1fr) ${size.controlSm}`,
    alignItems: "center",
    gap: 4,
  },
  navSpacer: { width: size.controlSm, height: size.controlSm },
  // Padded clear of the focus ring, for a title that is a button.
  title: {
    margin: -4,
    padding: 4,
    overflow: "hidden",
    textAlign: "center",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    fontWeight: 600,
  },
  grid: {
    width: "100%",
    tableLayout: "fixed",
    borderCollapse: "separate",
    borderSpacing: "0 2px",
    marginBlock: -2,
    touchAction: "pan-y pinch-zoom",
  },
  weekGrid: { borderSpacing: 0, marginBlock: 0 },
  weekday: {
    height: 28,
    padding: 0,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
    textAlign: "center",
  },
  cell: { padding: 0, height: size.controlLg },
  // Pills stand apart by a hair, as separate days rather than a band.
  cellPill: { height: pillHeight, paddingInline: 1 },
  // A range is a band behind its dates, rounded where it starts and ends and
  // where it wraps from one week to the next.
  band: { backgroundColor: color.accentSubtle },
  bandMuted: { backgroundColor: color.surfaceSunken },
  bandStart: {
    borderStartStartRadius: radius.control,
    borderEndStartRadius: radius.control,
  },
  bandEnd: {
    borderStartEndRadius: radius.control,
    borderEndEndRadius: radius.control,
  },
  day: {
    position: "relative",
    display: "grid",
    placeItems: "center",
    width: "100%",
    height: size.controlLg,
    padding: 0,
    borderWidth: 0,
    borderRadius: radius.control,
    backgroundColor: "transparent",
    color: color.textPrimary,
    fontFamily: "inherit",
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    fontVariantNumeric: "tabular-nums",
    cursor: "default",
    userSelect: "none",
    touchAction: "manipulation",
    WebkitTapHighlightColor: "transparent",
    transitionProperty: "background-color, color",
    transitionDuration: {
      default: motion.fast,
      [media.reducedMotion]: "0s",
    },
  },
  // The weekday over the date, clear of the mark below it, at the same place
  // in every pill whether it is marked or not.
  dayPill: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 2,
    height: pillHeight,
    paddingTop: 6,
  },
  pillWeekday: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
  },
  pillWeekdayInherit: { color: "inherit" },
  // A press shows at once, under a finger too; hover only with a pointer
  // that can hover, so a tap never leaves a stuck highlight.
  dayLive: {
    cursor: "pointer",
    backgroundColor: {
      default: "transparent",
      ":active": color.surfaceSelected,
      [media.hover]: {
        default: "transparent",
        ":hover": color.surfaceHover,
        ":active": color.surfaceSelected,
      },
    },
  },
  dayInRange: {
    color: color.textPrimary,
    backgroundColor: {
      default: "transparent",
      ":active": color.accentSubtleHover,
      [media.hover]: {
        default: "transparent",
        ":hover": color.accentSubtleHover,
        ":active": color.accentSubtleHover,
      },
    },
  },
  daySelected: {
    color: color.accentOnSolid,
    fontWeight: 500,
    backgroundColor: {
      default: color.accentSolid,
      ":active": color.accentSolidHover,
      [media.hover]: {
        default: color.accentSolid,
        ":hover": color.accentSolidHover,
        ":active": color.accentSolidHover,
      },
    },
  },
  dayPressed: {
    backgroundColor: color.surfaceSelected,
    transitionDuration: "0s",
  },
  dayInRangePressed: {
    backgroundColor: color.accentSubtleHover,
    transitionDuration: "0s",
  },
  daySelectedPressed: {
    backgroundColor: color.accentSolidHover,
    transitionDuration: "0s",
  },
  // A selected date in a disabled calendar stays visible, without the accent.
  daySelectedMuted: { backgroundColor: color.surfaceSelected },
  today: { color: color.accentText, fontWeight: 600 },
  unavailable: {
    color: color.textDisabled,
    textDecorationLine: "line-through",
    cursor: "not-allowed",
  },
  dayDisabled: { color: color.textDisabled, cursor: "not-allowed" },
  mark: {
    position: "absolute",
    insetInline: 0,
    bottom: 4,
    width: 4,
    height: 4,
    marginInline: "auto",
    borderRadius: radius.pill,
    backgroundColor: color.textSecondary,
  },
  markOnSolid: { backgroundColor: color.accentOnSolid },
});
