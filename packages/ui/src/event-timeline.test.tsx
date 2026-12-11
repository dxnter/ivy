import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { EventTimeline } from "./event-timeline.tsx";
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
});
