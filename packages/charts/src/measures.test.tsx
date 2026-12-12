import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { BarList } from "./bar-list.tsx";
import { CountStrip } from "./count-strip.tsx";
import { numberFormat } from "./format.ts";
import { Meter, meterStatus } from "./meter.tsx";

afterEach(cleanup);

const format = numberFormat({}, "en-US");

// The text of the readout: the one live region under a chart.
const readout = (container: HTMLElement) =>
  container.querySelector("[aria-live]")?.textContent ?? "";

describe("meterStatus", () => {
  it("compares a reading with its levels", () => {
    const levels = { warning: 0.8, critical: 0.9 };
    expect(meterStatus(0.5, levels)).toBe("normal");
    expect(meterStatus(0.8, levels)).toBe("warning");
    expect(meterStatus(0.95, levels)).toBe("critical");
    expect(meterStatus(null, levels)).toBe("normal");
    expect(meterStatus(2, {})).toBe("normal");
  });
});

describe("Meter", () => {
  it("is a meter named by its label, with the reading as its value", () => {
    render(<Meter label="Archive volume" value={0.42} />);
    const meter = screen.getByRole("meter", { name: "Archive volume" });
    expect(meter.getAttribute("aria-valuenow")).toBe("0.42");
    expect(meter.getAttribute("aria-valuemax")).toBe("1");
    expect(meter.getAttribute("aria-valuetext")).toBe("42%");
    expect(meter.textContent).toContain("42%");
  });

  it("writes a reading against a whole of its own", () => {
    render(
      <Meter
        label="Memory"
        value={1.1}
        max={3.5}
        reading="1.1 / 3.5 units"
        description="2.4 units free"
      />,
    );
    const meter = screen.getByRole("meter", { name: "Memory" });
    expect(meter.getAttribute("aria-valuemax")).toBe("3.5");
    expect(meter.textContent).toContain("1.1 / 3.5 units");
    expect(meter.getAttribute("aria-describedby")).toBeTruthy();
    expect(meter.textContent).toContain("2.4 units free");
  });

  it("marks its warning level and turns past it", () => {
    const { container, rerender } = render(
      <Meter label="Volume" value={0.5} warning={0.8} critical={0.9} />,
    );
    const meter = () => screen.getByRole("meter");
    expect(meter().dataset.status).toBe("normal");
    expect(container.querySelectorAll('[data-part="mark"]')).toHaveLength(1);
    rerender(
      <Meter label="Volume" value={0.85} warning={0.8} critical={0.9} />,
    );
    expect(meter().dataset.status).toBe("warning");
    rerender(
      <Meter label="Volume" value={0.93} warning={0.8} critical={0.9} />,
    );
    expect(meter().dataset.status).toBe("critical");
  });

  it("takes its status from elsewhere when given one", () => {
    render(
      <Meter label="Volume" value={0.2} warning={0.8} status="critical" />,
    );
    expect(screen.getByRole("meter").dataset.status).toBe("critical");
  });

  it("draws and names where the reading is heading", () => {
    const { container } = render(
      <Meter
        label="Budget"
        value={0.4}
        projected={{ value: 0.7, label: "On track for" }}
      />,
    );
    expect(container.querySelector('[data-part="projected"]')).toBeTruthy();
    expect(screen.getByRole("meter").getAttribute("aria-valuetext")).toBe(
      "40%, On track for 70%",
    );
  });

  it("draws no projection behind the reading", () => {
    const { container } = render(
      <Meter
        label="Budget"
        value={0.6}
        projected={{ value: 0.5, label: "On track for" }}
      />,
    );
    expect(container.querySelector('[data-part="projected"]')).toBeNull();
  });

  it("names a marker beside the reading", () => {
    render(
      <Meter
        label="Task"
        value={30}
        max={60}
        format={(at) => `${at}s`}
        marker={{ value: 40, label: "Usual length" }}
      />,
    );
    expect(screen.getByRole("meter").getAttribute("aria-valuetext")).toBe(
      "30s, Usual length 40s",
    );
  });

  it("says when the reading is unavailable, with no fill or marks", () => {
    const { container } = render(
      <Meter
        label="Volume"
        value={null}
        warning={0.8}
        marker={{ value: 0.5, label: "Usual" }}
      />,
    );
    expect(screen.queryByRole("meter")).toBeNull();
    const group = screen.getByRole("group", { name: "Volume" });
    expect(group.textContent).toContain("Unavailable");
    expect(group.hasAttribute("aria-valuenow")).toBe(false);
    expect(container.querySelector('[data-part="fill"]')).toBeNull();
    expect(container.querySelector('[data-part="mark"]')).toBeNull();
  });
});

