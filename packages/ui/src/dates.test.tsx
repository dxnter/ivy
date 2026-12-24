import * as stylex from "@stylexjs/stylex";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { hydrateRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Calendar, CalendarFill, RangeCalendar } from "./calendar.tsx";
import { control } from "./control.ts";
import { DatePicker, DateRangePicker } from "./date-picker.tsx";
import {
  addMonths,
  dateFormatting,
  dayOf,
  instantFormatting,
  isoOfDay,
  parseDay,
  parseInstant,
  parseMonth,
  today,
  weekdayOf,
  weekStartOf,
} from "./dates.ts";
import { Field } from "./field.tsx";
import { MonthCalendar, MonthPicker } from "./month-calendar.tsx";
import { RelativeDate } from "./relative-date.tsx";

// Every date here is invented. The clock is held at noon on 2026-12-10, a
// Thursday, so "today" is the same on every run.

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 10, 12));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const locale = "en-US";
const grid = (name: string) => screen.getByRole("grid", { name });
const day = (name: string) => screen.getByRole("button", { name });
// A week pill takes its name from hidden text, in place of a label.
const focused = () =>
  document.activeElement?.getAttribute("aria-label") ??
  document.activeElement?.firstElementChild?.textContent;
// What a pill draws, without the hidden text that names it.
const drawn = (element: Element | null | undefined) =>
  [...(element?.querySelectorAll('[aria-hidden="true"]') ?? [])]
    .map((part) => part.textContent)
    .join("");
const press = (key: string, init: Partial<KeyboardEventInit> = {}) =>
  fireEvent.keyDown(document.activeElement as Element, { key, ...init });
const cellOf = (name: string) => day(name).closest("td") as HTMLElement;
// Tries every way a person opens a picker, then lets the popover settle.
const tryToOpen = async (element: HTMLElement) => {
  fireEvent.click(element);
  fireEvent.keyDown(element, { key: "Enter" });
  fireEvent.keyDown(element, { key: " " });
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
  });
};

describe("calendar dates", () => {
  it("round-trips ISO dates and rejects days that do not exist", () => {
    for (const iso of [
      "2026-12-10",
      "2024-02-29",
      "2000-02-29",
      "1999-12-31",
    ]) {
      expect(isoOfDay(parseDay(iso) as number)).toBe(iso);
    }
    for (const bad of [
      "2023-02-29",
      "1900-02-29",
      "2026-13-01",
      "2026-04-31",
    ]) {
      expect(parseDay(bad)).toBeNull();
    }
    expect(parseDay("10/12/2026")).toBeNull();
    expect(parseDay(undefined)).toBeNull();
    expect(parseMonth("2026-12")).toBe(2026 * 12 + 11);
    expect(parseMonth("2026-00")).toBeNull();
  });

  it("knows the weekday, and clamps a month step to the month's last day", () => {
    expect(weekdayOf(dayOf(2026, 12, 10))).toBe(4);
    expect(weekdayOf(dayOf(1970, 1, 1))).toBe(4);
    expect(weekdayOf(dayOf(1969, 12, 28))).toBe(0);
    expect(isoOfDay(addMonths(dayOf(2028, 1, 31), 1))).toBe("2028-02-29");
    expect(isoOfDay(addMonths(dayOf(2027, 1, 31), 1))).toBe("2027-02-28");
    expect(isoOfDay(addMonths(dayOf(2028, 2, 29), 12))).toBe("2029-02-28");
  });

  it("reads the first day of the week from the locale", () => {
    expect(weekStartOf("en-US")).toBe(0);
    expect(weekStartOf("en-GB")).toBe(1);
    expect(weekStartOf("ar-EG")).toBe(6);
    expect(weekStartOf("not a locale")).toBe(1);
  });

  it("writes a range with plain spaces, as every runtime does", () => {
    // ICU builds differ: Node puts thin spaces around the dash and browsers
    // do not, so a page rendered on a server would not match in the browser.
    const range = dateFormatting("en-US").range(
      dayOf(2026, 12, 4),
      dayOf(2026, 12, 10),
    );
    expect(range).toBe("Dec 4 – 10, 2026");
  });

  it("reports today in local time", () => {
    expect(today()).toBe("2026-12-10");
  });
});

describe("instants", () => {
  it("reads an ISO instant only with its offset", () => {
    expect(parseInstant("2026-12-10T14:32:00Z")).toBe(
      Date.UTC(2026, 11, 10, 14, 32),
    );
    expect(parseInstant("2026-12-10T15:32:00.250+01:00")).toBe(
      Date.UTC(2026, 11, 10, 14, 32, 0, 250),
    );
    expect(parseInstant("2026-12-10T14:32:00")).toBeNull();
    expect(parseInstant("2026-12-10")).toBeNull();
    expect(parseInstant("2026-13-10T14:32:00Z")).toBeNull();
    expect(parseInstant(undefined)).toBeNull();
  });

  it("says how long ago in elapsed time, up to a week", () => {
    const format = instantFormatting("en-US", "UTC");
    const now = Date.UTC(2026, 11, 10, 14, 0);
    const ago = (ms: number) => format.elapsed(now - ms, now);
    expect(ago(20_000)).toBe("Now");
    // A clock a few seconds behind still reads as now.
    expect(ago(-30_000)).toBe("Now");
    expect(ago(5 * 60_000)).toBe("5m ago");
    expect(ago(2 * 3_600_000 + 59 * 60_000)).toBe("2h ago");
    expect(ago(3 * 86_400_000)).toBe("3d ago");
    expect(ago(7 * 86_400_000)).toBeNull();
    expect(ago(-5 * 60_000)).toBeNull();
  });

  it("writes the date in a time zone, with the year when it is another", () => {
    const format = instantFormatting("en-US", "UTC");
    const now = Date.UTC(2026, 11, 10, 14, 0);
    expect(format.date(Date.UTC(2026, 10, 2, 9), now)).toBe("Nov 2");
    expect(format.date(Date.UTC(2025, 10, 2, 9), now)).toBe("Nov 2, 2025");
    expect(format.date(Date.UTC(2026, 10, 2, 9), null)).toBe("Nov 2, 2026");
    expect(format.full(Date.UTC(2026, 11, 10, 14, 32))).toBe(
      "Thursday, December 10, 2026 at 2:32 PM",
    );
    expect(
      instantFormatting("en-US", "America/New_York").date(
        Date.UTC(2026, 11, 10, 3),
        now,
      ),
    ).toBe("Dec 9");
  });
});

