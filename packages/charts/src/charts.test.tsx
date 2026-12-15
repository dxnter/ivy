import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BarChart } from "./bar-chart.tsx";
import { CalendarHeatmap } from "./calendar-heatmap.tsx";
import { DivergingBarChart } from "./diverging-bar-chart.tsx";
import { DonutChart } from "./donut-chart.tsx";
import { DotMatrix } from "./dot-matrix.tsx";
import { numberFormat } from "./format.ts";
import { FunnelChart } from "./funnel-chart.tsx";
import { Heatmap } from "./heatmap.tsx";
import { Histogram } from "./histogram.tsx";
import { RangeRows } from "./range-rows.tsx";
import { Sankey } from "./sankey.tsx";
import { leastSquares, ScatterChart } from "./scatter-chart.tsx";
import { SeriesChart } from "./series-chart.tsx";
import { SmallMultiples } from "./small-multiples.tsx";
import { Sparkline } from "./sparkline.tsx";
import { StatusHistory } from "./status-history.tsx";
import { chartTable, testWidth } from "./test-setup.ts";
import { squarify, Treemap } from "./treemap.tsx";
import { TrendChart, TrendComparison } from "./trend-chart.tsx";
import { WaterfallChart } from "./waterfall-chart.tsx";

afterEach(cleanup);

const format = numberFormat({}, "en-US");

// The text of the readout: the one live region under a chart.
const readout = (container: HTMLElement) =>
  container.querySelector("[aria-live]")?.textContent ?? "";

// The tick labels Recharts draws, with where each is centered.
const ticks = (container: HTMLElement) =>
  [...container.querySelectorAll(".recharts-cartesian-axis-tick-value")].map(
    (tick) => ({
      label: (tick.textContent ?? "").replaceAll("\u00A0", " "),
      x: Number(tick.getAttribute("x")),
      anchor: tick.getAttribute("text-anchor"),
    }),
  );

// Where a tick label centered on its tick ends, at the width charts
// estimate for micro text.
const rightEdge = (tick: { label: string; x: number }) =>
  tick.x + (tick.label.length * 6.4) / 2;

const months = [
  { month: "Jan", north: 120, south: 80 },
  { month: "Feb", north: 140, south: 95 },
  { month: "Mar", north: 90, south: 110 },
  { month: "Apr", north: 160, south: null },
];
const series = [
  { key: "north", label: "North" },
  { key: "south", label: "South" },
];

describe("SeriesChart", () => {
  it("draws a line per series and names them in a legend", () => {
    const { container } = render(
      <SeriesChart
        title="Visits"
        data={months}
        x="month"
        series={series}
        format={format}
      />,
    );
    expect(container.querySelectorAll(".recharts-line")).toHaveLength(2);
    expect(screen.getByRole("list", { name: "Legend" }).textContent).toBe(
      "NorthSouth",
    );
  });

  it("reads the latest point until one is inspected", () => {
    const { container } = render(
      <SeriesChart
        title="Visits"
        data={months}
        x="month"
        series={series}
        format={format}
      />,
    );
    expect(readout(container)).toBe("Latest, Apr160NorthNo valueSouth");
  });

  it("reads every series at the point the keyboard moves to", () => {
    const { container } = render(
      <SeriesChart
        title="Visits"
        data={months}
        x="month"
        series={series}
        format={format}
      />,
    );
    const plot = screen.getByRole("group", { name: "Visits" });
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(readout(container)).toBe("Jan120North80South");
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(readout(container)).toBe("Feb140North95South");
    expect(
      container.querySelector("[aria-live]")?.getAttribute("aria-live"),
    ).toBe("polite");
    fireEvent.keyDown(plot, { key: "Escape" });
    expect(readout(container)).toContain("Latest");
  });

  it("names the inspected point with describe, apart from the axis", () => {
    const { container } = render(
      <SeriesChart
        title="Visits"
        data={months}
        x="month"
        series={[{ key: "north", label: "North" }]}
        describe={(month, index) => `${month}, month ${index + 1}`}
        format={format}
      />,
    );
    expect(readout(container)).toBe("160Latest, Apr, month 4");
    fireEvent.keyDown(screen.getByRole("group", { name: "Visits" }), {
      key: "Home",
    });
    expect(readout(container)).toBe("120Jan, month 1");
    expect(ticks(container).map((tick) => tick.label)).toContain("Jan");
  });

  it("is empty when no series has a value", () => {
    render(
      <SeriesChart
        title="Visits"
        data={[{ month: "Jan", north: null }]}
        x="month"
        series={series}
      />,
    );
    expect(screen.getByText("Nothing to show yet.")).toBeTruthy();
  });

  it("heads the table's first column with xLabel, not the x key", () => {
    const { rerender } = render(
      <SeriesChart title="Visits" data={months} x="month" series={series} />,
    );
    chartTable();
    expect(screen.getByRole("columnheader", { name: "Category" })).toBeTruthy();
    expect(screen.queryByRole("columnheader", { name: "month" })).toBeNull();
    rerender(
      <SeriesChart
        title="Visits"
        data={months}
        x="month"
        xLabel="Month"
        series={series}
      />,
    );
    expect(screen.getByRole("columnheader", { name: "Month" })).toBeTruthy();
  });
});

const regions = [
  { region: "North", orders: 42 },
  { region: "South", orders: 31 },
  { region: "East", orders: 18 },
];

