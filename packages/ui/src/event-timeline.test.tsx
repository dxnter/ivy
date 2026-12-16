import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EventTimeline, TimelineObject } from "./event-timeline.tsx";
import { iconPackage } from "./icon-set.ts";

afterEach(cleanup);

// A delivery route's day, in design terms: what arrived, what is waiting.
const groups = [
  {
    label: "Waiting",
    events: [
      {
        key: "parcel",
        title: "2 parcels to sign for",
        description: "At the front desk",
        icon: iconPackage,
        tone: "info" as const,
        action: <button type="button">Open parcels</button>,
      },
    ],
  },
  {
    label: "Today",
    events: [
      { key: "a", title: "Van left the depot", time: "9:05 AM" },
      {
        key: "b",
        title: "Could not deliver",
        description: "Nobody home",
        tone: "danger" as const,
        icon: <img alt="" src="data:," />,
        time: "8:10 AM",
      },
    ],
  },
  { label: "Yesterday", events: [] },
];

describe("EventTimeline", () => {
  it("lists each group under its heading, leaving out empty groups", () => {
    render(<EventTimeline label="Route" groups={groups} />);
    const headings = screen.getAllByRole("heading", { level: 3 });
    expect(headings.map((heading) => heading.textContent)).toEqual([
      "Waiting",
      "Today",
    ]);
    const today = screen.getByRole("list", { name: "Today" });
    expect(within(today).getAllByRole("listitem")).toHaveLength(2);
    expect(today.textContent).toContain("Could not deliverNobody home8:10 AM");
  });

  it("puts a control in place of the time", () => {
    render(<EventTimeline groups={groups} />);
    const waiting = screen.getByRole("list", { name: "Waiting" });
    expect(within(waiting).getByRole("button").textContent).toBe(
      "Open parcels",
    );
  });

  it("holds placeholder rows while loading, and shows empty with no events", () => {
    const { rerender } = render(
      <EventTimeline label="Route" groups={groups} loading={4} />,
    );
    const busy = screen.getByRole("list", { name: "Loading route" });
    expect(busy.getAttribute("aria-busy")).toBe("true");
    expect(busy.children).toHaveLength(4);
    rerender(
      <EventTimeline
        groups={[{ label: "Today", events: [] }]}
        empty={<p>Nothing happened</p>}
      />,
    );
    expect(screen.getByText("Nothing happened")).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("starts a row with its actor, their avatar in the mark's place", () => {
    render(
      <EventTimeline
        groups={[
          {
            label: "Today",
            events: [
              {
                key: "moved",
                actor: { name: "Rosa Diaz" },
                title: (
                  <>
                    moved <TimelineObject>ATL-12</TimelineObject> to{" "}
                    <TimelineObject>Done</TimelineObject>
                  </>
                ),
                time: "3h ago",
              },
              {
                key: "comment",
                actor: { name: "Theo Park" },
                title: (
                  <>
                    commented on <TimelineObject>ATL-12</TimelineObject>
                  </>
                ),
                quote: "The new copy reads well on a phone.",
              },
            ],
          },
        ]}
      />,
    );
    const [moved, comment] = within(
      screen.getByRole("list", { name: "Today" }),
    ).getAllByRole("listitem");
    expect(moved?.textContent).toBe("RDRosa Diaz moved ATL-12 to Done3h ago");
    // The avatar is decorative: the name in the row says who.
    expect(within(moved as HTMLElement).queryByRole("img")).toBeNull();
    expect(within(moved as HTMLElement).getByText("ATL-12").tagName).toBe(
      "STRONG",
    );
    expect(comment?.querySelector("blockquote")?.textContent).toBe(
      "The new copy reads well on a phone.",
    );
  });

  it("marks a saved version, with its restore control", () => {
    render(
      <EventTimeline
        groups={[
          {
            label: "Versions",
            events: [
              {
                key: "v4",
                version: "Version 4",
                actor: { name: "Ana Lima" },
                title: "saved the pricing table",
                time: "Mar 4",
              },
              {
                key: "v3",
                version: "Version 3",
                title: "Saved by Theo Park",
                action: (
                  <button type="button" aria-label="Restore Version 3">
                    Restore
                  </button>
                ),
              },
            ],
          },
        ]}
      />,
    );
    const versions = screen.getByRole("list", { name: "Versions" });
    expect(within(versions).getByText("Version 4")).toBeTruthy();
    expect(
      within(versions).getByRole("button", { name: "Restore Version 3" }),
    ).toBeTruthy();
  });
});

it("inspects and opens an event independently of its trailing action", () => {
  const inspect = vi.fn(),
    open = vi.fn(),
    save = vi.fn();
  render(
    <EventTimeline
      groups={[
        {
          label: "Today",
          events: [
            {
              key: "a",
              title: "Draft ready",
              onInspect: inspect,
              onPress: open,
              selected: true,
              action: (
                <button type="button" onClick={save}>
                  Save
                </button>
              ),
            },
          ],
        },
      ]}
    />,
  );
  const row = screen.getByRole("button", {
    name: "Draft ready",
    pressed: true,
  });
  fireEvent.focus(row);
  expect(inspect).toHaveBeenCalledWith(true);
  fireEvent.blur(row);
  expect(inspect).toHaveBeenLastCalledWith(false);
  fireEvent.pointerEnter(row, { pointerType: "mouse" });
  expect(inspect).toHaveBeenLastCalledWith(true);
  fireEvent.pointerLeave(row, { pointerType: "mouse" });
  expect(inspect).toHaveBeenLastCalledWith(false);
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(save).toHaveBeenCalledOnce();
  expect(open).not.toHaveBeenCalled();
  fireEvent.click(row);
  expect(open).toHaveBeenCalledOnce();
});
