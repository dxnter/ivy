import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Tab, TabList, TabPanel, Tabs } from "./tabs.tsx";

afterEach(cleanup);

function Example(props: { onValueChange?: (value: unknown) => void }) {
  return (
    <Tabs defaultValue="active" {...props}>
      <TabList aria-label="Jobs">
        <Tab value="active" count={4}>
          Active
        </Tab>
        <Tab value="archived">Archived</Tab>
        <Tab value="drafts" disabled>
          Drafts
        </Tab>
      </TabList>
      <TabPanel value="active">Active jobs</TabPanel>
      <TabPanel value="archived">Archived jobs</TabPanel>
      <TabPanel value="drafts">Draft jobs</TabPanel>
    </Tabs>
  );
}

describe("Tabs", () => {
  it("is a named tab list with the default tab selected", () => {
    render(<Example />);
    expect(screen.getByRole("tablist", { name: "Jobs" })).toBeTruthy();
    const active = screen.getByRole("tab", { name: /Active/ });
    expect(active.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel").textContent).toBe("Active jobs");
  });

  it("shows a count inside the tab's name", () => {
    render(<Example />);
    expect(screen.getByRole("tab", { name: "Active 4" })).toBeTruthy();
  });

  it("switches panels on click and reports the value", () => {
    const onValueChange = vi.fn();
    render(<Example onValueChange={onValueChange} />);
    fireEvent.click(screen.getByRole("tab", { name: "Archived" }));
    expect(onValueChange).toHaveBeenCalledWith("archived", expect.anything());
    // The old panel lingers through its exit transition, so check the new
    // one by name rather than counting panels.
    expect(
      screen
        .getByRole("tab", { name: "Archived" })
        .getAttribute("aria-selected"),
    ).toBe("true");
    expect(screen.getByText("Archived jobs").getAttribute("role")).toBe(
      "tabpanel",
    );
  });

  it("keeps a disabled tab from opening", () => {
    render(<Example />);
    const drafts = screen.getByRole("tab", { name: "Drafts" });
    expect(drafts.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(drafts);
    expect(screen.getByRole("tabpanel").textContent).toBe("Active jobs");
  });
});

const reports = ["Summary", "Revenue", "Costs", "Margins", "Forecast"];

function Reports(props: { overflow?: "scroll" | "menu" }) {
  return (
    <Tabs defaultValue="summary" {...props}>
      <TabList aria-label="Reports">
        {reports.map((name) => (
          <Tab key={name} value={name.toLowerCase()}>
            {name}
          </Tab>
        ))}
      </TabList>
      {reports.map((name) => (
        <TabPanel key={name} value={name.toLowerCase()}>
          {name} report
        </TabPanel>
      ))}
    </Tabs>
  );
}

/**
 * Lays the row out 300px wide, each tab 80px and the More trigger 60px, so
 * three tabs and the trigger fit.
 */
function narrow() {
  const spies = [
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(300),
    vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        const width =
          this.getAttribute("role") === "tab"
            ? 80
            : this.querySelector(":scope > button[aria-haspopup]")
              ? 60
              : 0;
        return new DOMRect(0, 0, width, 40);
      }),
  ];
  return () => {
    for (const spy of spies) {
      spy.mockRestore();
    }
  };
}

describe("Tabs overflow", () => {
  it("scrolls by default, with no More menu", () => {
    const restore = narrow();
    render(<Reports />);
    expect(screen.queryByRole("button", { name: /More/ })).toBeNull();
    restore();
  });

  it("opens the More menu on the first arrow key, as its module arrives", async () => {
    const restore = narrow();
    render(<Reports overflow="menu" />);
    const more = screen.getByRole("button", { name: "More" });
    expect(more.getAttribute("aria-haspopup")).toBe("menu");
    expect(more.getAttribute("aria-expanded")).toBe("false");
    more.focus();
    fireEvent.keyDown(more, { key: "ArrowDown" });
    const items = await screen.findAllByRole("menuitemradio");
    await waitFor(() => expect(document.activeElement).toBe(items[0]));
    expect(
      screen
        .getByRole("button", { name: "More" })
        .getAttribute("aria-expanded"),
    ).toBe("true");
    restore();
  });

  it("folds the tabs that do not fit into a More menu", async () => {
    const restore = narrow();
    render(<Reports overflow="menu" />);
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    const items = await screen.findAllByRole("menuitemradio");
    expect(items.map((item) => item.textContent)).toEqual([
      "Margins",
      "Forecast",
    ]);
    restore();
  });

  it("opens a folded tab from the menu and names it on the trigger", async () => {
    const restore = narrow();
    render(<Reports overflow="menu" />);
    const more = screen.getByRole("button", { name: "More" });
    expect(more.tabIndex).toBe(-1);
    fireEvent.click(more);
    fireEvent.click(
      await screen.findByRole("menuitemradio", { name: "Forecast" }),
    );
    await waitFor(() =>
      expect(
        screen
          .getByRole("tab", { name: "Forecast" })
          .getAttribute("aria-selected"),
      ).toBe("true"),
    );
    expect(screen.getByText("Forecast report").getAttribute("role")).toBe(
      "tabpanel",
    );
    const trigger = screen.getByRole("button", { name: "More, Forecast" });
    expect(trigger.tabIndex).toBe(0);
    restore();
  });

  it("moves between the tabs that fit and the More trigger with the arrow keys", () => {
    const restore = narrow();
    render(<Reports overflow="menu" />);
    const costs = screen.getByRole("tab", { name: "Costs" });
    const more = screen.getByRole("button", { name: "More" });
    costs.focus();
    fireEvent.keyDown(costs, { key: "ArrowRight" });
    expect(document.activeElement).toBe(more);
    fireEvent.keyDown(more, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(costs);
    more.focus();
    fireEvent.keyDown(more, { key: "ArrowRight" });
    const summary = screen.getByRole("tab", { name: "Summary" });
    expect(document.activeElement).toBe(summary);
    fireEvent.keyDown(summary, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(more);
    summary.focus();
    fireEvent.keyDown(summary, { key: "End" });
    expect(document.activeElement).toBe(more);
    restore();
  });
});