describe("BarList", () => {
  const items = [
    { name: "Photographs", value: 120, detail: "Raw and edited" },
    { name: "Documents", value: 30, change: { label: "+2" } },
    { name: "Other", value: 12, other: true },
  ];

  it("is a named list with each row's name, detail and value", () => {
    render(<BarList label="Space by folder" items={items} format={format} />);
    const list = screen.getByRole("list", { name: "Space by folder" });
    const rows = screen.getAllByRole("listitem");
    expect(list).toBeTruthy();
    expect(rows).toHaveLength(3);
    expect(rows[0]?.textContent).toContain("Photographs");
    expect(rows[0]?.textContent).toContain("Raw and edited");
    expect(rows[0]?.textContent).toContain("120");
    expect(rows[1]?.textContent).toContain("+2");
  });

  it("links a row's name when it has somewhere to go", () => {
    render(
      <BarList
        label="Cost by service"
        items={[{ name: "Rendering", value: 4, href: "/rendering" }]}
        format={format}
      />,
    );
    expect(
      screen.getByRole("link", { name: "Rendering" }).getAttribute("href"),
    ).toBe("/rendering");
  });

  it("says so when there is nothing to list", () => {
    render(
      <BarList
        label="Space by folder"
        items={[]}
        format={format}
        emptyMessage="No folders measured yet."
      />,
    );
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.getByText("No folders measured yet.")).toBeTruthy();
  });
});

describe("CountStrip", () => {
  const data = [
    { at: 0, done: 12, failed: 0 },
    { at: 1, done: 0, failed: 0 },
    { at: 2, done: 9, failed: 3 },
  ];
  const parts = [
    { key: "done", label: "Done", sentiment: "positive" as const },
    { key: "failed", label: "Failed", sentiment: "negative" as const },
  ];
  const strip = (props: Partial<Parameters<typeof CountStrip>[0]> = {}) => (
    <CountStrip
      title="Tasks finished"
      data={data}
      x="at"
      parts={parts}
      describe={(value) => `Period ${value}`}
      idle="24 in all"
      ends={["Start", "Now"]}
      {...props}
    />
  );

  it("draws a column per period, with its two ends and an idle readout", () => {
    const { container } = render(strip());
    expect(container.querySelectorAll("[data-column]")).toHaveLength(3);
    expect(screen.getByRole("img", { name: "Tasks finished" })).toBeTruthy();
    expect(container.textContent).toContain("Start");
    expect(readout(container)).toContain("24 in all");
  });

  it("reads a period's parts with the arrow keys", () => {
    const { container } = render(strip());
    const plot = screen.getByRole("img", { name: "Tasks finished" });
    fireEvent.keyDown(plot, { key: "End" });
    expect(readout(container)).toContain("Period 2");
    expect(readout(container)).toContain("Done");
    expect(readout(container)).toContain("9");
    expect(readout(container)).toContain("Failed");
    fireEvent.keyDown(plot, { key: "ArrowLeft" });
    expect(readout(container)).toContain("Period 1");
    expect(readout(container)).toContain("None");
    expect(readout(container)).not.toContain("Done");
  });

  it("offers its counts as a table", () => {
    const { container } = render(strip());
    expect(container.querySelector("summary")?.textContent).toBe(
      "View as table",
    );
    const table = screen.getByRole("table", { hidden: true });
    expect(table.textContent).toContain("Period 0");
    expect(table.textContent).toContain("Failed");
  });

  it("distinguishes explicit gaps from omitted counts", () => {
    const { container } = render(
      strip({ data: [{ at: 0, done: 2, failed: null }, { at: 1 }] }),
    );
    expect(readout(container)).toContain("Partial total");
    fireEvent.keyDown(screen.getByRole("img"), { key: "Home" });
    expect(readout(container)).toContain("No reading");
    const table = screen.getByRole("table", { hidden: true });
    expect(table.textContent).toContain(
      "Period 0 (partial)2No readingPeriod 100",
    );
  });

  it("is empty with no periods", () => {
    const { container } = render(
      strip({ data: [], emptyMessage: "No tasks yet." }),
    );
    expect(container.querySelectorAll("[data-column]")).toHaveLength(0);
    expect(container.textContent).toContain("No tasks yet.");
  });
});
