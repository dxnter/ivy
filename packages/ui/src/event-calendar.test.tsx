import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EventCalendar } from "./event-calendar.tsx";
import type { CalendarEvent } from "./event-calendar.tsx";
import {
  isoOfMoment,
  layoutLanes,
  parseMoment,
  timeScale,
} from "./time-scale.ts";

afterEach(cleanup);

const locale = "en-US";

const events: Array<CalendarEvent> = [
  {
    id: "review",
    title: "Design review",
    start: "2026-12-14T09:30",
    end: "2026-12-14T10:30",
    tone: "info",
  },
  {
    id: "standup",
    title: "Standup",
    start: "2026-12-14T10:00",
    end: "2026-12-14T10:15",
  },
  {
    id: "offsite",
    title: "Team offsite",
    start: "2026-12-16",
    end: "2026-12-17",
    tone: "accent",
  },
];

describe("time scale", () => {
  it("reads local date-times and dates, and nothing with a zone", () => {
    const moment = parseMoment("2026-12-14T09:30");
    expect(moment).not.toBeNull();
    expect(isoOfMoment(moment ?? 0)).toBe("2026-12-14T09:30");
    expect(isoOfMoment(parseMoment("2026-12-14") ?? 0)).toBe(
      "2026-12-14T00:00",
    );
    expect(parseMoment("2026-12-14T09:30Z")).toBeNull();
    expect(parseMoment("2026-02-30T09:30")).toBeNull();
    expect(parseMoment("2026-12-14T25:00")).toBeNull();
  });

  it("maps minutes to pixels and back", () => {
    const scale = timeScale(8 * 60, 18 * 60, 48);
    expect(scale.length).toBe(480);
    expect(scale.toPixels(9 * 60 + 30)).toBe(72);
    expect(scale.toMinute(72)).toBe(9 * 60 + 30);
    expect(scale.toMinute(-10)).toBe(8 * 60);
  });

  it("lays overlapping intervals side by side and widens into free lanes", () => {
    const lanes = layoutLanes([
      { start: 0, end: 120 },
      { start: 0, end: 60 },
      { start: 0, end: 60 },
      { start: 60, end: 120 },
      { start: 200, end: 230 },
    ]);
    expect(lanes[0]).toEqual({ lane: 0, lanes: 3, span: 1 });
    expect(lanes[1]).toEqual({ lane: 1, lanes: 3, span: 1 });
    expect(lanes[2]).toEqual({ lane: 2, lanes: 3, span: 1 });
    // The fourth starts as the second ends and takes its lane, then widens
    // into the third, free from 60 on.
    expect(lanes[3]).toEqual({ lane: 1, lanes: 3, span: 2 });
    expect(lanes[4]).toEqual({ lane: 0, lanes: 1, span: 1 });
  });
});