describe("Calendar", () => {
  it("is a grid named by its month heading, with weekday column headers", () => {
    render(<Calendar locale={locale} />);
    const month = grid("December 2026");
    expect(screen.getByRole("heading", { name: "December 2026" }).id).toBe(
      month.getAttribute("aria-labelledby"),
    );
    const headers = within(month).getAllByRole("columnheader");
    expect(headers.map((h) => h.getAttribute("aria-label"))).toEqual([
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ]);
    expect(headers[0]?.textContent).toBe("Sun");
  });

  it("starts the week where the locale does", () => {
    render(<Calendar locale="en-GB" />);
    const headers = within(grid("December 2026")).getAllByRole("columnheader");
    expect(headers[0]?.getAttribute("aria-label")).toBe("Monday");
    // December 2026 starts on a Tuesday: one blank before it on Monday.
    const firstWeek = within(grid("December 2026")).getAllByRole("row")[1];
    expect(firstWeek?.querySelectorAll("td")[1]?.textContent).toBe("1");
  });

  it("marks the selected date and today, with one tab stop", () => {
    render(<Calendar locale={locale} defaultValue="2026-12-04" />);
    expect(
      cellOf("Friday, December 4, 2026").getAttribute("aria-selected"),
    ).toBe("true");
    expect(
      day("Thursday, December 10, 2026").getAttribute("aria-current"),
    ).toBe("date");
    const stops = grid("December 2026").querySelectorAll('[tabindex="0"]');
    expect(stops).toHaveLength(1);
    expect(stops[0]?.getAttribute("aria-label")).toBe(
      "Friday, December 4, 2026",
    );
  });

  it("draws six weeks for every month, so paging never changes its height", () => {
    render(<Calendar locale={locale} defaultMonth="2026-02" />);
    expect(within(grid("February 2026")).getAllByRole("row")).toHaveLength(7);
  });

  it("moves by day and week with the arrow keys, across months", () => {
    render(<Calendar locale={locale} defaultValue="2026-12-31" autoFocus />);
    expect(focused()).toBe("Thursday, December 31, 2026");
    press("ArrowRight");
    expect(focused()).toBe("Friday, January 1, 2027");
    expect(grid("January 2027")).toBeTruthy();
    press("ArrowLeft");
    expect(focused()).toBe("Thursday, December 31, 2026");
    press("ArrowUp");
    expect(focused()).toBe("Thursday, December 24, 2026");
    press("ArrowDown");
    press("ArrowDown");
    expect(focused()).toBe("Thursday, January 7, 2027");
  });

  it("pages by month and, with Shift, by year, keeping the day where it can", () => {
    render(<Calendar locale={locale} defaultValue="2028-01-31" autoFocus />);
    press("PageDown");
    expect(focused()).toBe("Tuesday, February 29, 2028");
    press("PageUp");
    expect(focused()).toBe("Saturday, January 29, 2028");
    press("PageDown", { shiftKey: true });
    expect(focused()).toBe("Monday, January 29, 2029");
    press("PageDown");
    expect(focused()).toBe("Wednesday, February 28, 2029");
    expect(grid("February 2029")).toBeTruthy();
  });

  it("goes to the ends of the week with Home and End", () => {
    render(<Calendar locale={locale} defaultValue="2026-12-10" autoFocus />);
    press("Home");
    expect(focused()).toBe("Sunday, December 6, 2026");
    press("End");
    expect(focused()).toBe("Saturday, December 12, 2026");
  });

  it("draws February with 29 days in a leap year and 28 otherwise", () => {
    const { rerender } = render(<Calendar locale={locale} month="2028-02" />);
    expect(day("Tuesday, February 29, 2028")).toBeTruthy();
    rerender(<Calendar locale={locale} month="2027-02" />);
    expect(day("Sunday, February 28, 2027")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /February 29/ })).toBeNull();
  });

  it("chooses a date when pressed", () => {
    const onValueChange = vi.fn();
    render(<Calendar locale={locale} onValueChange={onValueChange} />);
    fireEvent.click(day("Tuesday, December 15, 2026"));
    expect(onValueChange).toHaveBeenCalledWith("2026-12-15");
    expect(
      cellOf("Tuesday, December 15, 2026").getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("keeps dates outside min and max out of reach", () => {
    const onValueChange = vi.fn();
    render(
      <Calendar
        locale={locale}
        min="2026-12-08"
        max="2026-12-20"
        defaultValue="2026-12-08"
        onValueChange={onValueChange}
        autoFocus
      />,
    );
    const early = day("Monday, December 7, 2026");
    expect((early as HTMLButtonElement).disabled).toBe(true);
    expect(
      cellOf("Monday, December 7, 2026").getAttribute("aria-disabled"),
    ).toBe("true");
    fireEvent.click(early);
    expect(onValueChange).not.toHaveBeenCalled();
    press("ArrowLeft");
    expect(focused()).toBe("Tuesday, December 8, 2026");
    press("PageDown");
    expect(focused()).toBe("Sunday, December 20, 2026");
    const previous = screen.getByRole("button", { name: "Previous month" });
    const next = screen.getByRole("button", { name: "Next month" });
    expect(previous.hasAttribute("disabled")).toBe(true);
    expect(next.hasAttribute("disabled")).toBe(true);
  });

  it("lets unavailable dates be reached but not chosen", () => {
    const onValueChange = vi.fn();
    render(
      <Calendar
        locale={locale}
        defaultValue="2026-12-11"
        isDateUnavailable={(date) => date === "2026-12-12"}
        onValueChange={onValueChange}
        autoFocus
      />,
    );
    press("ArrowRight");
    expect(focused()).toBe("Saturday, December 12, 2026");
    expect(
      day("Saturday, December 12, 2026").getAttribute("aria-disabled"),
    ).toBe("true");
    fireEvent.click(day("Saturday, December 12, 2026"));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("names marked dates with what the mark means", () => {
    render(
      <Calendar
        locale={locale}
        isDateMarked={(date) => date === "2026-12-03"}
        markLabel="Has entries"
      />,
    );
    expect(day("Thursday, December 3, 2026, Has entries")).toBeTruthy();
    expect(day("Friday, December 4, 2026")).toBeTruthy();
  });

  it("shows several months with one tab stop between them", () => {
    render(
      <Calendar
        locale={locale}
        visibleMonths={2}
        defaultValue="2026-12-31"
        autoFocus
      />,
    );
    expect(grid("December 2026")).toBeTruthy();
    expect(grid("January 2027")).toBeTruthy();
    expect(document.querySelectorAll('[data-day][tabindex="0"]')).toHaveLength(
      1,
    );
    press("ArrowRight");
    expect(focused()).toBe("Friday, January 1, 2027");
    expect(grid("December 2026")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Next month" })).toHaveLength(
      1,
    );
  });

  it("reports paging when the month is controlled", () => {
    const onMonthChange = vi.fn();
    render(
      <Calendar
        locale={locale}
        month="2026-12"
        onMonthChange={onMonthChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(onMonthChange).toHaveBeenCalledWith("2027-01");
    expect(grid("December 2026")).toBeTruthy();
  });

  it("pages with a horizontal swipe, and the swipe chooses nothing", () => {
    const onValueChange = vi.fn();
    render(<Calendar locale={locale} onValueChange={onValueChange} />);
    const target = day("Tuesday, December 15, 2026");
    fireEvent.pointerDown(target, {
      pointerType: "touch",
      pointerId: 1,
      clientX: 200,
      clientY: 100,
    });
    fireEvent.pointerUp(target, {
      pointerType: "touch",
      pointerId: 1,
      clientX: 120,
      clientY: 110,
    });
    fireEvent.click(target);
    expect(grid("January 2027")).toBeTruthy();
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe("Calendar, week layout", () => {
  it("draws the week of its value as one row of dates, named by its range", () => {
    render(
      <Calendar locale={locale} layout="week" defaultValue="2026-12-08" />,
    );
    const week = grid("Dec 6 – 12, 2026");
    expect(screen.getByRole("heading", { name: "Dec 6 – 12, 2026" }).id).toBe(
      week.getAttribute("aria-labelledby"),
    );
    expect(within(week).getAllByRole("row")).toHaveLength(1);
    const dates = within(week).getAllByRole("button");
    expect(dates.map(drawn)).toEqual([
      "Sun6",
      "Mon7",
      "Tue8",
      "Wed9",
      "Thu10",
      "Fri11",
      "Sat12",
    ]);
    expect(
      cellOf("Tuesday, December 8, 2026").getAttribute("aria-selected"),
    ).toBe("true");
    expect(
      day("Thursday, December 10, 2026").getAttribute("aria-current"),
    ).toBe("date");
    expect(week.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
  });

  it("opens on the first week of a month it is given, and on today's week without one", () => {
    const { unmount } = render(
      <Calendar locale={locale} layout="week" defaultMonth="2026-03" />,
    );
    expect(grid("Mar 1 – 7, 2026")).toBeTruthy();
    unmount();
    render(<Calendar locale={locale} layout="week" />);
    expect(grid("Dec 6 – 12, 2026")).toBeTruthy();
  });

  it("moves by day with the arrow keys, into the weeks on either side", () => {
    render(
      <Calendar
        locale={locale}
        layout="week"
        defaultValue="2026-12-12"
        autoFocus
      />,
    );
    press("ArrowRight");
    expect(focused()).toBe("Sunday, December 13, 2026");
    expect(grid("Dec 13 – 19, 2026")).toBeTruthy();
    press("ArrowLeft");
    expect(focused()).toBe("Saturday, December 12, 2026");
    expect(grid("Dec 6 – 12, 2026")).toBeTruthy();
    press("ArrowUp");
    expect(focused()).toBe("Saturday, December 5, 2026");
    press("Home");
    expect(focused()).toBe("Sunday, November 29, 2026");
    expect(grid("Nov 29 – Dec 5, 2026")).toBeTruthy();
    press("ArrowLeft");
    expect(focused()).toBe("Saturday, November 28, 2026");
  });

  it("pages by week, announcing the week, and stops at min and max", () => {
    render(
      <Calendar
        locale={locale}
        layout="week"
        defaultValue="2026-12-10"
        max="2026-12-23"
      />,
    );
    const next = screen.getByRole("button", { name: "Next week" });
    fireEvent.click(next);
    expect(grid("Dec 13 – 19, 2026")).toBeTruthy();
    expect(
      screen.getByText("Dec 13 – 19, 2026", { selector: "[aria-live]" }),
    ).toBeTruthy();
    // The tab stop moves with the week, to the same weekday.
    expect(
      drawn(grid("Dec 13 – 19, 2026").querySelector('[tabindex="0"]')),
    ).toBe("Thu17");
    fireEvent.click(next);
    expect(grid("Dec 20 – 26, 2026")).toBeTruthy();
    expect(next.hasAttribute("disabled")).toBe(true);
    expect(
      (day("Thursday, December 24, 2026") as HTMLButtonElement).disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Previous week" }));
    expect(grid("Dec 13 – 19, 2026")).toBeTruthy();
  });

  it("chooses a date of the next month in the same week without paging", () => {
    const onValueChange = vi.fn();
    const onMonthChange = vi.fn();
    render(
      <Calendar
        locale={locale}
        layout="week"
        defaultValue="2026-12-29"
        onValueChange={onValueChange}
        onMonthChange={onMonthChange}
      />,
    );
    fireEvent.click(day("Saturday, January 2, 2027"));
    expect(onValueChange).toHaveBeenCalledWith("2027-01-02");
    expect(onMonthChange).toHaveBeenCalledWith("2027-01");
    expect(grid("Dec 27, 2026 – Jan 2, 2027")).toBeTruthy();
    expect(
      drawn(grid("Dec 27, 2026 – Jan 2, 2027").querySelector('[tabindex="0"]')),
    ).toBe("Sat2");
  });

  it("names marked dates, and keeps unavailable dates out of choice", () => {
    const onValueChange = vi.fn();
    render(
      <Calendar
        locale={locale}
        layout="week"
        defaultValue="2026-12-10"
        isDateMarked={(date) => date === "2026-12-09"}
        markLabel="Has openings"
        isDateUnavailable={(date) => date === "2026-12-11"}
        onValueChange={onValueChange}
      />,
    );
    expect(day("Wednesday, December 9, 2026, Has openings")).toBeTruthy();
    fireEvent.click(day("Friday, December 11, 2026"));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("pages by week with a horizontal swipe", () => {
    render(
      <Calendar locale={locale} layout="week" defaultValue="2026-12-10" />,
    );
    const target = day("Tuesday, December 8, 2026");
    fireEvent.pointerDown(target, {
      pointerType: "touch",
      pointerId: 1,
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerUp(target, {
      pointerType: "touch",
      pointerId: 1,
      clientX: 180,
      clientY: 104,
    });
    expect(grid("Nov 29 – Dec 5, 2026")).toBeTruthy();
  });
});

describe("RangeCalendar", () => {
  it("chooses a range from two presses, in either order", () => {
    const onValueChange = vi.fn();
    render(<RangeCalendar locale={locale} onValueChange={onValueChange} />);
    expect(grid("December 2026").getAttribute("aria-multiselectable")).toBe(
      "true",
    );
    fireEvent.click(day("Friday, December 18, 2026"));
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.click(day("Monday, December 14, 2026"));
    expect(onValueChange).toHaveBeenCalledWith({
      start: "2026-12-14",
      end: "2026-12-18",
    });
    const selected = grid("December 2026").querySelectorAll(
      '[aria-selected="true"]',
    );
    expect(selected).toHaveLength(5);
  });

  it("previews the range to the focused date while choosing", () => {
    render(<RangeCalendar locale={locale} />);
    fireEvent.click(day("Monday, December 14, 2026"));
    day("Monday, December 14, 2026").focus();
    press("ArrowRight");
    press("ArrowRight");
    expect(
      grid("December 2026").querySelectorAll('[aria-selected="true"]'),
    ).toHaveLength(3);
  });

  it("does not let a range cross an unavailable date", () => {
    const onValueChange = vi.fn();
    render(
      <RangeCalendar
        locale={locale}
        isDateUnavailable={(date) => date === "2026-12-16"}
        onValueChange={onValueChange}
      />,
    );
    fireEvent.click(day("Monday, December 14, 2026"));
    expect(
      cellOf("Thursday, December 17, 2026").getAttribute("aria-disabled"),
    ).toBe("true");
    fireEvent.click(day("Thursday, December 17, 2026"));
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.click(day("Tuesday, December 15, 2026"));
    expect(onValueChange).toHaveBeenCalledWith({
      start: "2026-12-14",
      end: "2026-12-15",
    });
  });

  it("lets go of a range in progress with Escape", () => {
    render(<RangeCalendar locale={locale} />);
    fireEvent.click(day("Monday, December 14, 2026"));
    day("Monday, December 14, 2026").focus();
    press("ArrowRight");
    press("Escape");
    expect(
      grid("December 2026").querySelectorAll('[aria-selected="true"]'),
    ).toHaveLength(0);
  });

  it("chooses a range across a year boundary", () => {
    const onValueChange = vi.fn();
    render(
      <RangeCalendar
        locale={locale}
        visibleMonths={2}
        onValueChange={onValueChange}
      />,
    );
    fireEvent.click(day("Monday, December 28, 2026"));
    fireEvent.click(day("Monday, January 4, 2027"));
    expect(onValueChange).toHaveBeenCalledWith({
      start: "2026-12-28",
      end: "2027-01-04",
    });
  });
});

describe("MonthCalendar", () => {
  it("is a grid of the year's months under the year", () => {
    render(<MonthCalendar locale={locale} defaultValue="2026-03" />);
    const year = grid("2026");
    expect(within(year).getAllByRole("gridcell")).toHaveLength(12);
    expect(cellOf("Mar 2026").getAttribute("aria-selected")).toBe("true");
    expect(day("Dec 2026").getAttribute("aria-current")).toBe("date");
    expect(day("Dec 2026").textContent).toBe("Dec");
  });

  it("moves through the grid and into the next and previous years", () => {
    render(<MonthCalendar locale={locale} defaultValue="2026-12" autoFocus />);
    expect(focused()).toBe("Dec 2026");
    press("ArrowRight");
    expect(focused()).toBe("Jan 2027");
    expect(grid("2027")).toBeTruthy();
    press("ArrowUp");
    expect(focused()).toBe("Oct 2026");
    press("End");
    expect(focused()).toBe("Dec 2026");
    press("Home");
    expect(focused()).toBe("Oct 2026");
    press("PageDown");
    expect(focused()).toBe("Oct 2027");
    press("PageUp", { shiftKey: true });
    expect(focused()).toBe("Oct 2017");
  });

  it("keeps months outside min and max out of reach, and unavailable months unchosen", () => {
    const onValueChange = vi.fn();
    render(
      <MonthCalendar
        locale={locale}
        min="2026-03"
        max="2026-10"
        defaultValue="2026-03"
        isMonthUnavailable={(month) => month === "2026-05"}
        onValueChange={onValueChange}
        autoFocus
      />,
    );
    expect((day("Feb 2026") as HTMLButtonElement).disabled).toBe(true);
    expect(cellOf("Feb 2026").getAttribute("aria-disabled")).toBe("true");
    press("ArrowLeft");
    expect(focused()).toBe("Mar 2026");
    fireEvent.click(day("May 2026"));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(day("May 2026").getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(day("Jun 2026"));
    expect(onValueChange).toHaveBeenCalledWith("2026-06");
    expect(
      screen
        .getByRole("button", { name: "Previous year" })
        .hasAttribute("disabled"),
    ).toBe(true);
  });

  it("reaches a distant year in two presses from the year heading", () => {
    const onYearChange = vi.fn();
    const onValueChange = vi.fn();
    render(
      <MonthCalendar
        locale={locale}
        min="2015-06"
        max="2026-12"
        defaultValue="2026-12"
        onYearChange={onYearChange}
        onValueChange={onValueChange}
      />,
    );
    const heading = screen.getByRole("button", { name: "2026" });
    expect(heading.getAttribute("aria-expanded")).toBe("false");
    expect(heading.getAttribute("aria-describedby")).toBeTruthy();
    fireEvent.click(heading);
    expect(heading.getAttribute("aria-expanded")).toBe("true");
    const years = grid("Years");
    expect(heading.getAttribute("aria-controls")).toBe(years.id);
    // Every year from min to max, the shown one selected and focused.
    expect(
      within(years)
        .getAllByRole("button")
        .map((year) => year.textContent),
    ).toEqual(Array.from({ length: 12 }, (_, i) => String(2015 + i)));
    expect(
      within(years)
        .getByRole("button", { name: "2026" })
        .closest("td")
        ?.getAttribute("aria-selected"),
    ).toBe("true");
    expect(document.activeElement?.textContent).toBe("2026");
    // The year view steps no year, so its arrows give way.
    expect(screen.queryByRole("button", { name: "Previous year" })).toBeNull();
    fireEvent.click(within(years).getByRole("button", { name: "2016" }));
    expect(onYearChange).toHaveBeenCalledWith(2016);
    expect(screen.queryByRole("grid", { name: "Years" })).toBeNull();
    expect(focused()).toBe("Dec 2016");
    fireEvent.click(day("Mar 2016"));
    expect(onValueChange).toHaveBeenCalledWith("2016-03");
  });

  it("moves through the years by keyboard and lets go with Escape", () => {
    const outside = vi.fn<(key: string) => void>();
    render(
      // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- listens for an Escape that should not get out
      <div onKeyDown={(event) => outside(event.key)}>
        <MonthCalendar
          locale={locale}
          min="2015-06"
          max="2026-12"
          defaultValue="2026-12"
        />
      </div>,
    );
    const heading = screen.getByRole("button", { name: "2026" });
    heading.focus();
    fireEvent.click(heading);
    const year = () => document.activeElement?.textContent;
    expect(year()).toBe("2026");
    press("ArrowLeft");
    expect(year()).toBe("2025");
    press("ArrowUp");
    expect(year()).toBe("2022");
    press("Home");
    expect(year()).toBe("2021");
    press("End");
    expect(year()).toBe("2023");
    press("ArrowUp");
    press("ArrowUp");
    expect(year()).toBe("2017");
    // Past the first row, it stops at min's year.
    press("ArrowUp");
    expect(year()).toBe("2015");
    press("Escape");
    expect(outside).not.toHaveBeenCalledWith("Escape");
    expect(screen.queryByRole("grid", { name: "Years" })).toBeNull();
    expect(focused()).toBe("Dec 2026");
    fireEvent.click(screen.getByRole("button", { name: "2026" }));
    press("ArrowLeft");
    // Enter on a year is its button's click.
    fireEvent.click(document.activeElement as Element);
    expect(grid("2025")).toBeTruthy();
    expect(focused()).toBe("Dec 2025");
  });

  it("keeps a chosen year's month inside min", () => {
    render(
      <MonthCalendar locale={locale} min="2015-06" defaultValue="2026-02" />,
    );
    fireEvent.click(screen.getByRole("button", { name: "2026" }));
    fireEvent.click(screen.getByRole("button", { name: "2015" }));
    expect(focused()).toBe("Jun 2015");
  });

  it("annotates months in their names, with a meter drawn only", () => {
    const counts = new Map([
      ["2026-03", 23],
      ["2026-04", 0],
    ]);
    render(
      <MonthCalendar
        locale={locale}
        defaultValue="2026-03"
        describeMonth={(month) => {
          const count = counts.get(month);
          return count === undefined
            ? null
            : { label: `${count} entries`, meter: count / 23 };
        }}
      />,
    );
    const march = day("Mar, 23 entries, 2026");
    // The visible text is the name's start: voice control finds it.
    expect(march.textContent).toBe("Mar 23 entries");
    expect(day("Apr, 0 entries, 2026")).toBeTruthy();
    expect(day("May 2026").textContent).toBe("May");
    // The meter's width is its value; it adds nothing to the name.
    expect(march.innerHTML).toContain("100%");
  });

  it("fills its container from a prop, as a sheet makes it", () => {
    const { container, rerender } = render(<MonthCalendar locale={locale} />);
    const plain = container.querySelector("fieldset")?.className;
    rerender(<MonthCalendar locale={locale} fill />);
    const filled = container.querySelector("fieldset")?.className;
    rerender(
      <CalendarFill value>
        <MonthCalendar locale={locale} />
      </CalendarFill>,
    );
    expect(filled).not.toBe(plain);
    expect(container.querySelector("fieldset")?.className).toBe(filled);
    rerender(<Calendar locale={locale} fill aria-label="Day" />);
    const day = container.querySelector("fieldset")?.className;
    rerender(
      <CalendarFill value>
        <Calendar locale={locale} aria-label="Day" />
      </CalendarFill>,
    );
    expect(container.querySelector("fieldset")?.className).toBe(day);
  });
});

describe("MonthPicker", () => {
  it("opens from a button showing the month and closes on a choice", async () => {
    const onValueChange = vi.fn();
    render(
      <MonthPicker
        locale={locale}
        presentation="popover"
        defaultValue="2026-12"
        onValueChange={onValueChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "December 2026" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Choose a month",
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Previous year" }),
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Aug 2025" }));
    expect(onValueChange).toHaveBeenCalledWith("2025-08");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("button", { name: "August 2025" })).toBeTruthy();
  });

  it("reaches a distant year from the year heading", async () => {
    const onValueChange = vi.fn();
    render(
      <MonthPicker
        locale={locale}
        presentation="popover"
        min="2015-06"
        max="2026-12"
        value="2026-12"
        onValueChange={onValueChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "December 2026" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Choose a month",
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "2026" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "2016" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "May 2016" }));
    expect(onValueChange).toHaveBeenCalledWith("2016-05");
  });

  it("passes the shown year through, controlled or not", async () => {
    const onYearChange = vi.fn();
    const { unmount } = render(
      <MonthPicker
        locale={locale}
        presentation="popover"
        defaultValue="2026-12"
        year={2020}
        onYearChange={onYearChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "December 2026" }));
    let dialog = await screen.findByRole("dialog", { name: "Choose a month" });
    expect(within(dialog).getByRole("grid", { name: "2020" })).toBeTruthy();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Previous year" }),
    );
    expect(onYearChange).toHaveBeenCalledWith(2019);
    // Controlled: the year waits for the owner.
    expect(within(dialog).getByRole("grid", { name: "2020" })).toBeTruthy();
    unmount();

    render(
      <MonthPicker
        locale={locale}
        presentation="popover"
        defaultValue="2026-12"
        defaultYear={2018}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "December 2026" }));
    dialog = await screen.findByRole("dialog", { name: "Choose a month" });
    expect(within(dialog).getByRole("grid", { name: "2018" })).toBeTruthy();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Previous year" }),
    );
    expect(within(dialog).getByRole("grid", { name: "2017" })).toBeTruthy();
  });
});

describe("MonthPicker, read-only", () => {
  it("shows its month, stays focusable and does not open", async () => {
    render(
      <MonthPicker
        locale={locale}
        presentation="popover"
        defaultValue="2026-04"
        readOnly
      />,
    );
    const trigger = screen.getByRole("button", { name: "April 2026" });
    expect(trigger.hasAttribute("disabled")).toBe(false);
    trigger.focus();
    expect(document.activeElement).toBe(trigger);
    await tryToOpen(trigger);
    expect(screen.queryByRole("dialog")).toBeNull();
    const classes = stylex.props(control.readOnly).className?.split(" ") ?? [];
    expect(classes.length).toBeGreaterThan(0);
    for (const name of classes) {
      expect(trigger.classList).toContain(name);
    }
  });
});

describe("date picker form submission", () => {
  it.each(["enabled", "read-only", "disabled", "disabled by Field"])(
    "submits the expected dates when %s",
    (state) => {
      const props = {
        disabled: state === "disabled",
        readOnly: state === "read-only",
      };
      render(
        <form aria-label="Booking">
          <Field label="Due date" disabled={state === "disabled by Field"}>
            <DatePicker name="due" defaultValue="2026-12-01" {...props} />
          </Field>
          <Field label="Stay" disabled={state === "disabled by Field"}>
            <DateRangePicker
              startName="from"
              endName="to"
              defaultValue={{ start: "2026-12-04", end: "2026-12-10" }}
              {...props}
            />
          </Field>
        </form>,
      );
      const form = screen.getByRole<HTMLFormElement>("form");
      expect(Object.fromEntries(new FormData(form))).toEqual(
        state === "enabled" || state === "read-only"
          ? { due: "2026-12-01", from: "2026-12-04", to: "2026-12-10" }
          : {},
      );
    },
  );
});

describe("DatePicker", () => {
  it("is named by its field, then the date it shows, and described by the field", () => {
    render(
      <Field label="Due date" description="Reminders start a week before.">
        <DatePicker locale={locale} defaultValue="2026-12-18" />
      </Field>,
    );
    const trigger = screen.getByRole("button", {
      name: "Due date Dec 18, 2026",
    });
    const described = (trigger.getAttribute("aria-describedby") ?? "")
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent);
    expect(described).toContain("Reminders start a week before.");
  });

  it("follows its own label with the date it shows", () => {
    render(
      <DatePicker
        locale={locale}
        aria-label="From"
        defaultValue="2026-07-01"
      />,
    );
    expect(
      screen.getByRole("button", { name: "From, Jul 1, 2026" }),
    ).toBeTruthy();
  });

  it("is invalid with its field's error", () => {
    render(
      <Field label="Due date" error="Choose a date after today.">
        <DatePicker locale={locale} />
      </Field>,
    );
    expect(
      screen
        .getByRole("button", { name: "Due date" })
        .getAttribute("aria-invalid"),
    ).toBe("true");
  });

  it("opens a calendar, chooses a date and closes", async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <Field label="Due date">
        <DatePicker
          locale={locale}
          presentation="popover"
          name="due"
          onValueChange={onValueChange}
        />
      </Field>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Due date" }));
    const dialog = await screen.findByRole("dialog", { name: "Choose a date" });
    fireEvent.click(
      within(dialog).getByRole("button", {
        name: "Tuesday, December 22, 2026",
      }),
    );
    expect(onValueChange).toHaveBeenCalledWith("2026-12-22");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByText("Dec 22, 2026")).toBeTruthy();
    expect(
      (container.querySelector('input[name="due"]') as HTMLInputElement).value,
    ).toBe("2026-12-22");
  });

  it("opens on defaultMonth when no date is chosen", async () => {
    render(
      <Field label="Check-in">
        <DatePicker
          locale={locale}
          presentation="popover"
          defaultMonth="2026-06"
        />
      </Field>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Check-in" }));
    const dialog = await screen.findByRole("dialog", { name: "Choose a date" });
    expect(
      within(dialog).getByRole("grid", { name: "June 2026" }),
    ).toBeTruthy();
  });

  it("draws its calendar at once with no value and no month", async () => {
    const { container } = render(
      <Calendar locale={locale} defaultMonth="2026-12" />,
    );
    const drawn = container.querySelector("fieldset")?.className;
    cleanup();
    render(
      <DatePicker locale={locale} presentation="popover" aria-label="Due" />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Due" }));
    const dialog = await screen.findByRole("dialog", { name: "Choose a date" });
    expect(dialog.querySelector("fieldset")?.className).toBe(drawn);
  });

  it("does not open when read-only", async () => {
    render(
      <Field label="Closed on">
        <DatePicker locale={locale} defaultValue="2026-08-21" readOnly />
      </Field>,
    );
    await tryToOpen(
      screen.getByRole("button", { name: "Closed on Aug 21, 2026" }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("does not open while disabled by its field", () => {
    render(
      <Field label="Due date" disabled>
        <DatePicker locale={locale} />
      </Field>,
    );
    const trigger = screen.getByRole("button", { name: "Due date" });
    expect(trigger.hasAttribute("disabled")).toBe(true);
  });
});

describe("DateRangePicker", () => {
  it("chooses a range and shows it as one span", async () => {
    const onValueChange = vi.fn();
    render(
      <Field label="Stay">
        <DateRangePicker
          locale={locale}
          presentation="popover"
          onValueChange={onValueChange}
        />
      </Field>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Stay" }));
    const dialog = await screen.findByRole("dialog", { name: "Choose dates" });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Friday, December 4, 2026" }),
    );
    fireEvent.click(
      within(dialog).getByRole("button", {
        name: "Thursday, December 10, 2026",
      }),
    );
    expect(onValueChange).toHaveBeenCalledWith({
      start: "2026-12-04",
      end: "2026-12-10",
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByText("Dec 4 – 10, 2026")).toBeTruthy();
  });

  it("opens on defaultMonth when no range is chosen", async () => {
    render(
      <Field label="Room booking">
        <DateRangePicker
          locale={locale}
          presentation="popover"
          defaultMonth="2026-06"
        />
      </Field>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Room booking" }));
    const dialog = await screen.findByRole("dialog", { name: "Choose dates" });
    expect(
      within(dialog).getByRole("grid", { name: "June 2026" }),
    ).toBeTruthy();
  });

  it("opens in a sheet when asked, with the calendar inside", async () => {
    render(
      <DateRangePicker
        locale={locale}
        presentation="sheet"
        aria-label="Stay"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Stay" }));
    const sheet = await screen.findByRole("dialog", { name: "Choose dates" });
    expect(
      within(sheet).getByRole("grid", { name: "December 2026" }),
    ).toBeTruthy();
    await waitFor(() =>
      expect(document.activeElement?.getAttribute("data-day")).toBe(
        "2026-12-10",
      ),
    );
  });
});

describe("RelativeDate", () => {
  // Today is 2026-12-10, from the clock held above.
  const timeOf = (container: HTMLElement) =>
    container.querySelector("time") as HTMLElement;
  const words = (container: HTMLElement) =>
    timeOf(container).firstChild?.textContent;

  it("names a close date by its distance, and the full date after it", () => {
    const { container, rerender } = render(
      <RelativeDate date="2026-12-10" locale={locale} />,
    );
    const time = timeOf(container);
    expect(time.getAttribute("datetime")).toBe("2026-12-10");
    expect(time.textContent).toBe("Today, Thursday, December 10, 2026");
    rerender(<RelativeDate date="2026-12-11" locale={locale} />);
    expect(words(container)).toBe("Tomorrow");
    rerender(<RelativeDate date="2026-12-09" locale={locale} />);
    expect(words(container)).toBe("Yesterday");
    rerender(<RelativeDate date="2026-12-13" locale={locale} />);
    expect(words(container)).toBe("In 3 days");
    rerender(<RelativeDate date="2026-12-05" locale={locale} />);
    expect(words(container)).toBe("5 days ago");
  });

  it("shows the date past the threshold, with the year when it is another", () => {
    const { container, rerender } = render(
      <RelativeDate date="2026-12-30" locale={locale} />,
    );
    expect(timeOf(container).textContent).toBe("Dec 30");
    rerender(<RelativeDate date="2027-01-04" locale={locale} />);
    expect(timeOf(container).textContent).toBe("Jan 4, 2027");
    rerender(<RelativeDate date="2026-12-13" threshold={2} locale={locale} />);
    expect(timeOf(container).textContent).toBe("Dec 13");
    rerender(<RelativeDate date="2026-12-10" threshold={0} locale={locale} />);
    expect(words(container)).toBe("Today");
  });

  it("counts a due date that has passed as days late, in the danger tone", () => {
    const { container, rerender } = render(
      <RelativeDate date="2026-12-08" kind="due" locale={locale} />,
    );
    const late = timeOf(container).className;
    expect(words(container)).toBe("2 days late");
    rerender(<RelativeDate date="2026-11-09" kind="due" locale={locale} />);
    expect(words(container)).toBe("31 days late");
    rerender(<RelativeDate date="2026-12-09" kind="due" locale={locale} />);
    expect(words(container)).toBe("1 day late");
    rerender(<RelativeDate date="2026-12-10" kind="due" locale={locale} />);
    const due = timeOf(container).className;
    expect(words(container)).toBe("Today");
    rerender(<RelativeDate date="2026-12-12" kind="due" locale={locale} />);
    const plain = timeOf(container).className;
    expect(new Set([late, due, plain]).size).toBe(3);
    rerender(<RelativeDate date="2026-12-12" locale={locale} />);
    expect(timeOf(container).className).toBe(plain);
  });

  it("reads from the today it is given, and renders nothing for no date", () => {
    const { container, rerender } = render(
      <RelativeDate date="2026-03-02" now="2026-03-01" locale={locale} />,
    );
    expect(words(container)).toBe("Tomorrow");
    rerender(<RelativeDate date="" locale={locale} />);
    expect(container.firstChild).toBeNull();
    rerender(<RelativeDate date="2026-02-30" locale={locale} />);
    expect(container.firstChild).toBeNull();
  });
});

describe("server rendering", () => {
  // A page rendered on a server one day hydrates in a browser on another day,
  // or in another time zone. The calendars render the same in both, then
  // take the browser's today.
  const roots: Array<{ root: Root; container: HTMLElement }> = [];
  afterEach(() => {
    for (const { root, container } of roots.splice(0)) {
      act(() => root.unmount());
      container.remove();
    }
  });

  const hydrate = async (node: ReactElement, browserDate: Date) => {
    const html = renderToString(node);
    vi.setSystemTime(browserDate);
    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.append(container);
    const errors: Array<unknown> = [];
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation((...args: Array<unknown>) => {
        errors.push(args);
      });
    try {
      await act(async () => {
        roots.push({
          container,
          root: hydrateRoot(container, node, {
            onRecoverableError: (error) => errors.push(error),
          }),
        });
      });
    } finally {
      consoleError.mockRestore();
    }
    return errors;
  };

  it("renders a date on the server, then its words in the browser", async () => {
    const errors = await hydrate(
      <RelativeDate date="2026-12-11" locale={locale} />,
      new Date(2026, 11, 10, 12),
    );
    expect(errors).toEqual([]);
    expect(document.querySelector("time")?.firstChild?.textContent).toBe(
      "Tomorrow",
    );
    expect(
      renderToString(<RelativeDate date="2026-12-11" locale={locale} />),
    ).toContain("Dec 11, 2026");
  });

  it("hydrates a calendar with no value, then opens on the browser's month", async () => {
    const errors = await hydrate(
      <Calendar locale={locale} />,
      new Date(2027, 0, 15, 12),
    );
    expect(errors).toEqual([]);
    expect(grid("January 2027")).toBeTruthy();
    expect(day("Friday, January 15, 2027").getAttribute("aria-current")).toBe(
      "date",
    );
  });

  it("hydrates a calendar with a value, then marks the browser's today", async () => {
    const errors = await hydrate(
      <RangeCalendar
        locale={locale}
        defaultValue={{ start: "2026-12-04", end: "2026-12-08" }}
      />,
      new Date(2026, 11, 11, 12),
    );
    expect(errors).toEqual([]);
    expect(day("Friday, December 11, 2026").getAttribute("aria-current")).toBe(
      "date",
    );
    expect(
      day("Thursday, December 10, 2026").hasAttribute("aria-current"),
    ).toBe(false);
  });

  it("hydrates a month grid with no value, then opens on the browser's year", async () => {
    const errors = await hydrate(
      <MonthCalendar locale={locale} />,
      new Date(2027, 0, 15, 12),
    );
    expect(errors).toEqual([]);
    expect(grid("2027")).toBeTruthy();
    expect(day("Jan 2027").getAttribute("aria-current")).toBe("date");
  });

  it("hydrates a month grid with a value on its own year", async () => {
    const errors = await hydrate(
      <MonthCalendar locale={locale} defaultValue="2026-03" />,
      new Date(2027, 0, 15, 12),
    );
    expect(errors).toEqual([]);
    expect(grid("2026")).toBeTruthy();
    expect(day("Dec 2026").hasAttribute("aria-current")).toBe(false);
  });
});