describe("BarChart", () => {
  it("draws a bar per category", () => {
    const { container } = render(
      <BarChart
        title="Orders"
        data={regions}
        x="region"
        series={[{ key: "orders", label: "Orders" }]}
      />,
    );
    expect(container.querySelectorAll(".recharts-bar-rectangle")).toHaveLength(
      3,
    );
  });

  it("moves through the bars with the arrow keys, Home and End", () => {
    const { container } = render(
      <BarChart
        title="Orders"
        data={regions}
        x="region"
        series={[{ key: "orders", label: "Orders" }]}
        format={format}
      />,
    );
    const plot = screen.getByRole("group", { name: "Orders" });
    expect(plot.tabIndex).toBe(0);
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(readout(container)).toBe("42North");
    fireEvent.keyDown(plot, { key: "End" });
    expect(readout(container)).toBe("18East");
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(readout(container)).toBe("18East");
    fireEvent.keyDown(plot, { key: "Home" });
    expect(readout(container)).toBe("42North");
  });

  it("moves down horizontal bars with the up and down keys", () => {
    const { container } = render(
      <BarChart
        title="Orders"
        orientation="horizontal"
        data={regions}
        x="region"
        series={[{ key: "orders", label: "Orders" }]}
        format={format}
      />,
    );
    const plot = screen.getByRole("group", { name: "Orders" });
    fireEvent.keyDown(plot, { key: "ArrowDown" });
    fireEvent.keyDown(plot, { key: "ArrowDown" });
    expect(readout(container)).toBe("31South");
    fireEvent.keyDown(plot, { key: "ArrowUp" });
    expect(readout(container)).toBe("42North");
  });

  it("reads the bar under a hovering mouse, and lets go as it leaves", async () => {
    const { container } = render(
      <BarChart
        title="Orders"
        data={regions}
        x="region"
        series={[{ key: "orders", label: "Orders" }]}
        format={format}
      />,
    );
    // Let the plot area reach the inspection.
    await act(async () => {});
    const plot = screen.getByRole("group", { name: "Orders" });
    fireEvent.pointerMove(plot, {
      pointerType: "mouse",
      clientX: 470,
      clientY: 100,
    });
    expect(readout(container)).toBe("18East");
    expect(
      container.querySelector("[aria-live]")?.getAttribute("aria-live"),
    ).toBe("off");
    fireEvent.pointerLeave(plot, { pointerType: "mouse" });
    expect(readout(container)).toBe("");
  });

  it("stacks series and reads their total", () => {
    const { container } = render(
      <BarChart
        title="Visits"
        data={months.slice(0, 3)}
        x="month"
        series={series}
        stacked
        format={format}
      />,
    );
    fireEvent.keyDown(screen.getByRole("group", { name: "Visits" }), {
      key: "ArrowRight",
    });
    expect(readout(container)).toBe("Jan200 in all120North80South");
  });

  it("heads the table's first column with xLabel, not the x key", () => {
    const orders = [{ key: "orders", label: "Orders" }];
    const { rerender } = render(
      <BarChart title="Orders" data={regions} x="region" series={orders} />,
    );
    chartTable();
    expect(screen.getByRole("columnheader", { name: "Category" })).toBeTruthy();
    expect(screen.queryByRole("columnheader", { name: "region" })).toBeNull();
    rerender(
      <BarChart
        title="Orders"
        data={regions}
        x="region"
        xLabel="Region"
        series={orders}
      />,
    );
    expect(screen.getByRole("columnheader", { name: "Region" })).toBeTruthy();
  });

  it("names the inspected bar with describe, while the axis keeps formatX", () => {
    const evening = [
      { hour: 18, plays: 4 },
      { hour: 19, plays: 9 },
    ];
    const clockHour = (hour: string | number) => `${Number(hour) - 12} PM`;
    const { container } = render(
      <BarChart
        title="Plays"
        data={evening}
        x="hour"
        series={[{ key: "plays", label: "Plays" }]}
        formatX={clockHour}
        describe={(hour) => `Mondays at ${clockHour(hour)}`}
        format={format}
      />,
    );
    fireEvent.keyDown(screen.getByRole("group", { name: "Plays" }), {
      key: "End",
    });
    expect(readout(container)).toBe("9Mondays at 7 PM");
    expect(ticks(container).map((tick) => tick.label)).toEqual(
      expect.arrayContaining(["6 PM", "7 PM"]),
    );
  });

  it("holds room for the last value tick lying down", () => {
    const { container } = render(
      <BarChart
        title="Hours"
        orientation="horizontal"
        data={[{ t: "A", h: 347.6 }]}
        x="t"
        series={[{ key: "h", label: "Hours" }]}
        format={(value) => `${value} h`}
      />,
    );
    const last = ticks(container).find((tick) => tick.label === "400 h");
    expect(last).toBeDefined();
    expect(rightEdge(last as { label: string; x: number })).toBeLessThanOrEqual(
      testWidth,
    );
  });

  it("holds room for the last category's label standing up", () => {
    const day = Array.from({ length: 24 }, (_, hour) => ({
      hour: `${hour}:00 to ${hour + 1}:00`,
      plays: hour,
    }));
    const { container } = render(
      <BarChart
        title="Plays"
        data={day}
        x="hour"
        series={[{ key: "plays", label: "Plays" }]}
      />,
    );
    const last = ticks(container).find(
      (tick) => tick.label === "23:00 to 24:00",
    );
    expect(last).toBeDefined();
    expect(rightEdge(last as { label: string; x: number })).toBeLessThanOrEqual(
      testWidth,
    );
  });

  it("shows a loading placeholder without the plot", () => {
    const { container } = render(
      <BarChart
        title="Orders"
        state="loading"
        data={[]}
        x="region"
        series={[{ key: "orders", label: "Orders" }]}
      />,
    );
    expect(screen.getByRole("figure").getAttribute("aria-busy")).toBe("true");
    expect(container.querySelector(".recharts-wrapper")).toBeNull();
  });
});

describe("DivergingBarChart", () => {
  const changes = [
    { label: "Pears", value: 12, detail: "31% now" },
    { label: "Plums", value: -7 },
  ];

  it("colors rises and falls with the diverging pair", () => {
    const { container } = render(
      <DivergingBarChart title="Orchard" data={changes} />,
    );
    const fills = [
      ...container.querySelectorAll(".recharts-bar-rectangle path"),
    ].map((bar) => bar.getAttribute("fill"));
    expect(fills).toEqual(["var(--ivy-data-rise)", "var(--ivy-data-fall)"]);
  });

  it("reads a change with its sign and context", () => {
    const { container } = render(
      <DivergingBarChart title="Orchard" data={changes} />,
    );
    expect(readout(container)).toBe("1 rose · 1 fell");
    const plot = screen.getByRole("group", { name: "Orchard" });
    fireEvent.keyDown(plot, { key: "ArrowDown" });
    expect(readout(container)).toBe("+12Pears · 31% now");
    fireEvent.keyDown(plot, { key: "ArrowDown" });
    expect(readout(container)).toBe("−7Plums");
  });

  it("writes the readout after the change with describe", () => {
    const { container } = render(
      <DivergingBarChart
        title="Orchard"
        data={changes}
        describe={(row, index) => `${row.label}: row ${index + 1}`}
      />,
    );
    const plot = screen.getByRole("group", { name: "Orchard" });
    fireEvent.keyDown(plot, { key: "ArrowDown" });
    expect(readout(container)).toBe("+12Pears: row 1");
    fireEvent.keyDown(plot, { key: "ArrowDown" });
    expect(readout(container)).toBe("−7Plums: row 2");
  });

  it("shares a scale through domain, symmetric around zero by default", () => {
    const labels = (container: HTMLElement) =>
      ticks(container)
        .filter((tick) => tick.anchor === "middle")
        .map((tick) => tick.label);
    const own = render(<DivergingBarChart title="Own" data={changes} />);
    expect(labels(own.container)).toEqual(["−20", "−10", "0", "+10", "+20"]);
    own.unmount();
    const shared = render(
      <DivergingBarChart title="Shared" data={changes} domain={[-100, 100]} />,
    );
    expect(labels(shared.container)).toEqual([
      "−100",
      "−50",
      "0",
      "+50",
      "+100",
    ]);
    shared.unmount();
    const uneven = render(
      <DivergingBarChart title="Uneven" data={changes} domain={[-10, 30]} />,
    );
    expect(labels(uneven.container)).toEqual(["−10", "0", "+10", "+20", "+30"]);
  });
});

describe("DonutChart", () => {
  const parts = [
    { label: "Rent", value: 1200 },
    { label: "Food", value: 600 },
    { label: "Travel", value: 200 },
  ];

  it("reads the total in its middle, and a part on focus", () => {
    render(<DonutChart title="Spending" data={parts} format={format} />);
    expect(screen.getByText("2,000")).toBeTruthy();
    const rows = screen.getAllByRole("listitem");
    expect(rows[0]?.getAttribute("aria-label")).toBe("Rent: 1,200, 60%");
    expect(screen.getByText("Total")).toBeTruthy();
    act(() => rows[1]?.focus());
    // The middle trades the total for the focused part's share and name.
    expect(screen.queryByText("Total")).toBeNull();
    expect(screen.queryByText("2,000")).toBeNull();
  });

  it("moves between parts with the arrow keys from one tab stop", () => {
    render(<DonutChart title="Spending" data={parts} format={format} />);
    const rows = screen.getAllByRole("listitem");
    expect(rows.map((row) => row.tabIndex)).toEqual([0, -1, -1]);
    act(() => rows[0]?.focus());
    fireEvent.keyDown(rows[0] as HTMLElement, { key: "ArrowDown" });
    expect(document.activeElement).toBe(rows[1]);
  });

  it("refuses negative parts with an error", () => {
    render(
      <DonutChart title="Spending" data={[{ label: "Rent", value: -1 }]} />,
    );
    expect(screen.getByRole("alert").textContent).toContain("zero or more");
  });
});

