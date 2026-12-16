import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BarList } from "./bar-list.tsx";
import { CountStrip } from "./count-strip.tsx";
import { numberFormat } from "./format.ts";
import { Meter, meterStatus } from "./meter.tsx";
import { chartTable } from "./test-setup.ts";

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

  it("splits its fill into parts whose total is the reading", () => {
    const { container } = render(
      <Meter
        label="Plan credits"
        max={5000}
        format={format}
        warning={4000}
        parts={[
          { label: "Chat", value: 2300 },
          { label: "Agents", value: 1450 },
          { label: "Search", value: 0 },
          { label: "Files", value: 400 },
        ]}
      />,
    );
    const meter = screen.getByRole("meter", { name: "Plan credits" });
    expect(meter.getAttribute("aria-valuenow")).toBe("4150");
    expect(meter.getAttribute("aria-valuetext")).toBe(
      "4,150, Chat 2,300, Agents 1,450, Files 400",
    );
    // A part with nothing in it draws no run and takes no slot.
    const runs = [...container.querySelectorAll('[data-part="part"]')];
    expect(runs.map((run) => run.getAttribute("data-mark"))).toEqual([
      "Chat",
      "Agents",
      "Files",
    ]);
    expect(
      screen.getByRole("list", { name: "Parts", hidden: true }).textContent,
    ).toBe("Chat2,300Agents1,450Files400");
    // Past its warning level the reading is toned; the parts keep their slots.
    expect(meter.dataset.status).toBe("warning");
    expect(container.querySelectorAll('[data-part="mark"]')).toHaveLength(1);
  });

  it("names the part a mouse hovers in its key", () => {
    const { container } = render(
      <Meter
        label="Plan credits"
        max={10}
        parts={[
          { label: "Chat", value: 3 },
          { label: "Agents", value: 2 },
        ]}
      />,
    );
    const agents = container.querySelector('[data-mark="Agents"]');
    if (!agents) {
      throw new Error("No run for Agents");
    }
    fireEvent.pointerEnter(agents, { pointerType: "mouse" });
    expect(container.querySelector("[data-inspected]")?.textContent).toBe(
      "Agents20%",
    );
  });

  it("draws its bands behind the track and names the one the reading is in", () => {
    const { container } = render(
      <Meter
        label="Satisfaction"
        value={3.6}
        max={5}
        format={format}
        bands={[
          { to: 4, label: "Fair" },
          { to: 2.5, label: "Poor" },
          { to: 5, label: "Good" },
        ]}
      />,
    );
    expect(container.querySelectorAll('[data-part="band"]')).toHaveLength(3);
    expect(container.querySelector('[data-part="range"]')?.textContent).toBe(
      " · Fair",
    );
    expect(screen.getByRole("meter").getAttribute("aria-valuetext")).toBe(
      "3.6, Fair",
    );
  });

  it("says when the reading is unavailable, with no fill or marks", () => {
    const { container } = render(
      <Meter
        label="Volume"
        value={null}
        warning={0.8}
        marker={{ value: 0.5, label: "Usual" }}
        bands={[{ to: 0.5, label: "Low" }]}
      />,
    );
    expect(screen.queryByRole("meter")).toBeNull();
    const group = screen.getByRole("group", { name: "Volume" });
    expect(group.textContent).toContain("Unavailable");
    expect(group.hasAttribute("aria-valuenow")).toBe(false);
    expect(container.querySelector('[data-part="fill"]')).toBeNull();
    expect(container.querySelector('[data-part="mark"]')).toBeNull();
    expect(container.querySelector('[data-part="band"]')).toBeNull();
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

  it("measures a row with a limit against it, toned near and over it", () => {
    const { container } = render(
      <BarList
        label="Spend by category"
        format={format}
        items={[
          { name: "Travel", value: 300, limit: 1000 },
          { name: "Meals", value: 850, limit: 1000 },
          { name: "Software", value: 1250, limit: 1000 },
        ]}
      />,
    );
    const rows = screen.getAllByRole("listitem");
    expect(rows[0]?.textContent).toContain("300 of 1,000");
    expect(rows[2]?.textContent).toContain("1,250 of 1,000");
    const tones = [...container.querySelectorAll("[data-tone]")].map((value) =>
      value.getAttribute("data-tone"),
    );
    expect(tones).toEqual(["near", "over"]);
    // Only the row past its limit draws the overage beyond a tick.
    expect(container.querySelectorAll('[data-part="limit"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-part="over"]')).toHaveLength(1);
  });

  it("reads as near its limit from the share nearLimit sets", () => {
    const { container } = render(
      <BarList
        label="Spend by category"
        format={format}
        nearLimit={0.9}
        items={[{ name: "Meals", value: 850, limit: 1000 }]}
      />,
    );
    expect(container.querySelector("[data-tone]")).toBeNull();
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
    const table = chartTable();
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
    const table = chartTable();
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

it("opens a ranked row and preserves links", () => {
  const open = vi.fn();
  render(
    <BarList
      label="Cities"
      items={[
        { name: "Bay", value: 5, onPress: open },
        { name: "Hill", value: 3, href: "#hill" },
      ]}
      format={String}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Bay" }));
  expect(open).toHaveBeenCalledOnce();
  expect(screen.getByRole("link", { name: "Hill" }).getAttribute("href")).toBe(
    "#hill",
  );
});

it("toggles a strip period by its raw key independently of inspection", () => {
  const choose = vi.fn();
  render(
    <CountStrip
      title="Daily"
      data={[
        { period: 3, n: 1 },
        { period: 7, n: 0 },
      ]}
      x="period"
      parts={[{ key: "n", label: "Count", color: 1 }]}
      describe={String}
      selectedX={7}
      onSelectionChange={choose}
    />,
  );
  const strip = screen.getByRole("group", { name: "Daily" });
  fireEvent.keyDown(strip, { key: "End" });
  fireEvent.keyDown(strip, { key: "Enter" });
  expect(choose).toHaveBeenCalledWith(null);
  fireEvent.keyDown(strip, { key: "Home" });
  fireEvent.keyDown(strip, { key: " " });
  expect(choose).toHaveBeenLastCalledWith(3);
});