describe("EventCalendar", () => {
  it("names each event in full and reports a press", () => {
    const onEventPress = vi.fn();
    render(
      <EventCalendar
        locale={locale}
        date="2026-12-14"
        events={events}
        onEventPress={onEventPress}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "Design review, Monday, December 14, 9:30 to 10:30 AM",
      }),
    );
    expect(onEventPress).toHaveBeenCalledWith(events[0]);
    expect(
      screen.getAllByRole("button", {
        name: "Team offsite, Wednesday, December 16 to Thursday, December 17, all day",
      }).length,
    ).toBeGreaterThan(0);
  });

  it("names its controls from their content, keeping the drawn text", () => {
    render(
      <EventCalendar
        locale={locale}
        view="month"
        date="2026-12-14"
        events={events}
        maxEventsPerDay={1}
        onEventPress={() => {}}
      />,
    );
    const labeled = [
      ...document.querySelectorAll("button, [role=gridcell]"),
    ].filter((element) => element.hasAttribute("aria-label"));
    expect(labeled.map((element) => element.textContent)).toEqual(["", ""]);
    expect(
      screen.getByRole("button", {
        name: "2 more events on Monday, December 14",
      }).textContent,
    ).toContain("2 more");
  });

  it("lets a keyboard reach hours that scroll with nothing to focus", () => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    const height = vi
      .spyOn(HTMLElement.prototype, "scrollHeight", "get")
      .mockReturnValue(1000);
    try {
      const { rerender } = render(
        <EventCalendar
          locale={locale}
          view="day"
          date="2026-12-13"
          events={[]}
        />,
      );
      const hours = screen.getByRole("group", { name: "Calendar hours" });
      expect(hours.getAttribute("tabindex")).toBe("0");
      rerender(
        <EventCalendar
          locale={locale}
          view="day"
          date="2026-12-13"
          events={[]}
          onSlotSelect={() => {}}
        />,
      );
      expect(
        screen.queryByRole("group", { name: "Calendar hours" }),
      ).toBeNull();
    } finally {
      height.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("reads events in place when they cannot be pressed", () => {
    render(<EventCalendar locale={locale} date="2026-12-14" events={events} />);
    expect(screen.queryByRole("button", { name: /Design review/ })).toBeNull();
    expect(
      screen.getByText("Design review, Monday, December 14, 9:30 to 10:30 AM"),
    ).toBeTruthy();
  });

  it("pages by the view's unit and goes to today", () => {
    const onDateChange = vi.fn();
    const { rerender } = render(
      <EventCalendar
        locale={locale}
        date="2026-12-14"
        now="2026-12-23T10:12"
        events={[]}
        onDateChange={onDateChange}
      />,
    );
    expect(screen.getByText("Dec 13 – 19, 2026")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next week" }));
    expect(onDateChange).toHaveBeenLastCalledWith("2026-12-21");
    fireEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(onDateChange).toHaveBeenLastCalledWith("2026-12-23");
    rerender(
      <EventCalendar
        locale={locale}
        view="month"
        date="2026-12-31"
        events={[]}
        onDateChange={onDateChange}
      />,
    );
    expect(screen.getByText("December 2026")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    expect(onDateChange).toHaveBeenLastCalledWith("2026-11-30");
  });

  it("leaves the header out when asked", () => {
    render(
      <EventCalendar
        locale={locale}
        date="2026-12-14"
        events={[]}
        hideHeader
      />,
    );
    expect(screen.queryByRole("button", { name: "Next week" })).toBeNull();
  });

  it("selects a slot with a click, snapped to the step", () => {
    const onSlotSelect = vi.fn();
    render(
      <EventCalendar
        locale={locale}
        date="2026-12-14"
        events={[]}
        step={15}
        onSlotSelect={onSlotSelect}
      />,
    );
    const slot = screen.getByRole("gridcell", {
      name: "Monday, December 14, 9:15 AM",
    });
    fireEvent.pointerDown(slot, { pointerId: 1, pointerType: "mouse" });
    fireEvent.pointerUp(slot, { pointerId: 1, pointerType: "mouse" });
    expect(onSlotSelect).toHaveBeenCalledWith({
      start: "2026-12-14T09:15",
      end: "2026-12-14T09:30",
    });
  });

  it("moves between slots and days with the keyboard and selects with Enter", () => {
    const onSlotSelect = vi.fn();
    const onDateChange = vi.fn();
    render(
      <EventCalendar
        locale={locale}
        date="2026-12-14"
        events={events}
        onSlotSelect={onSlotSelect}
        onDateChange={onDateChange}
      />,
    );
    const grid = screen.getByRole("grid", { name: "Calendar time slots" });
    const stops = grid.querySelectorAll('[tabindex="0"]');
    expect(stops).toHaveLength(1);
    // The tab stop opens on the hour of the first event.
    const start = stops[0] as HTMLElement;
    expect(start.getAttribute("aria-label")).toBe(
      "Monday, December 14, 9:00 AM",
    );
    start.focus();
    fireEvent.keyDown(start, { key: "ArrowDown" });
    expect(document.activeElement?.getAttribute("aria-label")).toBe(
      "Monday, December 14, 9:30 AM",
    );
    fireEvent.keyDown(document.activeElement as Element, {
      key: "ArrowRight",
    });
    expect(onDateChange).toHaveBeenCalledWith("2026-12-15");
    expect(document.activeElement?.getAttribute("aria-label")).toBe(
      "Tuesday, December 15, 9:30 AM",
    );
    fireEvent.keyDown(document.activeElement as Element, { key: "Enter" });
    expect(onSlotSelect).toHaveBeenCalledWith({
      start: "2026-12-15T09:30",
      end: "2026-12-15T10:00",
    });
  });

  it("marks today from the given time", () => {
    render(
      <EventCalendar
        locale={locale}
        date="2026-12-14"
        now="2026-12-15T10:12"
        events={[]}
      />,
    );
    const today = screen.getByRole("button", {
      name: "Tuesday, December 15, 2026",
    });
    expect(today.getAttribute("aria-current")).toBe("date");
  });

  it("shows a day as one column", () => {
    render(
      <EventCalendar
        locale={locale}
        view="day"
        date="2026-12-14"
        events={events}
        onEventPress={() => {}}
      />,
    );
    expect(screen.getByText("Monday, December 14, 2026")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Next day" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Team offsite/ })).toBeNull();
    expect(screen.getByRole("button", { name: /^Standup/ })).toBeTruthy();
  });

  it("holds the events back while loading", () => {
    render(
      <EventCalendar
        locale={locale}
        date="2026-12-14"
        events={events}
        onEventPress={() => {}}
        loading
      />,
    );
    expect(
      screen
        .getByRole("region", { name: "Calendar" })
        .getAttribute("aria-busy"),
    ).toBe("true");
    expect(screen.queryByRole("button", { name: /Design review/ })).toBeNull();
    expect(screen.getByRole("img", { name: "Loading events" })).toBeTruthy();
  });
});

describe("EventCalendar month", () => {
  const busy: Array<CalendarEvent> = [
    ...events,
    {
      id: "lunch",
      title: "Lunch with Ana Lima",
      start: "2026-12-14T12:00",
      end: "2026-12-14T13:00",
    },
  ];

  it("folds a full day into +N more, which lists every event", () => {
    render(
      <EventCalendar
        locale={locale}
        view="month"
        date="2026-12-14"
        events={busy}
        maxEventsPerDay={2}
        onEventPress={() => {}}
      />,
    );
    const cell = screen.getByRole("gridcell", {
      name: /^Monday, December 14, 2026, 3 events/,
    });
    expect(cell.getAttribute("aria-selected")).toBe("true");
    const more = screen.getByRole("button", {
      name: "2 more events on Monday, December 14",
    });
    expect(more.textContent).toMatch(/^\+2 more/);
    fireEvent.click(more);
    expect(
      screen.getAllByRole("button", { name: /^Lunch with Ana Lima/ }).length,
    ).toBeGreaterThan(1);
  });

  it("moves between days with arrow keys and reports the date", () => {
    const onDateChange = vi.fn();
    render(
      <EventCalendar
        locale={locale}
        view="month"
        date="2026-12-14"
        events={busy}
        onDateChange={onDateChange}
      />,
    );
    const cell = screen.getByRole("gridcell", {
      name: /^Monday, December 14, 2026, 3 events/,
    });
    expect(cell.getAttribute("tabindex")).toBe("0");
    cell.focus();
    fireEvent.keyDown(cell, { key: "ArrowDown" });
    expect(onDateChange).toHaveBeenLastCalledWith("2026-12-21");
    expect(document.activeElement?.textContent).toBe(
      "Monday, December 21, 2026, no events21",
    );
    fireEvent.click(
      screen.getByRole("gridcell", {
        name: /^Wednesday, December 16, 2026, 1 event/,
      }),
    );
    expect(onDateChange).toHaveBeenLastCalledWith("2026-12-16");
  });
});
