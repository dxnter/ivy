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
import { afterEach, describe, expect, it, vi } from "vitest";

import { LogView } from "./log-view.tsx";
import type { LogLevel, LogLine } from "./log-view.tsx";
import { ToastProvider } from "./toast.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const order: Array<LogLevel> = [
  "info",
  "info",
  "warn",
  "info",
  "error",
  "debug",
];

const logOf = (count: number): Array<LogLine> =>
  Array.from({ length: count }, (_, at) => ({
    time: new Date(Date.UTC(2026, 2, 14, 9, 0, 0) + at * 1000).toISOString(),
    level: order[at % order.length] ?? "info",
    message: `Step ${at + 1} of the nightly import`,
  }));

const show = (view: ReactElement) =>
  render(<ToastProvider>{view}</ToastProvider>);

/** Gives the list a size, which the test DOM does not lay out. */
function sized(list: HTMLElement, height: number) {
  let top = 0;
  Object.defineProperty(list, "clientHeight", {
    configurable: true,
    value: height,
  });
  Object.defineProperty(list, "scrollHeight", {
    configurable: true,
    value: 10_000,
  });
  Object.defineProperty(list, "scrollTop", {
    configurable: true,
    get: () => top,
    set: (value: number) => {
      top = value;
    },
  });
  return {
    scrollTo(value: number) {
      top = value;
      fireEvent.scroll(list);
    },
  };
}

describe("LogView", () => {
  it("shows each line's time in the locale, its level and its message", () => {
    show(
      <LogView
        lines={logOf(3)}
        label="Import log"
        locale="en-US"
        timeZone="UTC"
      />,
    );
    const list = screen.getByRole("listbox", { name: "Import log" });
    const [first] = within(list).getAllByRole("option");
    expect(first?.textContent).toBe(
      "09:00:00.000INFOStep 1 of the nightly import",
    );
    expect(first?.querySelector("time")?.getAttribute("dateTime")).toBe(
      "2026-03-14T09:00:00.000Z",
    );
  });

  it("draws only the rows in view of a long log", () => {
    show(<LogView lines={logOf(10_000)} label="Import log" />);
    const options = screen.getAllByRole("option");
    expect(options.length).toBeLessThan(60);
    expect(options[0]?.getAttribute("aria-setsize")).toBe("10000");
  });

  it("filters by level, with a count of each", () => {
    show(<LogView lines={logOf(12)} label="Import log" locale="en-US" />);
    const levels = screen.getByRole("group", { name: "Levels" });
    const error = within(levels).getByRole("button", { name: "Error 2" });
    expect(error.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getAllByRole("option")).toHaveLength(12);
    fireEvent.click(error);
    expect(screen.getAllByRole("option")).toHaveLength(10);
    expect(screen.queryByText("ERROR")).toBeNull();
  });

  it("says when no lines are at the chosen levels", () => {
    show(<LogView lines={logOf(6)} label="Import log" locale="en-US" />);
    const levels = screen.getByRole("group", { name: "Levels" });
    for (const name of ["Error 1", "Warn 1", "Info 3", "Debug 1"]) {
      fireEvent.click(within(levels).getByRole("button", { name }));
    }
    expect(screen.getByText("No lines at the chosen levels.")).toBeTruthy();
  });

  it("highlights search matches and steps through them", () => {
    show(<LogView lines={logOf(30)} label="Import log" locale="en-US" />);
    const search = screen.getByRole("searchbox", { name: "Search the log" });
    fireEvent.change(search, { target: { value: "step 2" } });
    // Step 2 and Steps 20 to 29.
    expect(screen.getByText("11 matches")).toBeTruthy();
    expect(document.querySelectorAll("mark")).toHaveLength(11);
    fireEvent.keyDown(search, { key: "Enter" });
    expect(screen.getByText("1 of 11")).toBeTruthy();
    const list = screen.getByRole("listbox");
    const active = list.getAttribute("aria-activedescendant") ?? "";
    expect(document.getElementById(active)?.textContent).toContain("Step 2 of");
    fireEvent.click(screen.getByRole("button", { name: "Previous match" }));
    expect(screen.getByText("11 of 11")).toBeTruthy();
    fireEvent.change(search, { target: { value: "nothing like it" } });
    expect(screen.getByText("No matches")).toBeTruthy();
  });

  it("moves the current line with the arrow keys", () => {
    show(<LogView lines={logOf(30)} label="Import log" />);
    const list = screen.getByRole("listbox");
    const current = () =>
      document.getElementById(list.getAttribute("aria-activedescendant") ?? "");
    fireEvent.keyDown(list, { key: "ArrowDown" });
    expect(current()?.textContent).toContain("Step 1 of");
    fireEvent.keyDown(list, { key: "ArrowDown" });
    expect(current()?.getAttribute("aria-selected")).toBe("true");
    expect(current()?.textContent).toContain("Step 2 of");
    fireEvent.keyDown(list, { key: "End" });
    expect(current()?.textContent).toContain("Step 30 of");
  });

  it("copies the current line", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    show(<LogView lines={logOf(3)} label="Import log" />);
    const copy = screen.getByRole("button", { name: "Copy line" });
    expect((copy as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getAllByRole("option")[2] as HTMLElement);
    fireEvent.click(screen.getByRole("button", { name: "Copy line" }));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(
        "2026-03-14T09:00:02.000Z WARN Step 3 of the nightly import",
      ),
    );
  });

  it("pauses following when scrolled up and jumps back to the latest", () => {
    const view = (lines: Array<LogLine>) => (
      <ToastProvider>
        <LogView lines={lines} label="Import log" follow locale="en-US" />
      </ToastProvider>
    );
    const { rerender } = render(view(logOf(100)));
    const list = screen.getByRole("listbox");
    const scroll = sized(list, 200);
    act(() => scroll.scrollTo(0));
    expect(screen.getByRole("button", { name: "Jump to latest" })).toBeTruthy();
    rerender(view(logOf(104)));
    const jump = screen.getByRole("button", { name: "Jump to latest 4 new" });
    fireEvent.click(jump);
    expect(screen.queryByRole("button", { name: /Jump to latest/ })).toBeNull();
    expect(list.scrollTop).toBe(list.scrollHeight);
  });

  it("shows placeholders while loading and a message when empty", () => {
    const { rerender } = show(
      <LogView lines={[]} label="Import log" loading />,
    );
    expect(screen.getByRole("listbox").getAttribute("aria-busy")).toBe("true");
    rerender(
      <ToastProvider>
        <LogView lines={[]} label="Import log" />
      </ToastProvider>,
    );
    expect(screen.getByText("No log lines yet.")).toBeTruthy();
    rerender(
      <ToastProvider>
        <LogView
          lines={[]}
          label="Import log"
          empty="Could not load the log."
        />
      </ToastProvider>,
    );
    expect(screen.getByText("Could not load the log.")).toBeTruthy();
  });
});