const week = ["Mon", "Tue", "Wed"];
const hours = ["9a", "12p", "3p", "6p"];
const grid = [
  [1, 0, 2, 5],
  [0, 3, null, 1],
  [2, 2, 4, 8],
];

describe("DotMatrix", () => {
  it("is one tab stop, on the largest value", () => {
    render(
      <DotMatrix
        title="Week"
        rows={week}
        columns={hours}
        values={grid}
        format={format}
      />,
    );
    const cells = screen.getAllByRole("gridcell");
    expect(cells).toHaveLength(12);
    expect(cells.filter((cell) => cell.tabIndex === 0)).toHaveLength(1);
    expect(cells[11]?.tabIndex).toBe(0);
  });

  it("moves across and down with the arrow keys and reads the cell", () => {
    const { container } = render(
      <DotMatrix
        title="Week"
        rows={week}
        columns={hours}
        values={grid}
        format={format}
      />,
    );
    const cells = screen.getAllByRole("gridcell");
    act(() => cells[11]?.focus());
    expect(readout(container)).toBe("8Wed, 6p");
    fireEvent.keyDown(cells[11] as Element, { key: "ArrowUp" });
    expect(readout(container)).toBe("1Tue, 6p");
    fireEvent.keyDown(document.activeElement as Element, { key: "ArrowLeft" });
    expect(readout(container)).toBe("No readingTue, 3p");
    fireEvent.keyDown(document.activeElement as Element, { key: "Home" });
    expect(readout(container)).toBe("0Tue, 9a");
    expect(document.activeElement?.getAttribute("aria-label")).toBe(
      "Tue, 9a: 0",
    );
  });

  it("reads the cell a mouse hovers", () => {
    const { container } = render(
      <DotMatrix title="Week" rows={week} columns={hours} values={grid} />,
    );
    fireEvent.pointerOver(screen.getAllByRole("gridcell")[2] as Element, {
      pointerType: "mouse",
    });
    expect(readout(container)).toBe("2Mon, 3p");
  });

  it("labels the columns showTick picks, wherever the columns start", () => {
    const early = ["5a", "6a", "7a", "8a", "9a", "10a", "11a"];
    const { container } = render(
      <DotMatrix
        title="Week"
        rows={["Mon"]}
        columns={early}
        values={[[1, 2, 3, 4, 5, 6, 7]]}
        showTick={(column) => (column + 5) % 3 === 0}
      />,
    );
    const labels = [...container.querySelectorAll("svg text")].map(
      (label) => label.textContent,
    );
    expect(labels).toEqual(["Mon", "6a", "9a"]);
  });
});

describe("CalendarHeatmap", () => {
  const days = Array.from({ length: 28 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 1, 1 + i)).toISOString().slice(0, 10),
    value: (i * 7) % 11,
  }));

  it("draws a cell per day, the last day holding the tab stop", () => {
    render(<CalendarHeatmap title="Activity" data={days} format={format} />);
    const cells = screen.getAllByRole("gridcell");
    expect(cells).toHaveLength(28);
    const stop = cells.find((cell) => cell.tabIndex === 0);
    expect(stop?.getAttribute("aria-label")).toBe("Sat, Feb 28, 2026: 2");
  });

  it("moves by week across and by day down", () => {
    const { container } = render(
      <CalendarHeatmap title="Activity" data={days} format={format} />,
    );
    const stop = screen
      .getAllByRole("gridcell")
      .find((cell) => cell.tabIndex === 0);
    if (!stop) {
      throw new Error("The grid has no tab stop.");
    }
    act(() => stop.focus());
    fireEvent.keyDown(stop, { key: "ArrowLeft" });
    expect(readout(container)).toBe("8Sat, Feb 21, 2026");
    fireEvent.keyDown(document.activeElement as Element, { key: "ArrowUp" });
    expect(readout(container)).toBe("1Fri, Feb 20, 2026");
    fireEvent.keyDown(document.activeElement as Element, { key: "Home" });
    expect(readout(container)).toBe("0Sun, Feb 1, 2026");
  });

  it("shades days on the sequential ramp, and empty days with the surface", () => {
    render(<CalendarHeatmap title="Activity" data={days} />);
    const fills = new Set(
      screen.getAllByRole("gridcell").map((cell) => cell.getAttribute("fill")),
    );
    expect(fills).toContain("var(--ivy-data-ramp-5)");
    expect(fills).toContain("var(--ivy-surface-selected)");
  });

  it("is empty with no readings", () => {
    render(<CalendarHeatmap title="Activity" data={[]} />);
    expect(screen.getByText("Nothing to show yet.")).toBeTruthy();
  });

  it("writes each day with a formatter in the reader's own zone", () => {
    const zone = process.env.TZ;
    try {
      // West of UTC, where midnight UTC is the day before, and far enough
      // east that noon UTC is the day after.
      for (const reader of ["America/Los_Angeles", "Pacific/Auckland"]) {
        process.env.TZ = reader;
        const plain = new Intl.DateTimeFormat("en-US", {
          month: "short",
          day: "numeric",
        });
        const { container, unmount } = render(
          <CalendarHeatmap
            title="Activity"
            data={days}
            format={format}
            formatDate={(value) => plain.format(new Date(value))}
          />,
        );
        const stop = screen
          .getAllByRole("gridcell")
          .find((cell) => cell.tabIndex === 0);
        expect(stop?.getAttribute("aria-label")).toBe("Feb 28: 2");
        chartTable();
        expect(screen.getByRole("cell", { name: "Feb 1" })).toBeTruthy();
        expect(container.textContent).toContain("from Feb 1 to Feb 28");
        act(() => stop?.focus());
        expect(readout(container)).toBe("2Feb 28");
        unmount();
      }
    } finally {
      if (zone === undefined) {
        delete process.env.TZ;
      } else {
        process.env.TZ = zone;
      }
    }
  });
});

describe("squarify", () => {
  it("fills the box with tiles whose areas are their shares", () => {
    const tiles = squarify([6, 6, 4, 3, 2, 2, 1], 600, 400);
    const area = (index: number) =>
      (tiles[index]?.width ?? 0) * (tiles[index]?.height ?? 0);
    expect(tiles.reduce((sum, _, i) => sum + area(i), 0)).toBeCloseTo(240_000);
    expect(area(0) / area(6)).toBeCloseTo(6);
    for (const tile of tiles) {
      expect(tile.x + tile.width).toBeLessThanOrEqual(600 + 1e-6);
      expect(tile.y + tile.height).toBeLessThanOrEqual(400 + 1e-6);
    }
  });

  it("keeps tiles close to square", () => {
    const tiles = squarify([1, 1, 1, 1], 200, 200);
    for (const tile of tiles) {
      expect(tile.width / tile.height).toBeCloseTo(1);
    }
  });
});

