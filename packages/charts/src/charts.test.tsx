import { DataTable } from "@dxnter/ui";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BarChart } from "./bar-chart.tsx";
import { BoxPlot, quartiles } from "./box-plot.tsx";
import { CalendarHeatmap } from "./calendar-heatmap.tsx";
import { DivergingBarChart } from "./diverging-bar-chart.tsx";
import { DonutChart } from "./donut-chart.tsx";
import { DotMatrix } from "./dot-matrix.tsx";
import { FlameGraph } from "./flame-graph.tsx";
import { numberFormat } from "./format.ts";
import { FunnelChart } from "./funnel-chart.tsx";
import { Heatmap } from "./heatmap.tsx";
import { Histogram } from "./histogram.tsx";
import { useChartCursor } from "./interaction.ts";
import { LanePreview, LaneChart } from "./lane-chart.tsx";
import { Legend } from "./legend.tsx";
import { RangeHistogram } from "./range-histogram.tsx";
import { RangeRows } from "./range-rows.tsx";
import { Sankey } from "./sankey.tsx";
import { leastSquares, ScatterChart } from "./scatter-chart.tsx";
import { SeriesChart } from "./series-chart.tsx";
import { SlopeChart, spread } from "./slope-chart.tsx";
import { SmallMultiples } from "./small-multiples.tsx";
import { Sparkline } from "./sparkline.tsx";
import { StatusHistory } from "./status-history.tsx";
import {
  chartTable,
  hydrate,
  parsed,
  renderAt,
  testWidth,
} from "./test-setup.ts";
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

  it("holds each value flat until the next point with curve step", () => {
    const north = [{ key: "north", label: "North" }];
    const path = (curve: "linear" | "step") => {
      const { container, unmount } = render(
        <SeriesChart
          title="Price"
          data={months}
          x="month"
          series={north}
          curve={curve}
        />,
      );
      const d =
        container.querySelector(".recharts-line-curve")?.getAttribute("d") ??
        "";
      unmount();
      return d.match(/[\d.]+,[\d.]+/g) ?? [];
    };
    // Four points: three slopes, or three flat runs each ending in a jump.
    expect(path("linear")).toHaveLength(4);
    const step = path("step").map((pair) => pair.split(",").map(Number));
    expect(step).toHaveLength(7);
    // Each run leaves its point at that point's height.
    expect(step[1]?.[1]).toBe(step[0]?.[1]);
    expect(step[2]?.[0]).toBe(step[1]?.[0]);
  });

  it("reads the value whose run the pointer is over, not the nearest point", async () => {
    const north = [{ key: "north", label: "North" }];
    const { container, rerender } = render(
      <SeriesChart
        title="Price"
        data={months}
        x="month"
        series={north}
        format={format}
      />,
    );
    await act(async () => {});
    const plot = screen.getByRole("group", { name: "Price" });
    // Past the middle of the run from Feb to Mar, nearer Mar.
    const over = { pointerType: "mouse", clientX: 290, clientY: 100 };
    fireEvent.pointerMove(plot, over);
    expect(readout(container)).toBe("90Mar");
    rerender(
      <SeriesChart
        title="Price"
        data={months}
        x="month"
        series={north}
        format={format}
        curve="step"
      />,
    );
    await act(async () => {});
    fireEvent.pointerMove(plot, over);
    expect(readout(container)).toBe("140Feb");
    // The last point holds the last few pixels before the edge.
    fireEvent.pointerMove(plot, { ...over, clientX: testWidth - 10 });
    expect(readout(container)).toBe("160Apr");
    fireEvent.pointerMove(plot, { ...over, clientX: testWidth - 40 });
    expect(readout(container)).toBe("90Mar");
    expect(
      screen.getByText(/ points, each held until the next, /),
    ).toBeTruthy();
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

  it("draws the period before as a dashed outline before each bar and compares them", () => {
    const sales = [
      { month: "May", now: 7200, before: 7500 },
      { month: "Jun", now: 8640, before: 7710 },
      { month: "Jul", now: 6000, before: 6000 },
    ];
    const { container } = render(
      <BarChart
        title="Sales"
        data={sales}
        x="month"
        series={[{ key: "now", label: "This year" }]}
        previous="before"
        previousLabel="Last year"
        format={format}
      />,
    );
    const bars = [
      ...container.querySelectorAll(".recharts-bar-rectangle path"),
    ];
    expect(bars).toHaveLength(6);
    const outlines = bars.filter(
      (bar) => bar.getAttribute("stroke-dasharray") === "3 2",
    );
    expect(outlines).toHaveLength(3);
    // The outline stands first, to the left of its bar.
    const left = (bar: Element | undefined) =>
      Number(/M\s?([\d.]+)/.exec(bar?.getAttribute("d") ?? "")?.[1]);
    const solid = bars.filter((bar) => !outlines.includes(bar));
    expect(left(outlines[0])).toBeLessThan(left(solid[0]));
    expect(screen.getByRole("list", { name: "Legend" }).textContent).toBe(
      "Last yearThis year",
    );
    const plot = screen.getByRole("group", { name: "Sales" });
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(readout(container)).toBe("7,200May · down 4% from 7,500");
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(readout(container)).toBe("8,640Jun · up 12% from 7,710");
    fireEvent.keyDown(plot, { key: "End" });
    expect(readout(container)).toBe("6,000Jul · level with 6,000");
    expect(screen.getByText(/ Scale | chart of /).textContent).toContain(
      " Last year is drawn as a dashed outline before each bar.",
    );
    const heads = [...chartTable().querySelectorAll("th")].map(
      (th) => th.textContent,
    );
    expect(heads).toEqual(["Category", "This year", "Last year"]);
  });

  it("stands the period before beside a stack, against its total, and leaves it out of grouped bars", () => {
    const stacks = [
      { month: "Jan", north: 60, south: 50, before: 100 },
      { month: "Feb", north: 70, south: 50, before: 100 },
    ];
    const { container, unmount } = render(
      <BarChart
        title="Visits"
        data={stacks}
        x="month"
        series={series}
        stacked
        previous="before"
        format={format}
      />,
    );
    fireEvent.keyDown(screen.getByRole("group", { name: "Visits" }), {
      key: "ArrowRight",
    });
    expect(readout(container)).toBe(
      "Jan110 in all · up 10% from 10060North50South",
    );
    expect(
      container.querySelectorAll('path[stroke-dasharray="3 2"]'),
    ).toHaveLength(2);
    unmount();
    const grouped = render(
      <BarChart
        title="Visits"
        data={stacks}
        x="month"
        series={series}
        previous="before"
        format={format}
      />,
    );
    expect(
      grouped.container.querySelectorAll('path[stroke-dasharray="3 2"]'),
    ).toHaveLength(0);
    expect(screen.getByRole("list", { name: "Legend" }).textContent).toBe(
      "NorthSouth",
    );
  });

  it("draws the buckets still to come as stubs on the baseline", () => {
    const month = [
      { day: "1", orders: 12, before: 10 },
      { day: "2", orders: 18, before: 14 },
      { day: "3", orders: 999, before: 16 },
      { day: "4", orders: null, before: 11 },
    ];
    const { container } = render(
      <BarChart
        title="Orders"
        data={month}
        x="day"
        series={[{ key: "orders", label: "Orders" }]}
        previous="before"
        previousLabel="Last month"
        future={2}
        format={format}
      />,
    );
    const stubs = container.querySelectorAll("rect[data-future]");
    expect(stubs).toHaveLength(2);
    expect(stubs[0]?.getAttribute("height")).toBe("3");
    // A value given for a bucket to come does not stretch the scale.
    const labels = ticks(container).map((tick) => tick.label);
    expect(labels).not.toContain("1,000");
    const plot = screen.getByRole("group", { name: "Orders" });
    fireEvent.keyDown(plot, { key: "End" });
    expect(readout(container)).toBe("Still to come4 · Last month: 11");
    expect(screen.getByText(/ chart of /).textContent).toContain(
      " The last 2 categories are still to come.",
    );
    const table = chartTable();
    expect(table.textContent).toContain("Still to come");
    expect(table.textContent).not.toContain("999");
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
  it("places opposite finite extremes on either side of zero", () => {
    const values = [-Number.MAX_VALUE, 0, Number.MAX_VALUE];
    const { container, rerender } = render(
      <Sparkline label="Change" values={values} />,
    );
    expect(container.querySelector("path[stroke]")?.getAttribute("d")).toMatch(
      / 38 L[^ ]+ 20 L[^ ]+ 2$/,
    );
    rerender(<Sparkline label="Change" variant="bar" values={values} />);
    expect(
      Array.from(container.querySelectorAll("rect"), (bar) =>
        bar.getAttribute("height"),
      ),
    ).toEqual(["18", "0", "18"]);
  });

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

  it("sits in a table cell as an image named by its label, outside the tab order", () => {
    render(
      <DataTable
        aria-label="Requests by service"
        columns={[
          { key: "name", header: "Service", rowHeader: true },
          {
            key: "trend",
            header: "Last 7 days",
            cell: (row) => (
              <div style={{ width: 96 }}>
                <Sparkline
                  label={`${row.name} requests, last 7 days, from 3 to 6`}
                  values={row.values}
                  height={24}
                />
              </div>
            ),
          },
        ]}
        rows={[{ id: "a", name: "Search", values: [3, 5, 4, 6] }]}
        getRowId={(row) => row.id}
      />,
    );
    const line = screen.getByRole("img", {
      name: "Search requests, last 7 days, from 3 to 6",
    });
    expect(line.closest("td")).toBeTruthy();
    expect(line.getAttribute("tabindex")).toBeNull();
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

  it("does not pass invalid dates to a time formatter while empty", () => {
    render(
      <TrendChart
        title="Queue depth"
        points={[]}
        format={format}
        formatTime={formatTime}
      />,
    );
    expect(screen.getByText("Nothing to show yet.")).toBeTruthy();
  });

  it("formats table times only when the table is open", () => {
    const writeTime = vi.fn(formatTime);
    render(
      <TrendChart
        title="Queue depth"
        points={points}
        format={format}
        formatTime={writeTime}
        formatTick={formatTime}
      />,
    );
    const gap = start + 2 * 3_600_000;
    expect(writeTime).not.toHaveBeenCalledWith(gap);
    expect(chartTable().textContent).toContain("11:00No reading");
    expect(writeTime).toHaveBeenCalledWith(gap);
  });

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

  it("mutes the stretch up to since and marks it on the time axis", () => {
    const seen = start + 2.5 * 3_600_000;
    const { container } = render(
      <TrendChart
        title="Queue depth"
        points={points}
        since={{ at: seen }}
        format={format}
        formatTime={formatTime}
        formatTick={formatTime}
      />,
    );
    const before = container.querySelector('g[data-seen="before"]');
    const after = container.querySelector('g[data-seen="after"]');
    expect(before?.getAttribute("opacity")).toBe("0.4");
    expect(after?.getAttribute("opacity")).toBeNull();
    // The two sides meet at the time.
    const clipOf = (group: Element | null) =>
      container.querySelector(
        `${(group?.getAttribute("clip-path") ?? "").slice(4, -1)} rect`,
      );
    const edge = Number(clipOf(before)?.getAttribute("width"));
    expect(Number(clipOf(after)?.getAttribute("x"))).toBe(edge);
    const mark = container.querySelector("g[data-since]");
    expect(mark?.querySelector("line")?.getAttribute("x1")).toBe(String(edge));
    expect(mark?.textContent).toBe("You were here · 11:30");
    // Ticks give way to the mark's label.
    const labels = [...container.querySelectorAll("svg text")].map(
      (text) => text.textContent,
    );
    expect(labels).toEqual(expect.arrayContaining(["09:00", "13:00"]));
    expect(labels).not.toContain("11:00");
    expect(labels).not.toContain("12:00");
    // The latest reading's marker is drawn once, at full strength.
    expect(before?.querySelector("circle")).toBeNull();
    expect(after?.querySelector("circle")).toBeNull();
    expect(container.querySelectorAll("svg circle")).toHaveLength(1);
    expect(readout(container)).toBe("21Latest, 13:00");
    expect(screen.getByText(/ Scale /).textContent).toContain(
      " You were here marks 11:30; the readings up to it are muted.",
    );
  });

  it("keeps since apart from annotationsSince, and works across a forecast", () => {
    const later = [27, 31].map(
      (value, i) => [start + (5 + i) * 3_600_000, value] as const,
    );
    const { container } = render(
      <TrendChart
        title="Queue depth"
        points={[...points, ...later]}
        forecast={{ from: start + 4 * 3_600_000 }}
        since={{ at: start + 3 * 3_600_000, label: "Last opened" }}
        annotationsSince={start + 1 * 3_600_000}
        format={format}
        formatTime={formatTime}
        formatTick={formatTime}
      />,
    );
    // The record's shade starts at its own time.
    expect(container.querySelector('rect[opacity="0.04"]')).toBeTruthy();
    expect(container.querySelector("g[data-since]")?.textContent).toBe(
      "Last opened · 12:00",
    );
    // The dashed forecast is drawn on both sides; the after side shows it.
    expect(
      container.querySelectorAll(
        'g[data-seen="after"] polyline[data-forecast]',
      ),
    ).toHaveLength(1);
    expect(readout(container)).toBe("21Latest, 13:00");
  });

  it("draws no mark for a since outside the window", () => {
    const { container } = render(
      <TrendChart
        title="Queue depth"
        points={points}
        since={{ at: start - 3_600_000 }}
        format={format}
        formatTime={formatTime}
      />,
    );
    expect(container.querySelector("g[data-since]")).toBeNull();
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

  it("names each line at its end, nudged apart with a leader, in place of the key", () => {
    const { container } = render(
      <TrendComparison
        title="Queues"
        series={[
          { name: "Mail", points },
          // Ends one apart from Mail: their names would overlap.
          { name: "Jobs", points: points.map(([at, v]) => [at, v && v + 1]) },
          { name: "Sync", points: points.map(([at, v]) => [at, v && v * 3]) },
        ]}
        labels="end"
        format={format}
        formatTime={formatTime}
      />,
    );
    const labels = [...container.querySelectorAll("g[data-label]")];
    expect(labels.map((label) => label.textContent)).toEqual([
      "Mail",
      "Jobs",
      "Sync",
    ]);
    const y = (label: Element | undefined) =>
      Number(label?.querySelector("text")?.getAttribute("y"));
    expect(Math.abs(y(labels[0]) - y(labels[1]))).toBeGreaterThanOrEqual(16);
    // The two that moved have leaders; the one alone does not.
    expect(labels[0]?.querySelector("line")).toBeTruthy();
    expect(labels[1]?.querySelector("line")).toBeTruthy();
    expect(labels[2]?.querySelector("line")).toBeNull();
    // The names sit past the plot, beside the last reading.
    const x = Number(labels[0]?.querySelector("text")?.getAttribute("x"));
    const lastMarker = [...container.querySelectorAll("circle")].map((c) =>
      Number(c.getAttribute("cx")),
    );
    expect(x).toBeGreaterThan(Math.max(...lastMarker));
    expect(screen.queryByRole("list", { name: "Legend" })).toBeNull();
  });

  it("puts the names in the key when they would crowd the plot", () => {
    const { container } = render(
      <TrendComparison
        title="Queues"
        series={[
          { name: "Mail delivery to customers", points },
          { name: "Jobs", points: points.map(([at, v]) => [at, v && v * 2]) },
        ]}
        labels="end"
        format={format}
        formatTime={formatTime}
      />,
    );
    expect(container.querySelectorAll("g[data-label]")).toHaveLength(0);
    expect(screen.getByRole("list", { name: "Legend" }).textContent).toBe(
      "Mail delivery to customersJobs",
    );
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

describe("BoxPlot", () => {
  it("interpolates quartiles and leaves samples past the whiskers as outliers", () => {
    const stats = quartiles([1, 2, 3, 4, 5, 6, 7, 8, 100]);
    expect(stats).toMatchObject({
      count: 9,
      min: 1,
      q1: 3,
      median: 5,
      q3: 7,
      max: 100,
      low: 1,
      high: 8,
      outliers: [100],
    });
    expect(quartiles([1, 2, 3, 4])?.median).toBe(2.5);
    expect(quartiles([1, 2, 3, 4, 5, 6, 7, 8, 100], Infinity)).toMatchObject({
      high: 100,
      outliers: [],
    });
    expect(quartiles([5, 5, 5], Infinity)).toMatchObject({
      low: 5,
      high: 5,
      outliers: [],
    });
    expect(quartiles([])).toBeNull();
  });

  const services = [
    { label: "Checkout", samples: [1, 2, 3, 4, 5, 6, 7, 8, 100, null] },
    { label: "Search", samples: [10, 12, 14] },
    { label: "Archive", samples: [] },
  ];

  it("reads each group's quartiles and outliers from the keyboard", () => {
    const { container } = render(
      <BoxPlot title="Response time" data={services} format={format} />,
    );
    expect(readout(container)).toBe("3 groups · 12 samples · 1 missing");
    expect(container.querySelectorAll("circle[data-outlier]")).toHaveLength(1);
    const first = screen.getByRole("img", { name: /^Checkout, 9 samples/ });
    fireEvent.focus(first);
    expect(readout(container)).toBe(
      "Checkout9 samples · Min 1 · Q1 3 · Median 5 · Q3 7 · Max 100 · 1 outlier",
    );
    fireEvent.keyDown(first, { key: "ArrowDown" });
    expect(readout(container)).toContain("Search3 samples · Min 10");
    fireEvent.keyDown(document.activeElement ?? first, { key: "End" });
    expect(readout(container)).toBe("ArchiveNo samples");
    expect(chartTable().textContent).toContain("Checkout9135710");
  });

  it("is empty without samples and rejects a negative whisker reach", () => {
    const { container, rerender } = render(
      <BoxPlot title="Response time" data={[{ label: "Idle", samples: [] }]} />,
    );
    expect(container.querySelector('[data-state="empty"]')).toBeTruthy();
    rerender(<BoxPlot title="Response time" data={services} whiskers={-1} />);
    expect(screen.getByRole("alert").textContent).toContain("zero or more");
  });
});

describe("SlopeChart", () => {
  it("moves labels apart within their bounds", () => {
    expect(spread([10, 12, 13], 14, 0, 100)).toEqual([10, 24, 38]);
    expect(spread([96, 95], 14, 0, 100)).toEqual([100, 86]);
    expect(spread([40, 80], 14, 0, 100)).toEqual([40, 80]);
  });

  const sales = [
    { label: "Coats", before: 42, after: 58 },
    { label: "Boots", before: 36, after: 39 },
    { label: "Scarves", before: 28, after: 22 },
    { label: "Unlisted", before: Number.NaN, after: 4 },
  ];
  const axes = ["Q1 2026", "Q2 2026"] as const;

  it("emphasizes the largest change and reads items from the top of the right axis", () => {
    const { container } = render(
      <SlopeChart title="Sales" data={sales} axes={axes} format={format} />,
    );
    expect(readout(container)).toBe("Largest change: Coats +16 (+38%)");
    expect(container.textContent).toContain(
      "1 without both values is left out.",
    );
    const plot = screen.getByRole("group", { name: "Sales" });
    fireEvent.keyDown(plot, { key: "ArrowDown" });
    expect(readout(container)).toBe(
      "CoatsQ1 2026 42 · Q2 2026 58 · +16 (+38%) · Rank 1 to 1",
    );
    fireEvent.keyDown(plot, { key: "End" });
    expect(readout(container)).toBe(
      "ScarvesQ1 2026 28 · Q2 2026 22 · −6 (−21%) · Rank 3 to 3",
    );
    expect(
      container.querySelector("[aria-live]")?.getAttribute("aria-live"),
    ).toBe("polite");
    expect(chartTable().textContent).toContain("Boots3639+3 (+8%)2 to 2");
  });

  it("names an emphasized item, or none, and marks falls without color alone", () => {
    const { container, rerender } = render(
      <SlopeChart
        title="Sales"
        data={sales}
        axes={axes}
        format={format}
        emphasis="Boots"
      />,
    );
    expect(readout(container)).toBe("Boots +3 (+8%)");
    rerender(
      <SlopeChart
        title="Sales"
        data={sales}
        axes={axes}
        format={format}
        emphasis={null}
        tone
      />,
    );
    expect(readout(container)).toBe("2 rose · 1 fell");
    expect(screen.getByRole("list", { name: "Legend" }).textContent).toBe(
      "RoseFell",
    );
    const dashed = [
      ...container.querySelectorAll("[data-line] line[stroke-dasharray]"),
    ].map((line) => line.closest("[data-line]")?.getAttribute("data-line"));
    expect(dashed).toEqual(["Scarves"]);
  });

  it("is empty without an item that has both values", () => {
    const { container } = render(
      <SlopeChart title="Sales" data={sales.slice(3)} axes={axes} />,
    );
    expect(container.querySelector('[data-state="empty"]')).toBeTruthy();
  });
});

describe("RangeHistogram", () => {
  const orders = Array.from({ length: 100 }, (_, i) => i);
  // The readout line; a separate polite region announces finished changes.
  const line = (container: HTMLElement) =>
    container.querySelector('[aria-live="off"]')?.textContent ?? "";
  const settled = (container: HTMLElement) =>
    container.querySelector('[aria-live="polite"]')?.textContent ?? "";

  it("derives its scale from the samples and counts what the range keeps", () => {
    const { container } = render(
      <RangeHistogram
        title="Order total"
        samples={[...orders, null]}
        format={format}
        countLabel={(kept, total) => `${kept} of ${total} orders`}
      />,
    );
    expect(line(container)).toBe("0 to 100100 of 100 orders");
    const thumbs = screen.getAllByRole("slider");
    expect(thumbs).toHaveLength(2);
    expect(thumbs[0]?.getAttribute("aria-label")).toBe("Order total, minimum");
    expect(chartTable().querySelectorAll("tbody tr")).toHaveLength(20);
  });

  it("follows a controlled range and reports each change", () => {
    const onValueChange = vi.fn();
    const { container, rerender } = render(
      <RangeHistogram
        title="Order total"
        samples={orders}
        value={[20, 39]}
        onValueChange={onValueChange}
        format={format}
      />,
    );
    expect(line(container)).toBe("20 to 3920 of 100");
    const [low] = screen.getAllByRole("slider");
    if (low) {
      fireEvent.keyDown(low, { key: "ArrowRight" });
    }
    expect(onValueChange).toHaveBeenLastCalledWith([21, 39]);
    expect(settled(container)).toBe("19 of 100");
    expect(line(container)).toBe("20 to 3920 of 100");
    rerender(
      <RangeHistogram
        title="Order total"
        samples={orders}
        value={[0, 9]}
        min={10}
        max={50}
        format={format}
      />,
    );
    // A thumb at an end keeps every sample past it.
    expect(line(container)).toBe("10 to 1011 of 100");
  });

  it("is empty without samples and rejects an empty scale", () => {
    const { container, rerender } = render(
      <RangeHistogram title="Order total" samples={[null]} />,
    );
    expect(container.querySelector('[data-state="empty"]')).toBeTruthy();
    rerender(
      <RangeHistogram title="Order total" samples={orders} min={5} max={5} />,
    );
    expect(screen.getByRole("alert").textContent).toContain("min below max");
  });
});

describe("LaneChart", () => {
  const lanes = [
    { id: "research", label: "Research" },
    { id: "design", label: "Design" },
    { id: "build", label: "Build" },
    { id: "launch", label: "Launch" },
  ];
  const plan = [
    {
      id: "interviews",
      lane: "research",
      start: "2026-12-01",
      end: "2026-12-05",
    },
    {
      id: "flows",
      lane: "design",
      start: "2026-12-07",
      end: "2026-12-11",
      progress: 0.6,
    },
    { id: "api", lane: "build", start: "2026-12-14", end: "2026-12-23" },
    {
      id: "ship",
      lane: "launch",
      start: "2026-12-28",
      kind: "milestone" as const,
      label: "Ship",
    },
  ];
  const links = [
    { from: "interviews", to: "flows" },
    { from: "flows", to: "api" },
    { from: "api", to: "ship" },
  ];
  const text = (value: string | null | undefined) =>
    (value ?? "").replaceAll(/[  ]/g, " ");

  it("names each item with its days, length, progress and what it waits on", () => {
    render(
      <LaneChart
        title="Plan"
        lanes={lanes}
        items={plan}
        links={links}
        locale="en-US"
      />,
    );
    const marks = screen.getAllByRole("img");
    expect(marks.map((mark) => text(mark.getAttribute("aria-label")))).toEqual([
      "Research: Dec 1 – 5, 5 days",
      "Design: Dec 7 – 11, 5 days, 60% done, After Research",
      "Build: Dec 14 – 23, 10 days, After Design",
      "Ship, Launch: Dec 28, Milestone, After Build",
    ]);
    expect(screen.getByRole("group", { name: "Design" })).toBeTruthy();
    expect(marks.filter((mark) => mark.tabIndex === 0)).toHaveLength(1);
  });

  it("stacks overlapping items of a lane in rows", () => {
    const { container } = render(
      <LaneChart
        title="Rooms"
        lanes={[{ id: "harbor", label: "Harbor" }]}
        items={[
          {
            id: "a",
            lane: "harbor",
            start: "2026-12-14T09:00",
            end: "2026-12-14T10:00",
          },
          {
            id: "b",
            lane: "harbor",
            start: "2026-12-14T09:30",
            end: "2026-12-14T11:00",
          },
          {
            id: "c",
            lane: "harbor",
            start: "2026-12-14T10:00",
            end: "2026-12-14T10:30",
          },
        ]}
        locale="en-US"
      />,
    );
    const rows = screen.getAllByRole("img").map((mark) => mark.dataset.row);
    // The third starts as the first ends and takes its row.
    expect(rows).toEqual(["0", "1", "0"]);
    // Two hours fit hourly ticks, labeled where each hour starts.
    expect(container.textContent).toContain("10 AM");
  });

  it("puts a name inside a bar that fits it, and beside one that does not", () => {
    render(
      <LaneChart
        title="Rooms"
        lanes={[{ id: "harbor", label: "Harbor" }]}
        items={[
          {
            id: "long",
            lane: "harbor",
            start: "2026-12-14T08:00",
            end: "2026-12-14T16:00",
            label: "Workshop",
          },
          {
            id: "short",
            lane: "harbor",
            start: "2026-12-14T16:00",
            end: "2026-12-14T16:15",
            label: "Quarterly planning check-in",
          },
        ]}
        locale="en-US"
      />,
    );
    const [long, short] = screen.getAllByRole("img");
    expect(long?.dataset.label).toBe("inside");
    expect(short?.dataset.label).not.toBe("inside");
  });

  it("reads items on a scale of milliseconds when the times are numbers", () => {
    const { container } = render(
      <LaneChart
        title="Request"
        lanes={[
          { id: "edge", label: "Edge" },
          { id: "db", label: "Database" },
        ]}
        items={[
          { id: "request", lane: "edge", start: 0, end: 1240 },
          {
            id: "query",
            lane: "db",
            start: 180,
            end: 420,
            label: "Orders query",
          },
        ]}
        locale="en-US"
      />,
    );
    expect(
      screen.getAllByRole("img").map((mark) => mark.getAttribute("aria-label")),
    ).toEqual([
      "Edge: 0 ms – 1.24 s, 1.24 s",
      "Orders query, Database: 180 ms – 420 ms, 240 ms",
    ]);
    expect(container.textContent).toContain("0 ms");
    expect(container.textContent).toContain("500 ms");
    expect(container.textContent).toContain("1.5 s");
  });

  it("moves through items with the arrow keys, Home and End", () => {
    const { container } = render(
      <LaneChart
        title="Plan"
        lanes={lanes}
        items={[
          ...plan,
          { id: "docs", lane: "build", start: "2026-12-07", end: "2026-12-09" },
        ]}
        links={links}
        locale="en-US"
      />,
    );
    const mark = (name: string) =>
      screen
        .getAllByRole("img")
        .find((node) => text(node.getAttribute("aria-label")).startsWith(name));
    const first = mark("Research");
    act(() => first?.focus());
    expect(text(readout(container))).toBe("ResearchDec 1 – 5 · 5 days");
    fireEvent.keyDown(first as Element, { key: "ArrowRight" });
    expect(document.activeElement).toBe(mark("Design"));
    // Down goes to the item nearest in time in the lane below.
    fireEvent.keyDown(document.activeElement as Element, { key: "ArrowDown" });
    expect(text(document.activeElement?.getAttribute("aria-label"))).toBe(
      "Build: Dec 7 – 9, 3 days",
    );
    fireEvent.keyDown(document.activeElement as Element, { key: "End" });
    expect(text(document.activeElement?.getAttribute("aria-label"))).toContain(
      "Dec 14 – 23",
    );
    fireEvent.keyDown(document.activeElement as Element, { key: "ArrowUp" });
    expect(document.activeElement).toBe(mark("Design"));
  });

  it("lists every item in its table and says what it holds", () => {
    render(
      <LaneChart
        title="Plan"
        lanes={lanes}
        items={plan}
        links={links}
        now="2026-12-15"
        locale="en-US"
      />,
    );
    const figure = screen.getByRole("figure");
    expect(
      text(
        document.getElementById(figure.getAttribute("aria-describedby") ?? "")
          ?.textContent,
      ),
    ).toBe(
      "4 items in 4 lanes, Dec 1 – 28, 2026. 1 milestone. 3 links between items. Now is Dec 15.",
    );
    const rows = within(chartTable()).getAllByRole("row");
    expect(rows.map((row) => text(row.textContent))).toEqual([
      "LaneItemStartEndLengthDoneAfter",
      "ResearchResearchDec 1Dec 55 days––",
      "DesignDesignDec 7Dec 115 days60%Research",
      "BuildBuildDec 14Dec 2310 days–Design",
      "LaunchShipDec 28–Milestone–Build",
    ]);
  });

  it("reads mixed kinds of time, unknown lanes and no items as states", () => {
    const { rerender } = render(
      <LaneChart
        title="Plan"
        lanes={lanes}
        items={[{ id: "x", lane: "research", start: 0, end: "2026-12-02" }]}
      />,
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "every one as a number",
    );
    rerender(
      <LaneChart
        title="Plan"
        lanes={lanes}
        items={[{ id: "x", lane: "nowhere", start: 0, end: 10 }]}
      />,
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "Supply a lane from lanes for x.",
    );
    rerender(<LaneChart title="Plan" lanes={lanes} items={[]} />);
    expect(screen.getByText("Nothing to show yet.")).toBeTruthy();
  });
});

describe("linked plots", () => {
  const points = [
    [10, 1],
    [20, 2],
    [30, 3],
  ] as const;
  it("shares time, selects a window and activates a mark", () => {
    const change = vi.fn(),
      zoom = vi.fn(),
      press = vi.fn();
    const { container } = render(
      <TrendComparison
        title="Rain"
        format={String}
        cursorTime={20}
        onCursorChange={change}
        onWindowChange={zoom}
        series={[
          { name: "May", points },
          { name: "April", points, dashed: true },
        ]}
        annotations={[{ start: 20, end: 20, label: "Storm", onPress: press }]}
      />,
    );
    const plot = screen.getByRole("group", { name: "Rain" });
    expect(
      container.querySelectorAll("polyline[stroke-dasharray]"),
    ).toHaveLength(1);
    fireEvent.keyDown(plot, { key: "ArrowLeft", shiftKey: true });
    expect(change).toHaveBeenCalledWith(10);
    fireEvent.keyDown(plot, { key: "Enter" });
    expect(zoom).toHaveBeenCalledWith([10, 20]);
    fireEvent.click(screen.getByText("Events"));
    fireEvent.click(screen.getByRole("button", { name: /Storm at/ }));
    expect(press).toHaveBeenCalledOnce();
  });
  it("keeps a touch reading when focus transfers from another plot", () => {
    function Pair() {
      const cursor = useChartCursor();
      return (
        <>
          {["A", "B"].map((label) => (
            <Sparkline
              key={label}
              label={label}
              values={[1, 2, 3]}
              {...cursor}
            />
          ))}
          <output>{cursor.cursorTime ?? "idle"}</output>
        </>
      );
    }
    render(<Pair />);
    const a = screen.getByRole("img", { name: "A" });
    const b = screen.getByRole("img", { name: "B" });
    vi.useFakeTimers();
    try {
      act(() => a.focus());
      fireEvent.pointerDown(b, { pointerType: "touch", clientX: 1 });
      act(() => b.focus());
      act(() => {
        vi.runAllTimers();
      });
      expect(screen.getByRole("status").textContent).toBe("2");
    } finally {
      vi.useRealTimers();
    }
  });
  it("selects by dragging and leaves vertical gestures to the page", () => {
    const zoom = vi.fn();
    render(
      <TrendChart
        title="Rain"
        format={String}
        points={points}
        onWindowChange={zoom}
      />,
    );
    const plot = screen.getByRole("group", { name: "Rain" });
    vi.spyOn(plot, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 400, 200),
    );
    fireEvent.pointerDown(plot, { clientX: 0, clientY: 10 });
    fireEvent.pointerMove(plot, { clientX: 30, clientY: 110 });
    fireEvent.pointerUp(plot, { clientX: 30, clientY: 110 });
    expect(zoom).not.toHaveBeenCalled();
    fireEvent.pointerDown(plot, {
      pointerType: "touch",
      clientX: 10,
      clientY: 10,
    });
    fireEvent.pointerMove(plot, {
      pointerType: "touch",
      clientX: 395,
      clientY: 12,
    });
    fireEvent.pointerCancel(plot);
    fireEvent.keyDown(plot, { key: "Home" });
    fireEvent.keyDown(plot, { key: "ArrowRight", shiftKey: true });
    fireEvent.keyDown(plot, { key: "Escape" });
    fireEvent.keyDown(plot, { key: "Enter" });
    expect(zoom).not.toHaveBeenCalled();
    fireEvent.pointerDown(plot, { clientX: 399, clientY: 10 });
    fireEvent.pointerMove(plot, { clientX: 10, clientY: 10 });
    fireEvent.pointerUp(plot, { clientX: 10, clientY: 10 });
    expect(zoom).toHaveBeenCalledWith([10, 30]);
  });
  it("projects a cursor over missing data without inventing a reading", () => {
    const change = vi.fn();
    const { container } = render(
      <Sparkline
        values={[5, null, 3]}
        label="Rain"
        timestamps={[10, 20, 30]}
        timeRange={[10, 30]}
        cursorTime={20}
        onCursorChange={change}
        markers={[{ time: 15, label: "Storm" }]}
      />,
    );
    expect(container.querySelector('line[x1="50"]')).toBeTruthy();
    expect(container.querySelector('line[x1="25"] title')?.textContent).toBe(
      "Storm",
    );
    expect(change).not.toHaveBeenCalled();
    const line = screen.getByRole("img");
    vi.spyOn(line, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 100, 40),
    );
    fireEvent.pointerMove(line, { pointerType: "mouse", clientX: 50 });
    expect(change).toHaveBeenLastCalledWith(20);
    fireEvent.keyDown(line, { key: "Home" });
    expect(change).toHaveBeenCalledWith(10);
  });
});

it("selects whole stacked categories by key and toggles them off", () => {
  const change = vi.fn();
  render(
    <BarChart
      title="Months"
      data={months}
      x="month"
      series={series}
      stacked
      selectedX="Jan"
      onSelectionChange={change}
    />,
  );
  const plot = screen.getByRole("group", { name: "Months" });
  expect(readout(plot.closest("figure") ?? plot)).toContain("Jan");
  fireEvent.keyDown(plot, { key: "Home" });
  fireEvent.keyDown(plot, { key: "Enter" });
  expect(change).toHaveBeenLastCalledWith(null);
  fireEvent.keyDown(plot, { key: "ArrowRight" });
  fireEvent.keyDown(plot, { key: " " });
  expect(change).toHaveBeenLastCalledWith("Feb");
});
it("selects whole lane items independently of inspection", () => {
  const change = vi.fn();
  render(
    <LaneChart
      title="Plan"
      lanes={[{ id: "a", label: "Print", detail: <em>West</em> }]}
      items={[
        { lane: "a", id: "one", start: 1, end: 20 },
        { lane: "a", id: "two", kind: "milestone", start: 22 },
      ]}
      selectedId="one"
      onSelectionChange={change}
    />,
  );
  expect(screen.getByText("West")).toBeTruthy();
  const first = screen.getByRole("button", { pressed: true });
  fireEvent.click(first);
  expect(change).toHaveBeenLastCalledWith(null);
  fireEvent.keyDown(screen.getByRole("button", { pressed: false }), {
    key: "Enter",
  });
  expect(change).toHaveBeenLastCalledWith("two");
});

it("keeps inspection through a handoff at the same time", () => {
  vi.useFakeTimers();
  try {
    const { result } = renderHook(useChartCursor);
    act(() => result.current.onCursorChange(10));
    act(() => result.current.onCursorChange(null));
    expect(result.current.cursorTime).toBe(10);
    act(() => result.current.onCursorChange(10));
    act(() => {
      vi.runAllTimers();
    });
    expect(result.current.cursorTime).toBe(10);
    act(() => result.current.onCursorChange(null));
    act(() => {
      vi.runAllTimers();
    });
    expect(result.current.cursorTime).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});
it("reads the nearest sample across cadences and preserves long gaps", () => {
  const chart = (time: number) => (
    <TrendChart
      title="Rain"
      points={[
        [0, 4],
        [10, 7],
        [20, 8],
        [90, 2],
      ]}
      cursorTime={time}
      format={String}
      formatTime={String}
    />
  );
  const { container, rerender } = render(chart(12));
  expect(readout(container)).toBe("710");
  rerender(chart(50));
  expect(readout(container)).toBe("No reading50");
});

it("replaces the built-in legend and keeps selection separate from series visibility", () => {
  const select = vi.fn();
  const series = [
    { key: "done", label: "Done", color: "success" as const },
    { key: "left", label: "Left", color: "danger" as const },
  ];
  const props = {
    title: "Work",
    data: [{ day: "Mon", done: 1, left: 0 }],
    series,
    x: "day",
  };
  const { rerender } = render(
    <BarChart
      {...props}
      stacked
      minTickStep={1}
      legend={
        <Legend
          selectedKey="done"
          onSelectionChange={select}
          items={[
            { ...series[0]!, value: 1 },
            { ...series[1]!, value: 0, disabled: true },
          ]}
        />
      }
    />,
  );
  expect(screen.getAllByRole("list", { name: "Legend" })).toHaveLength(1);
  const done = screen.getByRole("button", { name: /Done/ });
  expect(done.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(done);
  expect(select).toHaveBeenCalledWith(null);
  const left = screen.getByRole("button", { name: /Left/ });
  expect(left.textContent).toContain("0");
  fireEvent.click(left);
  expect(select).toHaveBeenCalledTimes(1);
  rerender(<BarChart {...props} legend={false} />);
  expect(screen.queryByRole("list", { name: "Legend" })).toBeNull();
});

it("collapses nested lanes in parent order and preserves the time extent", () => {
  const lanes = [
    { id: "b", parentId: "a", label: "Tuning" },
    { id: "a", label: "Assembly" },
    { id: "c", parentId: "b", label: "Check" },
  ];
  const items = lanes.map(({ id }, i) => ({
    id,
    lane: id,
    start: 0,
    end: (i + 1) * 10,
  }));
  const { container } = render(
    <LaneChart
      title="Work"
      collapsible
      lanes={lanes}
      items={items}
      links={[{ from: "b", to: "c" }]}
    />,
  );
  const parent = screen.getByRole("button", { name: "Assembly" });
  expect(parent.getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(parent);
  expect(screen.queryByRole("group", { name: "Check" })).toBeNull();
  expect(readout(container)).toContain("30 ms");
  expect(screen.queryByRole("alert")).toBeNull();
  fireEvent.click(parent);
  expect(screen.getByRole("group", { name: "Check" })).toBeTruthy();
});
it("retains the time range when a folded parent has no items of its own", () => {
  const { container } = render(
    <LaneChart
      title="Work"
      collapsible
      collapsedIds={["build"]}
      lanes={[
        { id: "build", label: "Build" },
        { id: "test", label: "Test", parentId: "build" },
      ]}
      items={[{ id: "run", lane: "test", start: 0, end: 48 }]}
    />,
  );
  expect(readout(container)).toContain("48 ms");
  expect(
    screen.getByRole("button", { name: "Build" }).getAttribute("aria-expanded"),
  ).toBe("false");
});
it("rejects a cycle rather than hiding lanes silently", () => {
  render(
    <LaneChart
      title="Work"
      lanes={[{ id: "a", label: "A", parentId: "a" }]}
      items={[]}
    />,
  );
  expect(screen.getByRole("alert").textContent).toContain("tree");
});
it("keeps a short highlighted interval and bounds the number of preview rows", () => {
  const { container } = render(
    <LanePreview
      label="Steps"
      maxRows={2}
      highlightedId="c"
      items={[
        { id: "a", start: 0, end: 10 },
        { id: "b", start: 2, end: 9 },
        { id: "c", start: 5, end: 6 },
        { id: "d", start: 6, end: 10 },
      ]}
    />,
  );
  expect(container.querySelectorAll("rect")).toHaveLength(2);
  expect(container.querySelector("[data-highlighted]")?.getAttribute("x")).toBe(
    "50",
  );
});
it("merges interleaved paths, distinguishes repeated names and preserves self and truncated weight", () => {
  const data = [
    { frames: ["A", "B"], value: 4 },
    { frames: ["C", "B"], value: 2 },
    { frames: ["A"], value: 1 },
    { frames: ["A", "B"], value: 2 },
    { frames: ["A"], value: 1, truncated: true },
  ];
  const change = vi.fn();
  render(<FlameGraph title="Time" data={data} onPathChange={change} />);
  const root = screen.getByRole("button", {
    name: /A, 8 inclusive.*1 self.*1 truncated.*80%/,
  });
  expect(screen.getAllByRole("button", { name: /^B,/ })).toHaveLength(2);
  fireEvent.click(root);
  expect(change).toHaveBeenCalledWith(["A"]);
  expect(screen.getAllByRole("button", { name: /^B,/ })).toHaveLength(1);
  expect(
    screen.getByRole("button", { name: /B, 6 inclusive.*60%/ }),
  ).toBeTruthy();
  expect(chartTable().textContent).toContain("A › B");
  fireEvent.click(screen.getByRole("button", { name: "All frames" }));
  expect(change).toHaveBeenLastCalledWith([]);
});
it("normalizes a controlled flame graph to its focus and skips invalid weights", () => {
  const { rerender } = render(
    <FlameGraph
      title="Time"
      relativeTo="focus"
      path={["A"]}
      data={[
        { frames: ["A", "B"], value: 1 },
        { frames: ["A"], value: 3 },
        { frames: ["C"], value: 6 },
      ]}
    />,
  );
  expect(
    screen.getByRole("button", { name: /B, 1 inclusive.*25% of focus/ }),
  ).toBeTruthy();
  rerender(
    <FlameGraph title="Time" data={[{ frames: ["A"], value: Number.NaN }]} />,
  );
  expect(screen.getByText("Nothing to show yet.")).toBeTruthy();
});

describe("a chart rendered on a server", () => {
  const start = Date.UTC(2026, 2, 4, 9);
  const points = [12, 18, 15].map(
    (value, i) => [start + i * 3_600_000, value] as const,
  );
  const latest = start + 2 * 3_600_000;
  const moment = (timeZone?: string) =>
    new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      ...(timeZone === undefined ? {} : { timeZone }),
    }).format(latest);

  it("writes times in UTC until it hydrates, then in the reader's zone", () => {
    const { html, container, errors, unmount } = hydrate(
      <TrendChart
        title="Queue depth"
        points={points}
        format={format}
        locale="en-US"
      />,
    );
    // The server cannot know the reader's zone, and the browser's first
    // render writes what the server wrote, so React finds no mismatch.
    expect(parsed(html).querySelector("[aria-live]")?.textContent).toBe(
      `15Latest, ${moment("UTC")}`,
    );
    expect(errors).toEqual([]);
    expect(readout(container)).toBe(`15Latest, ${moment()}`);
    unmount();
  });

  it("writes times in the zone it is given from the first render", () => {
    const { html, container, errors, unmount } = hydrate(
      <TrendChart
        title="Queue depth"
        points={points}
        format={format}
        locale="en-US"
        timeZone="Asia/Tokyo"
      />,
    );
    expect(parsed(html).querySelector("[aria-live]")?.textContent).toBe(
      `15Latest, ${moment("Asia/Tokyo")}`,
    );
    expect(errors).toEqual([]);
    expect(readout(container)).toBe(`15Latest, ${moment("Asia/Tokyo")}`);
    unmount();
  });

  it("holds the key a narrow comparison needs, so nothing moves when it hydrates", () => {
    const element = (
      <TrendComparison
        title="Queues"
        series={[
          { name: "Mail", points },
          { name: "Jobs", points: points.map(([at, v]) => [at, v * 2]) },
        ]}
        labels="end"
        format={format}
        locale="en-US"
        timeZone="UTC"
      />
    );
    const { html, container, errors, unmount } = hydrate(element);
    const page = parsed(html);
    // Below the width where the names fit at the line ends, they are in
    // the key; a container query shows it at those widths alone.
    expect(page.querySelector('[aria-label="Legend"]')?.textContent).toBe(
      "MailJobs",
    );
    expect(page.querySelector("style")?.textContent).toMatch(
      /@container \(width >= 0px\) and \(width < \d+px\)/,
    );
    expect(errors).toEqual([]);
    // Measured at 480 pixels, the names fit at the ends of the lines.
    expect(container.querySelector('[aria-label="Legend"]')).toBeNull();
    expect(container.querySelectorAll("g[data-label]")).toHaveLength(2);
    unmount();
  });

  it("writes numbers, dates and captions the same on a server and in the browser", () => {
    const days = Array.from({ length: 90 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
      state: "up" as const,
    }));
    for (const element of [
      <StatusHistory
        key="status"
        title="Uptime"
        rows={[{ label: "Checkout", days }]}
        locale="en-US"
      />,
      <CalendarHeatmap
        key="calendar"
        title="Orders"
        data={days.map((item, i) => ({ date: item.date, value: i * 140 }))}
        locale="en-US"
      />,
      <DonutChart
        key="donut"
        title="Plans"
        data={[
          { label: "Team", value: 12_480 },
          { label: "Solo", value: 4120 },
        ]}
        locale="en-US"
      />,
    ]) {
      const { errors, unmount } = hydrate(element);
      expect(errors).toEqual([]);
      unmount();
    }
  });

  it("holds the calendar's height with a rule of its width", () => {
    const page = parsed(
      renderToString(
        <CalendarHeatmap
          title="Orders"
          data={[
            { date: "2026-01-05", value: 3 },
            { date: "2026-03-29", value: 5 },
          ]}
          locale="en-US"
        />,
      ),
    );
    // 12 weeks: the pitch is the plot's width less the weekday column over
    // 12, in whole pixels, held between 12 and 18.
    expect(page.querySelector("style")?.textContent).toContain(
      "height:calc(18px + 7 * clamp(12px, round(down, (100cqi - 30px) / 12, 1px), 18px))!important",
    );
  });

  /** The spans a server's markup holds, each with its caption and height. */
  const heldSpans = (html: string) => {
    const page = parsed(html);
    const style = page.querySelector("style")?.textContent ?? "";
    return [
      ...style.matchAll(
        /@container \(width >= (\d+)px\)(?: and \(width < (\d+)px\))?\{\[data-frame-span="([^"]+)"\]\{[^}]*\}(?:\[data-frame-plot="[^"]+"\]\{height:([\d.]+)px!important\})?\}/g,
      ),
    ].map(([, from, to, key, height]) => ({
      from: Number(from),
      to: to === undefined ? Infinity : Number(to),
      caption:
        page.querySelector(`figcaption [data-frame-span="${key}"]`)
          ?.textContent ?? null,
      height: height === undefined ? null : Number(height),
    }));
  };
  const heldAt = (spans: ReturnType<typeof heldSpans>, width: number) =>
    spans.find((span) => width >= span.from && width < span.to);
  const captionOf = (container: HTMLElement) =>
    container.querySelector("figcaption")?.lastElementChild?.textContent ??
    null;

  it("writes a status history's caption at every width from the first frame", () => {
    const days = Array.from({ length: 90 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
      state: "up" as const,
    }));
    const element = (
      <StatusHistory
        title="Uptime"
        rows={[{ label: "Checkout", days }]}
        locale="en-US"
      />
    );
    const spans = heldSpans(renderToString(element));
    for (const width of [120, 200, 201, 202, 268, 269, 270, 480]) {
      const { container, unmount } = renderAt(width, element);
      const caption = captionOf(container);
      // A caption at the width is the one held for it; with every day
      // shown, there is none.
      expect(heldAt(spans, width)?.caption ?? null).toBe(
        caption?.startsWith("Latest") ? caption : null,
      );
      unmount();
    }
    expect(heldAt(spans, 200)?.caption).toBe(
      "Latest 67 days shown. Uptime and the table cover all 90.",
    );
  });

  it("writes a calendar's caption at every width from the first frame", () => {
    const element = (
      <CalendarHeatmap
        title="Orders"
        data={[
          { date: "2026-01-05", value: 3 },
          { date: "2026-06-28", value: 5 },
        ]}
        locale="en-US"
      />
    );
    const spans = heldSpans(renderToString(element));
    for (const width of [150, 233, 234, 390, 341, 342, 400]) {
      const { container, unmount } = renderAt(width, element);
      const caption = captionOf(container);
      expect(heldAt(spans, width)?.caption ?? null).toBe(
        caption?.startsWith("Latest") ? caption : null,
      );
      unmount();
    }
  });

  it("holds a lane chart's height at every width, however its items pack", () => {
    // Short tasks a day or two apart, and milestones close together: at
    // narrow widths they meet and take more rows.
    const items = [
      ...Array.from({ length: 12 }, (_, i) => ({
        id: `task-${i}`,
        lane: i % 2 ? "build" : "design",
        start: `2026-03-${String(2 + i * 2).padStart(2, "0")}`,
        end: `2026-03-${String(2 + i * 2).padStart(2, "0")}`,
      })),
      {
        id: "beta",
        lane: "build",
        start: "2026-03-20T08:00",
        kind: "milestone",
      },
      {
        id: "launch",
        lane: "build",
        start: "2026-03-20T20:00",
        kind: "milestone",
      },
    ] as const;
    const element = (
      <LaneChart
        title="Plan"
        lanes={[
          { id: "design", label: "Design" },
          { id: "build", label: "Build" },
        ]}
        items={items}
        locale="en-US"
      />
    );
    const spans = heldSpans(renderToString(element));
    const heights = new Set<number | null>();
    for (let width = 160; width <= 1400; width += 9) {
      const { container, unmount } = renderAt(width, element);
      const drawn = Number(
        container.querySelector("svg[width]")?.getAttribute("height"),
      );
      const held = heldAt(spans, width)?.height;
      expect(held).toBe(drawn);
      if (width >= 480) {
        heights.add(held ?? null);
      }
      unmount();
    }
    // Above the width where the labels move beside their lanes, the rows
    // still change: one held height there would be wrong somewhere.
    expect(heights.size).toBeGreaterThan(1);
  });
});

describe("locale", () => {
  it("writes a chart's default numbers and shares in the locale it is given", () => {
    render(
      <DonutChart
        title="Plans"
        data={[
          { label: "Team", value: 12_480.5 },
          { label: "Solo", value: 4120 },
        ]}
        locale="de-DE"
      />,
    );
    const summary = screen.getByRole("figure").getAttribute("aria-describedby");
    const text = document.getElementById(summary ?? "")?.textContent ?? "";
    expect(text).toContain("16.600,5");
    expect(text).toMatch(/Team 75\s?%/);
  });
});
