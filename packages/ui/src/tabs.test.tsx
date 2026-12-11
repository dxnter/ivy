import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