describe("Treemap", () => {
  const parts = [
    { label: "Apples", value: 40 },
    { label: "Plums", value: 25 },
    { label: "Pears", value: 20 },
    { label: "Figs", value: 15 },
  ];

  it("lays out a tile per part, largest first, and reads one on focus", () => {
    const { container } = render(
      <Treemap title="Mix" data={parts} format={format} />,
    );
    const tiles = screen.getAllByRole("listitem");
    expect(tiles.map((tile) => tile.getAttribute("data-mark"))).toEqual([
      "Apples",
      "Plums",
      "Pears",
      "Figs",
    ]);
    expect(readout(container)).toBe("100 in all");
    act(() => tiles[2]?.focus());
    expect(readout(container)).toBe("20%Pears · 20");
    fireEvent.keyDown(tiles[2] as Element, { key: "End" });
    expect(readout(container)).toBe("15%Figs · 15");
  });

  it("keeps a sliver inside the plot, bare, and reachable by keyboard", () => {
    const { container } = render(
      <Treemap
        title="Mix"
        data={[
          { label: "A", value: 1000 },
          { label: "B", value: 1 },
        ]}
        format={format}
      />,
    );
    const [big, sliver] = screen.getAllByRole("listitem");
    const place = (tile: HTMLElement | undefined, side: string) =>
      Number.parseFloat(tile?.style.getPropertyValue(`--x-${side}`) ?? "");
    expect(place(sliver, "left") + place(sliver, "width")).toBeLessThanOrEqual(
      testWidth,
    );
    expect(place(sliver, "width")).toBeGreaterThanOrEqual(0);
    // No key, name or share to hold its box open past its share.
    expect(sliver?.children).toHaveLength(0);
    expect(big?.children.length).toBeGreaterThan(0);
    expect(sliver?.className).not.toBe(big?.className);
    act(() => big?.focus());
    fireEvent.keyDown(big as Element, { key: "ArrowDown" });
    expect(document.activeElement).toBe(sliver);
    expect(readout(container)).toBe("0%B · 1");
  });

  it("groups parts under minShare into one other tile, last", () => {
    const { container } = render(
      <Treemap
        title="Mix"
        data={[
          ...parts,
          { label: "Quince", value: 2 },
          { label: "Medlars", value: 1 },
        ]}
        minShare={0.05}
        format={format}
      />,
    );
    const tiles = screen.getAllByRole("listitem");
    expect(tiles.map((tile) => tile.getAttribute("data-mark"))).toEqual([
      "Apples",
      "Plums",
      "Pears",
      "Figs",
      "Other",
    ]);
    expect(tiles[4]?.style.getPropertyValue("--x-backgroundColor")).toContain(
      "var(--ivy-data-other)",
    );
    act(() => tiles[4]?.focus());
    expect(readout(container)).toBe("3%Other (2 parts) · 3");
  });

  it("leaves a lone part under minShare its own tile", () => {
    render(
      <Treemap
        title="Mix"
        data={[...parts, { label: "Quince", value: 2 }]}
        minShare={0.05}
      />,
    );
    expect(
      screen.getAllByRole("listitem").map((tile) => tile.dataset.mark),
    ).toContain("Quince");
  });
});

describe("Sankey", () => {
  it("draws its flows and reads one on focus", () => {
    const { container } = render(
      <Sankey
        title="Budget"
        nodes={[{ name: "Salary" }, { name: "Rent" }, { name: "Savings" }]}
        links={[
          { source: 0, target: 1, value: 1200 },
          { source: 0, target: 2, value: 800 },
        ]}
        format={format}
      />,
    );
    const marks = screen.getAllByRole("img");
    expect(marks.map((mark) => mark.getAttribute("aria-label"))).toEqual([
      "Salary to Rent: 1,200",
      "Salary to Savings: 800",
      "Salary: 2,000",
      "Rent: 1,200",
      "Savings: 800",
    ]);
    act(() => marks[0]?.focus());
    expect(readout(container)).toBe("1,200Salary to Rent");
  });
});

describe("Sparkline", () => {
  it("names itself and reports the reading the keyboard chooses", () => {
    const onInspect = vi.fn();
    render(
      <Sparkline
        label="Requests"
        values={[3, 5, null, 4]}
        onInspect={onInspect}
      />,
    );
    const line = screen.getByRole("img", { name: "Requests" });
    expect(line.getAttribute("tabindex")).toBe("0");
    fireEvent.keyDown(line, { key: "ArrowLeft" });
    expect(onInspect).toHaveBeenLastCalledWith(1, true);
    fireEvent.keyDown(line, { key: "ArrowLeft" });
    expect(onInspect).toHaveBeenLastCalledWith(0, true);
  });

  it("says when there is nothing to draw", () => {
    render(<Sparkline label="Requests" values={[null, null]} />);
    expect(screen.getByText("No readings")).toBeTruthy();
  });

  it("fades and dashes a line that is no longer current", () => {
    const { container, rerender } = render(
      <Sparkline label="Requests" values={[3, 5, 4]} />,
    );
    const line = () =>
      container.querySelector('path[fill="none"]') as SVGPathElement;
    expect(line().getAttribute("opacity")).toBeNull();
    rerender(<Sparkline label="Requests" values={[3, 5, 4]} stale />);
    expect(line().getAttribute("opacity")).toBe("0.45");
    expect(line().getAttribute("stroke-dasharray")).toBe("3 3");
  });
});

describe("SmallMultiples", () => {
  it("reads each row's latest value and change", () => {
    render(
      <SmallMultiples
        label="Response time"
        format={format}
        rows={[
          {
            name: "Search",
            values: [120, 140, 130],
            current: "130",
            change: { label: "+8%", sentiment: "negative", score: 8 },
          },
          {
            name: "Checkout",
            values: [80, 85, 90],
            current: "90",
            change: { label: "+12%", sentiment: "negative", score: 12 },
          },
        ]}
        order="change"
      />,
    );
    const rows = screen.getAllByRole("listitem");
    expect(rows[0]?.textContent).toContain("Checkout");
    expect(rows[1]?.textContent).toContain("Search");
    expect(rows[1]?.textContent).toContain("+8%");
  });
});

describe("RangeRows", () => {
  it("names each end of a range for screen readers", () => {
    render(
      <RangeRows
        label="Latency"
        format={(value) => `${value} ms`}
        names={{ low: "Median", high: "p95", previous: "p95 last week" }}
        rows={[{ name: "Search", low: 40, high: 210, previous: 180 }]}
      />,
    );
    // The scale row is hidden, so the first item is the first range.
    const row = screen.getAllByRole("listitem")[0];
    expect(row?.textContent).toContain("Median 40 ms");
    expect(row?.textContent).toContain("p95 210 ms");
  });
});

