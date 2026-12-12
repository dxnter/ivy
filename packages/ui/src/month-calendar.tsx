"use client";

import * as stylex from "@stylexjs/stylex";
import { useContext, useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, ReactElement } from "react";

import { Button } from "./button.tsx";
import { CalendarPopover } from "./calendar-popover.tsx";
import type { PickerPresentation } from "./calendar-popover.tsx";
import {
  CalendarFill,
  CalendarHeader,
  calendarParts,
  useGridPointer,
  useToday,
} from "./calendar.tsx";
import { control } from "./control.ts";
import {
  clamp,
  dateFormatting,
  isoOfMonth,
  monthOf,
  parseMonth,
  yearOf,
} from "./dates.ts";
import type { IsoMonth, Month } from "./dates.ts";
import { focus } from "./focus.ts";
import { iconChevronDown, iconChevronUp } from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { motion, color, radius, size, text } from "./tokens.stylex.ts";
import { useControlled } from "./use-controlled.ts";

// A year of months for jumping through history: a 3 by 4 grid under the year,
// stepped a year at a time. Keyboard follows the grid pattern: arrow keys move
// by month and by row, crossing into the next or previous year; Page Up and
// Page Down move a year, ten with Shift; Home and End go to the ends of a row.
// The year heading is a button that swaps the months for a grid of every year
// in reach, so any month is two presses away however far back it is.

/** A month's annotation: a short line under its name, and a meter. */
export interface MonthDescription {
  /**
   * A few words under the month's name, such as "23 entries". It is added
   * to the month's accessible name, so it should make sense read aloud.
   */
  label: string;
  /**
   * A bar under the label, from 0 to 1, such as the month's share of the
   * busiest month. Drawn only; say the amount in `label`.
   */
  meter?: number;
}

export interface MonthCalendarProps {
  /** The chosen month, as `"2026-12"`. Pass `null` for none. */
  value?: IsoMonth | null;
  defaultValue?: IsoMonth | null;
  onValueChange?: (value: IsoMonth) => void;
  /**
   * The year shown. Pass it with `onYearChange` to control paging; leave it
   * out and the grid opens on the year of its value, or of today.
   */
  year?: number;
  /**
   * The year shown at first, when paging is not controlled. A server cannot
   * know the person's today, so on a page rendered there a grid with no
   * value and no year stays hidden until it runs in the browser; give it a
   * year to draw it from the first paint.
   */
  defaultYear?: number;
  onYearChange?: (year: number) => void;
  /** The earliest month that can be chosen or reached, as `"2020-01"`. */
  min?: IsoMonth;
  /** The latest month that can be chosen or reached. */
  max?: IsoMonth;
  /**
   * Months that can be reached but not chosen, such as months with nothing
   * in them. They are drawn muted and announced as unavailable.
   */
  isMonthUnavailable?: (month: IsoMonth) => boolean;
  /**
   * Annotates a month with a short line and a meter, such as how many
   * entries it holds. Return nothing for a month with no annotation. Every
   * month grows taller to make room once this is given.
   */
  describeMonth?: (month: IsoMonth) => MonthDescription | null | undefined;
  /**
   * Fills its container's width, as in a sheet or a dialog, the months
   * growing wider. A picker's sheet sets it for its calendar.
   */
  fill?: boolean;
  /** A BCP 47 tag for month names. Defaults to the runtime's. */
  locale?: string;
  /** Nothing can be focused or chosen, and the grid is drawn muted. */
  disabled?: boolean;
  /** Months can be focused and read, but not chosen. */
  readOnly?: boolean;
  /** Focuses the focused month on mount. */
  autoFocus?: boolean;
  /** Names the grid's group for assistive technology. */
  "aria-label"?: string;
  xstyle?: stylex.StyleXStyles;
}

const rows = [0, 1, 2, 3] as const;
const columns = [0, 1, 2] as const;