describe("TrendChart", () => {
  const start = Date.UTC(2026, 2, 4, 9);
  const points = [12, 18, null, 15, 21].map(
    (value, i) => [start + i * 3_600_000, value] as const,
  );
  const formatTime = (value: number | string | Date) =>
    new Date(value).toISOString().slice(11, 16);

  it("reads the latest reading until inspected, then the inspected one", () => {
    const { container } = render(
      <TrendChart
        title="Queue depth"
        points={points}
        format={format}
        formatTime={formatTime}
      />,
    );
    expect(readout(container)).toBe("21Latest, 13:00");
    const plot = screen.getByRole("group", { name: "Queue depth" });
    fireEvent.keyDown(plot, { key: "Home" });
    expect(readout(container)).toBe("12" + "09:00");
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(readout(container)).toBe("No reading11:00");
  });

  it("stretches the scale to a threshold above every reading", () => {
    const { container } = render(
      <TrendChart
        title="Queue depth"
        points={points}
        threshold={{ value: 40, label: "Limit" }}
        format={format}
        formatTime={formatTime}
      />,
    );
    expect(screen.getByText("Limit")).toBeTruthy();
    const labels = [...container.querySelectorAll("svg text")].map(
      (tick) => tick.textContent,
    );
    expect(labels).toContain("40");
  });

  it("ticks the value axis in its own unit and form", () => {
    const gib = 1024 ** 3;
    const { container } = render(
      <TrendChart
        title="Memory"
        points={[
          [start, 1.2 * gib],
          [start + 3_600_000, 3.4 * gib],
        ]}
        format={(value) => `${(value / gib).toFixed(2)} GiB`}
        formatAxis={(value) => `${value / gib} GiB`}
        unit={gib}
        formatTime={formatTime}
      />,
    );
    const labels = [...container.querySelectorAll("svg text")].map(
      (tick) => tick.textContent,
    );
    expect(labels).toEqual(
      expect.arrayContaining(["0 GiB", "1 GiB", "2 GiB", "3 GiB", "4 GiB"]),
    );
    expect(readout(container)).toBe("3.40 GiBLatest, 10:00");
  });

  it("shades and names the stretches without readings", () => {
    const { container } = render(
      <TrendChart
        title="Queue depth"
        points={points}
        format={format}
        formatTime={formatTime}
        window={[start - 2 * 3_600_000, start + 4 * 3_600_000]}
        gap={3_600_000 * 1.5}
        markGaps
      />,
    );
    // Before the first reading, and across the missing one.
    expect(container.querySelectorAll('rect[fill^="url("]')).toHaveLength(2);
    expect(screen.getByText("No readings")).toBeTruthy();
  });

  it("draws readings that are not current faded, and says so at rest", () => {
    const { container } = render(
      <TrendChart
        title="Queue depth"
        points={points}
        format={format}
        formatTime={formatTime}
        stale
      />,
    );
    expect(readout(container)).toBe("21Last reading, 13:00");
    expect(container.querySelector("polyline")?.getAttribute("opacity")).toBe(
      "0.45",
    );
    // The latest marker is a ring in the line's color.
    expect(
      container.querySelector('circle[fill="var(--ivy-surface-raised)"]'),
    ).toBeTruthy();
  });

  it("rests a stale chart on its last reading, past the missing ones", () => {
    const { container } = render(
      <TrendChart
        title="Queue depth"
        points={[...points, [start + 5 * 3_600_000, null]]}
        format={format}
        formatTime={formatTime}
        stale
      />,
    );
    expect(readout(container)).toBe("21Last reading, 13:00");
  });

  it("shades the part of a long window its marks cover", () => {
    const { container } = render(
      <TrendChart
        title="Queue depth"
        points={points}
        format={format}
        formatTime={formatTime}
        annotations={[
          {
            start: start + 3 * 3_600_000,
            end: start + 3 * 3_600_000,
            label: "Release",
          },
        ]}
        annotationKey="Releases, last two hours"
        annotationsSince={start + 2 * 3_600_000}
      />,
    );
    expect(screen.getByText("Releases, last two hours")).toBeTruthy();
    expect(
      container.querySelector('rect[opacity="0.04"]')?.getAttribute("x"),
    ).toBeTruthy();
  });

  it("draws a forecast dashed, rests on the latest reading, and names it", () => {
    const later = [27, 31].map(
      (value, i) => [start + (5 + i) * 3_600_000, value] as const,
    );
    const { container } = render(
      <TrendChart
        title="Queue depth"
        points={[...points, ...later]}
        band={later.map(([at, value]) => [at, value - 4, value + 4])}
        forecast={{ from: start + 4 * 3_600_000 }}
        threshold={{ value: 40, label: "Limit" }}
        previous={later.map(([at, value]) => [at, value - 10])}
        annotations={[
          {
            start: start + 6 * 3_600_000,
            end: start + 6 * 3_600_000,
            label: "Sale starts",
          },
        ]}
        annotationsSince={start + 3 * 3_600_000}
        format={format}
        formatTime={formatTime}
      />,
    );
    expect(readout(container)).toBe("21Latest, 13:00");
    // The dashed run starts at the last reading, so the line has no break.
    const dashed = container.querySelectorAll("polyline[data-forecast]");
    expect(dashed).toHaveLength(1);
    expect(dashed[0]?.getAttribute("points")?.split(" ")).toHaveLength(3);
    expect(screen.getByRole("list", { name: "Legend" }).textContent).toContain(
      "Forecast",
    );
    const plot = screen.getByRole("group", { name: "Queue depth" });
    fireEvent.keyDown(plot, { key: "End" });
    // The forecast composes with the spread, the period before and a mark.
    expect(readout(container)).toBe(
      "3115:00 · Forecast · 27–35 range · 21 period before · Sale starts at 15:00",
    );
    expect(screen.getByText(/ Scale /).textContent).toContain(
      " Forecast after 13:00 is drawn as a dashed line.",
    );
    const heads = [...chartTable().querySelectorAll("th")].map(
      (th) => th.textContent,
    );
    expect(heads).toContain("Forecast");
  });

  it("describes one line and the period before in whole sentences", () => {
    render(
      <TrendChart
        title="Queue depth"
        points={points}
        previous={points.map(([at, value]) => [at, value && value - 2])}
        previousLabel="Last week"
        format={format}
        formatTime={formatTime}
      />,
    );
    const description = screen.getByText(/ Scale /).textContent;
    expect(description).toMatch(/^Line\. Scale /);
    expect(description).toContain(" Last week is drawn as a dashed line.");
  });

  it("names its marks by their key, however the key is phrased", () => {
    const at = points[2]?.[0] ?? 0;
    render(
      <TrendChart
        title="Queue depth"
        points={points}
        annotations={[
          { start: at, end: at, label: "v1.2" },
          { start: at + 1, end: at + 1, label: "v1.3" },
        ]}
        annotationKey="Releases, last day"
        format={format}
        formatTime={formatTime}
      />,
    );
    expect(screen.getByText(/ Scale /).textContent).toContain(
      " Releases, last day: 2 marks.",
    );
  });

  it("draws a logarithmic scale before any reading arrives", () => {
    render(
      <TrendChart
        title="Probe"
        points={[]}
        format={format}
        scale="log"
        state="loading"
      />,
    );
    expect(screen.getByRole("figure", { name: "Probe" })).toBeTruthy();
  });

  it("compares several series at one time", () => {
    const { container } = render(
      <TrendComparison
        title="Queues"
        series={[
          { name: "Mail", points },
          { name: "Jobs", points: points.map(([at, v]) => [at, v && v * 2]) },
        ]}
        format={format}
        formatTime={formatTime}
      />,
    );
    expect(readout(container)).toBe("Latest21Mail42Jobs");
    fireEvent.keyDown(screen.getByRole("group", { name: "Queues" }), {
      key: "Home",
    });
    expect(readout(container)).toBe("09:0012Mail24Jobs");
  });
});

it("limits the calendar total and ramp to the requested dates", () => {
  const { container } = render(
    <CalendarHeatmap
      title="Days"
      data={[
        { date: "2026-02-01", value: 90 },
        { date: "2026-02-02", value: 2 },
        { date: "2026-02-03", value: 3 },
      ]}
      range={["2026-02-02", "2026-02-03"]}
    />,
  );
  expect(readout(container)).toBe("5 in all");
  expect(
    screen.getByRole("gridcell", { name: /Feb 3/ }).getAttribute("fill"),
  ).toBe("var(--ivy-data-ramp-5)");
});
it("distinguishes an observed zero from a gap in a quiet calendar", () => {
  render(
    <CalendarHeatmap
      title="Days"
      data={[{ date: "2026-02-01", value: 0 }]}
      range={["2026-02-01", "2026-02-02"]}
    />,
  );
  const gap = screen.getByRole("gridcell", { name: /No reading/ });
  expect(gap.getAttribute("fill")).not.toBe(
    screen.getByRole("gridcell", { name: /: 0$/ }).getAttribute("fill"),
  );
});
it("keeps offsetting stack parts in the table", () => {
  render(
    <BarChart
      title="Changes"
      data={[{ month: "Jan", north: 5, south: -5 }]}
      x="month"
      series={series}
      stacked
    />,
  );
  expect(chartTable().textContent).toContain("−5");
});

it("shows zero rows as text when a log axis cannot be drawn", () => {
  render(
    <RangeRows
      label="Time"
      format={String}
      names={{ low: "Low", high: "High", previous: "Previous" }}
      rows={[{ name: "North", low: 0, high: 0 }]}
    />,
  );
  expect(screen.getByText("North")).toBeTruthy();
  expect(screen.getByText(/No positive readings/)).toBeTruthy();
});

describe("Histogram", () => {
  it("bins edges once, counts missing separately and compares samples strictly", () => {
    const { container } = render(
      <Histogram
        title="Duration"
        samples={[0, 10, 10, 20, null, Number.NaN]}
        edges={[0, 10, 20]}
        target={10}
      />,
    );
    expect(readout(container)).toContain(
      "Median 10 · 4 samples · 2 missing · 1 (25%) above 10",
    );
    const first = screen.getByRole("img", { name: /0 to under 10, 1 / });
    fireEvent.keyDown(first, { key: "End" });
    expect(readout(container)).toContain("3 (75%) · 100% cumulative");
    fireEvent.keyDown(document.activeElement ?? first, { key: "Home" });
    expect(readout(container)).toContain("1 (25%) · 25% cumulative");
    expect(chartTable().textContent).toContain("10 to 20375%100%");
  });
  it("rejects uneven, unordered and incomplete boundaries", () => {
    const show = (edges: Array<number>) => (
      <Histogram title="Duration" samples={[1, 4]} edges={edges} />
    );
    const { rerender } = render(show([0, 1, 4]));
    expect(screen.getByRole("alert").textContent).toContain("equally spaced");
    rerender(show([0, 2, 2]));
    expect(screen.getByRole("alert")).toBeTruthy();
    rerender(show([0, 2, 3, 4]));
    expect(screen.getByRole("alert")).toBeTruthy();
    rerender(show([0, 2]));
    expect(screen.getByRole("alert").textContent).toContain("every sample");
  });
  it("keeps a constant series and omits a verdict without a target", () => {
    const { container, rerender } = render(
      <Histogram title="Tasks" samples={[2, 2]} edges={[0, 1, 2]} />,
    );
    expect(readout(container)).toBe("Median 2 · 2 samples");
    rerender(<Histogram title="Tasks" samples={[null]} edges={[0, 1, 2]} />);
    expect(container.querySelector('[data-state="empty"]')).toBeTruthy();
  });
});

describe("Heatmap", () => {
  const categories = [
    { id: "n", label: "North" },
    { id: "s", label: "South" },
  ];
  const show = (values: Array<Array<number | null>>) => (
    <Heatmap
      title="Trips"
      columns={categories}
      rows={categories}
      values={values}
    />
  );
  it("navigates within rows and down columns, preserving gaps and zeros", () => {
    const { container } = render(
      show([
        [0, null],
        [4, 8],
      ]),
    );
    const cells = Array.from(
      screen.getByRole("grid").querySelectorAll<HTMLElement>("[data-mark]"),
    );
    expect(cells.filter((cell) => cell.tabIndex === 0)).toHaveLength(1);
    fireEvent.keyDown(cells[0]!, { key: "End" });
    expect(readout(container)).toContain("No reading");
    fireEvent.keyDown(cells[1]!, { key: "ArrowDown" });
    expect(readout(container)).toContain("8South · South");
    fireEvent.keyDown(cells[3]!, { key: "Home" });
    expect(readout(container)).toContain("4South · North");
    fireEvent.keyDown(cells[2]!, { key: "ArrowUp" });
    expect(readout(container)).toContain("0North · North");
    expect(chartTable().textContent).toContain("NorthSouthNo reading");
  });
  it("distinguishes known zeros from an empty or invalid matrix", () => {
    const { rerender } = render(
      show([
        [0, 0],
        [0, 0],
      ]),
    );
    expect(screen.getByRole("grid")).toBeTruthy();
    rerender(
      show([
        [null, null],
        [null, null],
      ]),
    );
    expect(screen.queryByRole("grid")).toBeNull();
    rerender(show([[0, 1], [2]]));
    expect(screen.getByRole("alert")).toBeTruthy();
    rerender(
      show([
        [0, 1],
        [2, -1],
      ]),
    );
    expect(screen.getByRole("alert")).toBeTruthy();
  });
});

it("leaves a gap between isolated spark bars and uses a shared zero", () => {
  const { container } = render(
    <Sparkline label="Requests" variant="bar" values={[-2, null, 2]} />,
  );
  const bars = container.querySelectorAll("rect");
  expect(bars).toHaveLength(2);
  expect(bars[0]?.getAttribute("y")).toBe("20");
  expect(
    screen.getByRole("img", { name: /Requests, 3 periods, first -2, last 2/ }),
  ).toBeTruthy();
});

it("pairs a trend with previous values, ranges and events between samples", () => {
  const { container } = render(
    <TrendChart
      title="Traffic"
      points={[
        [0, 1],
        [10, 2],
      ]}
      previous={[
        [0, 3],
        [10, 4],
      ]}
      band={[
        [0, 1, 3],
        [10, 2, 4],
      ]}
      annotations={[{ start: 5, end: 5, label: "Restart" }]}
      formatTime={(at) => `Time ${at}`}
      format={format}
    />,
  );
  const table = chartTable();
  expect(table.textContent).toContain("Period beforeLowHighEvents");
  expect(table.textContent).toContain("Time 5No reading");
  expect(table.textContent).toContain("Restart at Time 5");
  const event = screen.getByText("Restart at Time 5", { selector: "button" });
  fireEvent.focus(event);
  expect(readout(container)).toContain("No reading");
  expect(readout(container)).toContain("Restart at Time 5");
  fireEvent.keyDown(event, { key: "Escape" });
  expect(readout(container)).not.toContain("Restart");
});