/** A year's months in a grid, for choosing a month. */
export function MonthCalendar({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  year: yearProp,
  defaultYear,
  onYearChange,
  min,
  max,
  isMonthUnavailable,
  describeMonth,
  fill: fillProp,
  locale,
  disabled = false,
  readOnly = false,
  autoFocus = false,
  "aria-label": ariaLabel,
  xstyle,
}: MonthCalendarProps) {
  const format = dateFormatting(locale);
  const minMonth = parseMonth(min) ?? Number.NEGATIVE_INFINITY;
  const maxMonth = parseMonth(max) ?? Number.POSITIVE_INFINITY;
  const bound = (month: Month) => clamp(month, minMonth, maxMonth);
  // With no value and no year to open on, the grid opens on today's year.
  // On a server, and while hydrating, today is not known yet: the grid draws
  // a stand-in year, hidden, and settles on today's year once it runs in the
  // browser. Until the person pages, it follows today.
  const now = useToday();
  const current = now === null ? null : monthOf(now);
  const home = current === null ? null : bound(current);

  const [value, setValue] = useControlled(
    valueProp === undefined ? undefined : parseMonth(valueProp),
    parseMonth(defaultValue),
  );
  const [ownFocused, setFocused] = useState<Month | null>(() =>
    value === null ? null : bound(value),
  );
  const [ownYear, setOwnYear] = useControlled<number | null>(
    yearProp,
    defaultYear ?? (ownFocused === null ? null : yearOf(ownFocused)),
  );
  const pending = ownYear === null && home === null;
  const year = ownYear ?? yearOf(home ?? bound(1970 * 12));
  const focused = ownFocused ?? home ?? bound(year * 12);
  const setYear = (next: number) => {
    if (next === year) {
      return;
    }
    setOwnYear(next);
    onYearChange?.(next);
  };
  const active =
    yearOf(focused) === year
      ? focused
      : bound(year * 12 + focused - yearOf(focused) * 12);

  // The years in reach: from min to max, or twenty years past the shown
  // year and this one on a side with no bound.
  const thisYear = current === null ? null : yearOf(current);
  const firstYear = Number.isFinite(minMonth)
    ? yearOf(minMonth)
    : Math.min(year, thisYear ?? year) - 20;
  const lastYear = Number.isFinite(maxMonth)
    ? yearOf(maxMonth)
    : Math.max(year, thisYear ?? year) + 20;
  const [choosingYear, setChoosingYear] = useState(false);
  const [yearFocus, setYearFocus] = useState(year);

  const [announcement, setAnnouncement] = useState("");
  const root = useRef<HTMLFieldSetElement>(null);
  const moved = useRef(autoFocus);
  const titleId = useId();
  const yearsId = useId();
  const yearHintId = useId();

  // oxlint-disable-next-line @nkzw/require-use-effect-arguments -- after every render, focus follows a keyboard move once the grid has drawn its target
  useEffect(() => {
    if (!moved.current) {
      return;
    }
    moved.current = false;
    root.current
      ?.querySelector<HTMLElement>(
        choosingYear
          ? `[data-year="${yearFocus}"]`
          : `[data-month="${isoOfMonth(active)}"]`,
      )
      ?.focus();
  });

  const unavailable = (month: Month) =>
    isMonthUnavailable?.(isoOfMonth(month)) ?? false;
  const outOfBounds = (month: Month) =>
    disabled || month < minMonth || month > maxMonth;
  const selectable = (month: Month) =>
    !readOnly && !outOfBounds(month) && !unavailable(month);

  const moveTo = (month: Month) => {
    const next = bound(month);
    setFocused(next);
    setYear(yearOf(next));
    moved.current = true;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const column = (active - year * 12) % 3;
    let next: Month;
    switch (event.key) {
      case "ArrowLeft":
        next = active + (rtl ? 1 : -1);
        break;
      case "ArrowRight":
        next = active + (rtl ? -1 : 1);
        break;
      case "ArrowUp":
        next = active - 3;
        break;
      case "ArrowDown":
        next = active + 3;
        break;
      case "PageUp":
        next = active - (event.shiftKey ? 120 : 12);
        break;
      case "PageDown":
        next = active + (event.shiftKey ? 120 : 12);
        break;
      case "Home":
        next = active - column;
        break;
      case "End":
        next = active - column + 2;
        break;
      default:
        return;
    }
    event.preventDefault();
    moveTo(next);
  };

  const page = (direction: -1 | 1) => {
    const next = year + direction;
    setYear(next);
    setFocused(bound(active + direction * 12));
    setAnnouncement(format.year(next));
    if (direction < 0 ? next * 12 - 1 < minMonth : next * 12 + 12 > maxMonth) {
      moved.current = true;
    }
  };
  const canGoBack = !disabled && year * 12 - 1 >= minMonth;
  const canGoOn = !disabled && year * 12 + 12 <= maxMonth;
  const pointer = useGridPointer((direction) => {
    if (direction < 0 ? canGoBack : canGoOn) {
      page(direction);
    }
  });
  const inSheet = useContext(CalendarFill);
  const fill = fillProp ?? inSheet;
  const annotated = describeMonth !== undefined;

  const openYears = () => {
    setYearFocus(clamp(year, firstYear, lastYear));
    setChoosingYear(true);
    moved.current = true;
  };
  // Back to the months, with focus on the month the grid left from.
  const closeYears = () => {
    setChoosingYear(false);
    moved.current = true;
  };
  const chooseYear = (chosen: number) => {
    const next = bound(chosen * 12 + (active - year * 12));
    setFocused(next);
    setYear(yearOf(next));
    closeYears();
  };

  const onYearKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const column = (yearFocus - firstYear) % 3;
    let next: number;
    switch (event.key) {
      case "ArrowLeft":
        next = yearFocus + (rtl ? 1 : -1);
        break;
      case "ArrowRight":
        next = yearFocus + (rtl ? -1 : 1);
        break;
      case "ArrowUp":
        next = yearFocus - 3;
        break;
      case "ArrowDown":
        next = yearFocus + 3;
        break;
      case "Home":
        next = yearFocus - column;
        break;
      case "End":
        next = yearFocus - column + 2;
        break;
      case "Escape":
        // Back to the months, without closing a popover around them.
        event.preventDefault();
        event.stopPropagation();
        closeYears();
        return;
      default:
        return;
    }
    event.preventDefault();
    setYearFocus(clamp(next, firstYear, lastYear));
    moved.current = true;
  };

  const yearRows: Array<Array<number>> = [];
  for (let first = firstYear; first <= lastYear; first += 3) {
    yearRows.push(
      [first, first + 1, first + 2].filter((value) => value <= lastYear),
    );
  }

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
      <CalendarHeader
        titleId={titleId}
        title={
          <Button
            variant="ghost"
            size="sm"
            disabled={disabled}
            aria-expanded={choosingYear}
            aria-controls={choosingYear ? yearsId : undefined}
            aria-describedby={yearHintId}
            onClick={choosingYear ? closeYears : openYears}
            xstyle={s.yearButton}
          >
            {format.year(year)}
            <Icon
              icon={choosingYear ? iconChevronUp : iconChevronDown}
              size="sm"
            />
          </Button>
        }
        previous={
          choosingYear
            ? null
            : {
                label: "Previous year",
                disabled: !canGoBack,
                onPress: () => page(-1),
              }
        }
        next={
          choosingYear
            ? null
            : {
                label: "Next year",
                disabled: !canGoOn,
                onPress: () => page(1),
              }
        }
      />
      <span id={yearHintId} hidden>
        Choose a year
      </span>
      {choosingYear ? (
        <div {...stylex.props(s.years, annotated && s.yearsTall)}>
          <table
            id={yearsId}
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- the WAI-ARIA grid pattern on a table
            role="grid"
            aria-label="Years"
            onKeyDown={onYearKeyDown}
            {...stylex.props(s.yearGrid)}
          >
            <tbody>
              {yearRows.map((row) => (
                <tr key={row[0]}>
                  {row.map((value) => {
                    const shown = value === year;
                    return (
                      <td
                        key={value}
                        // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- a td is a gridcell only inside a grid; saying so keeps every browser and test query in step
                        role="gridcell"
                        aria-selected={shown || undefined}
                        {...stylex.props(s.cell)}
                      >
                        <button
                          type="button"
                          data-year={value}
                          tabIndex={value === yearFocus ? 0 : -1}
                          aria-current={value === thisYear ? "date" : undefined}
                          onClick={() => chooseYear(value)}
                          onFocus={() => {
                            if (value !== yearFocus) {
                              setYearFocus(value);
                            }
                          }}
                          {...stylex.props(
                            s.month,
                            s.live,
                            value === thisYear && !shown && s.current,
                            shown && s.chosen,
                            focus.ring,
                          )}
                        >
                          {format.year(value)}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <table
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- the WAI-ARIA grid pattern on a table
          role="grid"
          aria-labelledby={titleId}
          onKeyDown={onKeyDown}
          {...pointer.handlers}
          {...stylex.props(s.grid)}
        >
          <tbody>
            {rows.map((row) => (
              <tr key={row}>
                {columns.map((column) => {
                  const month = year * 12 + row * 3 + column;
                  const off = outOfBounds(month);
                  const muted = !off && unavailable(month);
                  const chosen = month === value;
                  const description = describeMonth?.(isoOfMonth(month));
                  const meter = description?.meter;
                  return (
                    <td
                      key={column}
                      // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- a td is a gridcell only inside a grid; saying so keeps every browser and test query in step
                      role="gridcell"
                      aria-selected={chosen || undefined}
                      aria-disabled={!selectable(month) || undefined}
                      {...stylex.props(s.cell)}
                    >
                      <button
                        type="button"
                        data-month={isoOfMonth(month)}
                        tabIndex={month === active ? 0 : -1}
                        disabled={off}
                        // The name starts with the month as the cell shows
                        // it, so voice control finds "Dec" (WCAG 2.5.3);
                        // the year follows, and any note sits between.
                        aria-label={
                          description
                            ? `${format.monthName(month, "short")}, ${description.label}, ${format.year(year)}`
                            : `${format.monthName(month, "short")} ${format.year(year)}`
                        }
                        aria-current={month === current ? "date" : undefined}
                        aria-disabled={muted || undefined}
                        onClick={() => {
                          if (pointer.swallowClick()) {
                            return;
                          }
                          setFocused(month);
                          if (!selectable(month)) {
                            return;
                          }
                          setValue(month);
                          onValueChange?.(isoOfMonth(month));
                        }}
                        onFocus={() => {
                          if (month !== focused) {
                            setFocused(month);
                          }
                        }}
                        onPointerDown={() => pointer.press(month)}
                        {...stylex.props(
                          s.month,
                          annotated && s.monthTall,
                          !off && !muted && s.live,
                          month === current && !chosen && s.current,
                          chosen && s.chosen,
                          pointer.pressed === month &&
                            !off &&
                            !muted &&
                            (chosen ? s.chosenPressed : s.pressed),
                          (off || muted) && s.muted,
                          focus.ring,
                        )}
                      >
                        {format.monthName(month, "short")}
                        {/* Keeps the name and the note two words in the
                            button's text; the grid does not draw it. */}
                        {description && " "}
                        {description && (
                          <span
                            {...stylex.props(
                              s.note,
                              chosen && s.noteOnSolid,
                              (off || muted) && s.muted,
                            )}
                          >
                            {description.label}
                          </span>
                        )}
                        {meter !== undefined && (
                          <span {...stylex.props(s.meter)}>
                            <span
                              {...stylex.props(
                                s.meterTrack,
                                chosen && s.meterTrackOnSolid,
                              )}
                            />
                            <span
                              {...stylex.props(
                                s.meterBar(
                                  `${Math.round(clamp(meter, 0, 1) * 100)}%`,
                                ),
                                chosen && s.meterBarOnSolid,
                                (off || muted) && s.meterBarMuted,
                              )}
                            />
                          </span>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <span aria-live="polite" {...stylex.props(calendarParts.hidden)}>
        {announcement}
      </span>
    </fieldset>
  );
}

export interface MonthPickerProps extends Omit<
  MonthCalendarProps,
  "autoFocus" | "fill" | "xstyle"
> {
  /**
   * The button that opens the grid. Defaults to a quiet button that shows
   * the chosen month with a chevron, such as "December 2026".
   */
  trigger?: ReactElement;
  /**
   * What the default trigger says before a month is chosen.
   * @default "Choose a month"
   */
  placeholder?: string;
  /**
   * The default trigger's size.
   * @default "md"
   */
  size?: "sm" | "md" | "lg";
  /** Shows the month but does not open, as a read-only `DatePicker` does. */
  readOnly?: boolean;
  /**
   * How the grid opens: `popover` below the trigger, `sheet` from the bottom
   * of the screen, or `auto`, a sheet on phones and a popover elsewhere.
   * @default "auto"
   */
  presentation?: PickerPresentation;
}

/**
 * A month chosen from a popover: a button that shows the month opens a
 * MonthCalendar, and choosing a month closes it and returns focus. A
 * read-only picker shows its month, stays focusable and does not open.
 */
export function MonthPicker({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  trigger,
  placeholder = "Choose a month",
  size: sizeName = "md",
  locale,
  disabled = false,
  readOnly = false,
  presentation = "auto",
  ...props
}: MonthPickerProps) {
  const [value, setValue] = useControlled(
    valueProp === undefined ? undefined : valueProp,
    defaultValue,
  );
  const [open, setOpen] = useState(false);
  const month = parseMonth(value);
  const format = dateFormatting(locale);
  return (
    <CalendarPopover
      open={open}
      onOpenChange={(next) => setOpen(next && !readOnly)}
      label="Choose a month"
      presentation={presentation}
      trigger={
        trigger ?? (
          <Button
            variant="ghost"
            size={sizeName}
            disabled={disabled}
            {...(readOnly && !disabled
              ? { xstyle: [control.readOnly, s.triggerReadOnly] }
              : {})}
          >
            {month === null ? placeholder : format.monthYear(month)}
            <Icon icon={iconChevronDown} size="sm" />
          </Button>
        )
      }
    >
      <MonthCalendar
        {...props}
        {...(locale === undefined ? {} : { locale })}
        disabled={disabled}
        value={value}
        onValueChange={(next) => {
          setValue(next);
          setOpen(false);
          onValueChange?.(next);
        }}
      />
    </CalendarPopover>
  );
}

const s = stylex.create({
  root: {
    position: "relative",
    minWidth: 0,
    margin: 0,
    padding: 0,
    borderWidth: 0,
    display: "inline-flex",
    flexDirection: "column",
    gap: 8,
    width: `calc(7 * ${size.controlLg})`,
    maxWidth: "100%",
    color: color.textPrimary,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTouchCallout: "none",
  },
  rootFill: { width: "100%" },
  // A read-only picker's button: the sunken box of a read-only control, still
  // under the pointer as a read-only DatePicker is.
  triggerReadOnly: {
    backgroundColor: {
      default: color.surfaceSunken,
      ":active": color.surfaceSunken,
      [media.hover]: {
        default: color.surfaceSunken,
        ":hover": color.surfaceSunken,
      },
    },
    color: {
      default: color.textSecondary,
      ":active": color.textSecondary,
      [media.hover]: {
        default: color.textSecondary,
        ":hover": color.textSecondary,
      },
    },
    transform: "none",
    cursor: "default",
  },
  // Drawn hidden, at its full size, until it knows which year to show.
  pending: { visibility: "hidden" },
  // The year heading, a quiet button the width of its text.
  yearButton: { maxWidth: "100%", fontWeight: 600 },
  // Spacing between months, with the outer spacing pulled back so the grid
  // lines up with the header.
  grid: {
    width: "calc(100% + 8px)",
    margin: -4,
    tableLayout: "fixed",
    borderCollapse: "separate",
    borderSpacing: 4,
    touchAction: "pan-y pinch-zoom",
  },
  // The years scroll in the space the months take, so the calendar keeps its
  // height; the outer spacing is pulled back as for the months.
  years: {
    boxSizing: "border-box",
    width: "calc(100% + 8px)",
    height: `calc(4 * ${size.controlLg} + 20px)`,
    margin: -4,
    overflowY: "auto",
    overscrollBehavior: "contain",
    scrollbarWidth: "thin",
  },
  yearsTall: { height: `calc(4 * ${size.controlLg} + 100px)` },
  yearGrid: {
    width: "100%",
    tableLayout: "fixed",
    borderCollapse: "separate",
    borderSpacing: 4,
  },
  cell: { padding: 0 },
  month: {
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
  // A month with a description: its name, a line under it and a meter,
  // 20px taller than a plain month.
  monthTall: {
    height: `calc(${size.controlLg} + 20px)`,
    alignContent: "center",
    rowGap: 2,
  },
  note: {
    maxWidth: "calc(100% - 8px)",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 400,
    color: color.textMuted,
  },
  noteOnSolid: { color: color.accentOnSolid },
  meter: {
    position: "relative",
    width: 32,
    height: 3,
    marginBlockStart: 2,
    overflow: "hidden",
    borderRadius: radius.pill,
  },
  meterTrack: {
    position: "absolute",
    inset: 0,
    backgroundColor: color.surfaceSelected,
  },
  meterTrackOnSolid: { backgroundColor: color.accentOnSolid, opacity: 0.3 },
  meterBar: (width: string) => ({
    position: "absolute",
    insetBlock: 0,
    insetInlineStart: 0,
    width,
    borderRadius: radius.pill,
    backgroundColor: color.accentSolid,
  }),
  meterBarOnSolid: { backgroundColor: color.accentOnSolid },
  meterBarMuted: { backgroundColor: color.textDisabled },
  live: {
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
  current: { color: color.accentText, fontWeight: 600 },
  chosen: {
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
  pressed: { backgroundColor: color.surfaceSelected, transitionDuration: "0s" },
  chosenPressed: {
    backgroundColor: color.accentSolidHover,
    transitionDuration: "0s",
  },
  muted: { color: color.textDisabled, cursor: "not-allowed" },
});