describe("WaterfallChart", () => {
  const month = [
    { label: "Sales", delta: 3200 },
    { label: "Refunds", delta: -400 },
    { label: "Gross", subtotal: true as const },
    { label: "Rent", delta: -1500 },
  ];

  it("draws the opening total, each step and the closing total, joined by hairlines", () => {
    const { container } = render(
      <WaterfallChart
        title="Cash"
        data={month}
        start={1000}
        startLabel="Opening"
        endLabel="Closing"
        format={format}
      />,
    );
    const bars = [
      ...container.querySelectorAll(".recharts-bar-rectangle path"),
    ].map((bar) => bar.getAttribute("fill"));
    expect(bars).toEqual([
      "var(--ivy-data-other)",
      "var(--ivy-data-rise)",
      "var(--ivy-data-fall)",
      "var(--ivy-data-other)",
      "var(--ivy-data-fall)",
      "var(--ivy-data-other)",
    ]);
    expect(
      container.querySelectorAll(".recharts-bar-rectangle line"),
    ).toHaveLength(5);
    expect(ticks(container).map((tick) => tick.label)).toContain("Opening");
  });

  it("reads a change with the running total after it, and a total alone", () => {
    const { container } = render(
      <WaterfallChart
        title="Cash"
        data={month}
        start={1000}
        startLabel="Opening"
        endLabel="Closing"
        format={format}
      />,
    );
    expect(readout(container)).toBe("Net change +1,300");
    const plot = screen.getByRole("group", { name: "Cash" });
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(readout(container)).toBe("1,000Opening");
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(readout(container)).toBe("+3,200Sales · running total 4,200");
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(readout(container)).toBe("−400Refunds · running total 3,800");
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(readout(container)).toBe("3,800Gross");
    fireEvent.keyDown(plot, { key: "End" });
    expect(readout(container)).toBe("2,300Closing");
  });

  it("ends at the last step without a closing total", () => {
    const { container } = render(
      <WaterfallChart
        title="Cash"
        data={month}
        start={1000}
        end={false}
        format={format}
      />,
    );
    expect(
      container.querySelectorAll(".recharts-bar-rectangle path"),
    ).toHaveLength(5);
    const plot = screen.getByRole("group", { name: "Cash" });
    fireEvent.keyDown(plot, { key: "End" });
    expect(readout(container)).toBe("−1,500Rent · running total 2,300");
  });

  it("carries the scale and a zero line below zero when the total crosses it", () => {
    const { container } = render(
      <WaterfallChart
        title="Cash"
        data={[
          { label: "Costs", delta: -900 },
          { label: "Sales", delta: 600 },
        ]}
        start={400}
        format={format}
      />,
    );
    expect(ticks(container).map((tick) => tick.label)).toContain("−400");
    expect(container.querySelector(".recharts-reference-line")).not.toBeNull();
    const plot = screen.getByRole("group", { name: "Cash" });
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(readout(container)).toBe("−900Costs · running total −500");
    fireEvent.keyDown(plot, { key: "End" });
    expect(readout(container)).toBe("100End");
  });

  it("is empty with no changes", () => {
    render(<WaterfallChart title="Cash" data={[]} start={1000} />);
    expect(screen.getByText("Nothing to show yet.")).toBeTruthy();
  });
});

describe("FunnelChart", () => {
  const signups = [
    { label: "Visited", value: 12_000 },
    { label: "Signed up", value: 4800 },
    { label: "Paid", value: 1200 },
  ];

  it("writes each stage's value and the share it kept", () => {
    render(<FunnelChart title="Sign-ups" stages={signups} format={format} />);
    const stages = screen.getAllByRole("listitem");
    expect(stages.map((stage) => stage.getAttribute("aria-label"))).toEqual([
      "Visited: 12,000",
      "Signed up: 4,800, 40% of Visited, 7,200 dropped",
      "Paid: 1,200, 25% of Signed up, 10% of Visited, 3,600 dropped",
    ]);
    expect(stages[1]?.textContent).toBe("Signed up40%4,800");
  });

  it("reads the stage it is given, from the previous stage and the first", () => {
    const { container } = render(
      <FunnelChart title="Sign-ups" stages={signups} format={format} />,
    );
    expect(readout(container)).toBe("10% of Visited reached Paid");
    const stages = screen.getAllByRole("listitem");
    expect(stages.map((stage) => stage.tabIndex)).toEqual([0, -1, -1]);
    act(() => stages[0]?.focus());
    expect(readout(container)).toBe("12,000Visited");
    fireEvent.keyDown(stages[0] as HTMLElement, { key: "ArrowDown" });
    expect(readout(container)).toBe("4,800Signed up · 40% of Visited");
    fireEvent.keyDown(stages[1] as HTMLElement, { key: "End" });
    expect(readout(container)).toBe(
      "1,200Paid · 25% of Signed up · 10% of Visited",
    );
  });

  it("refuses a negative stage with an error, and is empty with none", () => {
    const { unmount } = render(
      <FunnelChart
        title="Sign-ups"
        stages={[{ label: "Visited", value: -1 }]}
      />,
    );
    expect(screen.getByRole("alert").textContent).toBe(
      "Every stage must be a number of zero or more.",
    );
    unmount();
    render(<FunnelChart title="Sign-ups" stages={[]} />);
    expect(screen.getByText("Nothing to show yet.")).toBeTruthy();
  });
});

describe("ScatterChart", () => {
  const shops = [
    { name: "Elm Row", spend: 3, revenue: 40, size: 1, region: "North" },
    { name: "Quay Lane", spend: 1, revenue: 20, size: 4, region: "South" },
    { name: "Mill Yard", spend: 5, revenue: 60, size: 2, region: "North" },
    { name: "Unopened", spend: null, revenue: 10, size: 1, region: "South" },
  ];
  const axes = {
    x: "spend",
    y: "revenue",
    xLabel: "Spend",
    yLabel: "Revenue",
    format,
  } as const;

  it("draws a point for each datum with both values and says what it left out", () => {
    const { container } = render(
      <ScatterChart title="Shops" data={shops} {...axes} />,
    );
    expect(container.querySelectorAll("circle[data-point]")).toHaveLength(3);
    expect(container.textContent).toContain(
      "1 without both values is left out.",
    );
    expect(readout(container)).toBe("3 points");
  });

  it("reads the points from left to right with the arrow keys", () => {
    const { container } = render(
      <ScatterChart
        title="Shops"
        data={shops}
        {...axes}
        describe={(datum) => String(datum.name)}
      />,
    );
    const plot = screen.getByRole("group", { name: "Shops" });
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(readout(container)).toBe("Quay LaneSpend 1 · Revenue 20");
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(readout(container)).toBe("Elm RowSpend 3 · Revenue 40");
    fireEvent.keyDown(plot, { key: "End" });
    expect(readout(container)).toBe("Mill YardSpend 5 · Revenue 60");
    expect(
      container.querySelector("[aria-live]")?.getAttribute("aria-live"),
    ).toBe("polite");
  });

  it("snaps a hovering mouse to the nearest point", () => {
    const { container } = render(
      <ScatterChart
        title="Shops"
        data={shops}
        {...axes}
        describe={(datum) => String(datum.name)}
      />,
    );
    const plot = screen.getByRole("group", { name: "Shops" });
    vi.spyOn(plot, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, testWidth, 240),
    );
    // The top right corner, nearest the largest spend and revenue.
    fireEvent.pointerMove(plot, {
      pointerType: "mouse",
      clientX: testWidth,
      clientY: 0,
    });
    expect(readout(container)).toContain("Mill Yard");
    fireEvent.pointerMove(plot, {
      pointerType: "mouse",
      clientX: 0,
      clientY: 240,
    });
    expect(readout(container)).toContain("Quay Lane");
  });

  it("sizes bubbles by area, and reads the size", () => {
    const { container } = render(
      <ScatterChart
        title="Shops"
        data={shops}
        {...axes}
        size="size"
        sizeLabel="Staff"
      />,
    );
    const radius = (index: number) =>
      Number(
        container
          .querySelector(`circle[data-point="${index}"]`)
          ?.getAttribute("r"),
      );
    // Four times the staff is twice the radius, four times the area.
    expect(radius(1) / radius(0)).toBeCloseTo(2);
    fireEvent.keyDown(screen.getByRole("group", { name: "Shops" }), {
      key: "Home",
    });
    expect(readout(container)).toBe("Spend 1 · Revenue 20 · Staff 4");
  });

  it("fits a least-squares line and names its r in the key", () => {
    const fit = leastSquares([
      [1, 3],
      [2, 5],
      [3, 7],
    ]);
    expect(fit?.slope).toBeCloseTo(2);
    expect(fit?.intercept).toBeCloseTo(1);
    expect(fit?.r).toBeCloseTo(1);
    expect(leastSquares([[1, 1]])).toBeNull();
    expect(
      leastSquares([
        [2, 1],
        [2, 3],
      ]),
    ).toBeNull();
    render(<ScatterChart title="Shops" data={shops} {...axes} trend />);
    expect(screen.getByRole("list", { name: "Legend" }).textContent).toBe(
      "Trend, r = 1.00",
    );
  });

  it("colors each group by its slot and names the groups in a legend", () => {
    const { container } = render(
      <ScatterChart title="Shops" data={shops} {...axes} group="region" />,
    );
    expect(screen.getByRole("list", { name: "Legend" }).textContent).toBe(
      "NorthSouth",
    );
    expect(
      container.querySelector('circle[data-point="1"]')?.getAttribute("fill"),
    ).toBe("var(--ivy-data-2)");
  });

  it("labels only the points the caller names", () => {
    const { container } = render(
      <ScatterChart
        title="Shops"
        data={shops}
        {...axes}
        label={(datum) => (datum.revenue === 60 ? "Mill Yard" : null)}
      />,
    );
    const labels = [...container.querySelectorAll("svg text")].map(
      (label) => label.textContent,
    );
    expect(labels).toContain("Mill Yard");
    expect(labels).not.toContain("Elm Row");
  });

  it("is empty without a point that has both values", () => {
    render(
      <ScatterChart
        title="Shops"
        data={[{ spend: 1, revenue: null }]}
        {...axes}
      />,
    );
    expect(screen.getByText("Nothing to show yet.")).toBeTruthy();
  });
});

describe("StatusHistory", () => {
  const dates = Array.from({ length: 30 }, (_, i) =>
    new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10),
  );
  const checkout = {
    label: "Checkout",
    days: dates.flatMap((date, i) =>
      i === 4
        ? []
        : [
            {
              date,
              state:
                i === 10
                  ? ("down" as const)
                  : i === 20
                    ? ("degraded" as const)
                    : ("up" as const),
              ...(i === 10 ? { note: "Card payments declined" } : {}),
            },
          ],
    ),
  };
  const search = {
    label: "Search",
    days: dates.map((date) => ({ date, state: "up" as const })),
  };
  const formatDate = (value: number | string | Date) =>
    new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(
      new Date(value),
    );

  it("draws a mark per day of the window, the latest holding the tab stop", () => {
    render(
      <StatusHistory
        title="Services"
        rows={[checkout, search]}
        days={30}
        formatDate={formatDate}
      />,
    );
    const cells = screen.getAllByRole("gridcell");
    expect(cells).toHaveLength(60);
    const stop = cells.filter((cell) => cell.tabIndex === 0);
    expect(stop.map((cell) => cell.getAttribute("aria-label"))).toEqual([
      "Checkout, Nov 30: Up",
    ]);
    expect(cells[4]?.dataset.state).toBe("none");
    expect(cells[4]?.getAttribute("aria-label")).toBe(
      "Checkout, Nov 5: No reading",
    );
    expect(cells[10]?.dataset.state).toBe("down");
  });

  it("ends each row with its uptime, of the days with a reading", () => {
    render(
      <StatusHistory title="Services" rows={[checkout, search]} days={30} />,
    );
    const headers = screen.getAllByRole("rowheader");
    // One down day of 29 with a reading.
    expect(headers[0]?.textContent).toContain("96.55% uptime");
    expect(headers[1]?.textContent).toContain("100% uptime");
  });

  it("takes an uptime measured more finely than by the day", () => {
    render(
      <StatusHistory
        title="Services"
        rows={[{ ...checkout, uptime: 0.9987 }]}
        days={30}
      />,
    );
    expect(screen.getByRole("rowheader").textContent).toContain(
      "99.87% uptime",
    );
  });

  it("reads a day's state, row, date and note with the arrow keys", () => {
    const { container } = render(
      <StatusHistory
        title="Services"
        rows={[checkout, search]}
        days={30}
        formatDate={formatDate}
      />,
    );
    expect(readout(container)).toBe("Select a day to read its state.");
    const cells = screen.getAllByRole("gridcell");
    act(() => cells[29]?.focus());
    expect(readout(container)).toBe("UpCheckout · Nov 30");
    fireEvent.keyDown(cells[29] as Element, { key: "Home" });
    expect(readout(container)).toBe("UpCheckout · Nov 1");
    for (let i = 0; i < 10; i++) {
      fireEvent.keyDown(document.activeElement as Element, {
        key: "ArrowRight",
      });
    }
    expect(readout(container)).toBe(
      "DownCheckout · Nov 11 · Card payments declined",
    );
    fireEvent.keyDown(document.activeElement as Element, { key: "ArrowDown" });
    expect(readout(container)).toBe("UpSearch · Nov 11");
    fireEvent.keyDown(document.activeElement as Element, { key: "ArrowDown" });
    expect(readout(container)).toBe("UpSearch · Nov 11");
  });

  it("holds 90 days by default, ending on the latest day", () => {
    render(<StatusHistory title="Services" rows={[search]} />);
    const cells = screen.getAllByRole("gridcell");
    expect(cells).toHaveLength(90);
    expect(cells.filter((cell) => cell.dataset.state === "none")).toHaveLength(
      60,
    );
  });

  it("hatches a row with no readings and says it has none", () => {
    render(
      <StatusHistory
        title="Services"
        rows={[
          {
            label: "Exports",
            days: dates.map((date) => ({ date, state: null })),
          },
        ]}
        days={30}
      />,
    );
    expect(
      screen
        .getAllByRole("gridcell")
        .every((cell) => cell.dataset.state === "none"),
    ).toBe(true);
    expect(screen.getByRole("rowheader").textContent).toContain("No readings");
  });

  it("is empty with no days", () => {
    render(<StatusHistory title="Services" rows={[]} />);
    expect(screen.getByText("Nothing to show yet.")).toBeTruthy();
  });
});
