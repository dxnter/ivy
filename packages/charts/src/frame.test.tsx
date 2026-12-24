import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";

import { ChartFrame } from "./frame.tsx";
import { Legend } from "./legend.tsx";
import { Readout } from "./readout.tsx";
import { chartTable, hydrate, parsed, testWidth } from "./test-setup.ts";

afterEach(cleanup);

const table = {
  columns: [{ label: "Region" }, { label: "Orders", numeric: true }],
  rows: [
    { key: "north", cells: ["North", "1,204"] },
    { key: "south", cells: ["South", "880"] },
  ],
};

describe("ChartFrame", () => {
  it("names the figure by its title and describes it by its summary", () => {
    render(
      <ChartFrame
        title="Orders by region"
        description="Last 30 days"
        summary="North leads with 1,204 orders."
        height={120}
      >
        {() => <svg data-testid="plot" />}
      </ChartFrame>,
    );
    const figure = screen.getByRole("figure", { name: "Orders by region" });
    expect(figure.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByText("North leads with 1,204 orders.")).toBeTruthy();
    expect(screen.getByText("Last 30 days")).toBeTruthy();
    expect(screen.getByTestId("plot")).toBeTruthy();
  });

  it("hides the title from view while it still names the figure", () => {
    render(
      <ChartFrame
        title="Orders by region"
        summary="North leads."
        hideTitle
        height={120}
      >
        {() => <svg />}
      </ChartFrame>,
    );
    const figure = screen.getByRole("figure", { name: "Orders by region" });
    const caption = figure.querySelector("figcaption");
    expect(caption?.textContent).toBe("Orders by region");
    // Visually hidden as the summary is: clipped, not removed.
    const hidden = (figure.querySelector("p")?.className ?? "").split(" ");
    expect(hidden.length).toBeGreaterThan(1);
    for (const name of hidden) {
      expect(caption?.classList).toContain(name);
    }
  });

  it("draws the plot at the width its container reports", () => {
    let drawnAt = 0;
    render(
      <ChartFrame title="Orders" height={120}>
        {(width) => {
          drawnAt = width;
          return null;
        }}
      </ChartFrame>,
    );
    expect(drawnAt).toBe(testWidth);
  });

  it("sizes the plot by its width when the height is a function", () => {
    const asked: Array<number> = [];
    render(
      <ChartFrame
        title="Orders"
        height={(width) => {
          asked.push(width);
          return width / 4;
        }}
        state="loading"
      >
        {() => null}
      </ChartFrame>,
    );
    // Measured even while loading, so the placeholder already has the
    // height the plot will take.
    expect(asked.at(-1)).toBe(testWidth);
  });

  it("marks itself busy and holds the readout line while loading", () => {
    const { container } = render(
      <ChartFrame
        title="Orders"
        height={120}
        state="loading"
        readout={<Readout value="1,204" />}
      >
        {() => <svg data-testid="plot" />}
      </ChartFrame>,
    );
    expect(screen.getByRole("figure").getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByTestId("plot")).toBeNull();
    expect(screen.queryByText("1,204")).toBeNull();
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it("says when there is nothing to draw, in place of the plot", () => {
    render(
      <ChartFrame title="Orders" height={120} state="empty">
        {() => <svg data-testid="plot" />}
      </ChartFrame>,
    );
    expect(screen.getByText("Nothing to show yet.")).toBeTruthy();
    expect(screen.queryByTestId("plot")).toBeNull();
  });

  it("alerts when the data could not load", () => {
    render(
      <ChartFrame
        title="Orders"
        height={120}
        state="error"
        errorMessage="The orders service did not answer."
      >
        {() => null}
      </ChartFrame>,
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "The orders service did not answer.",
    );
  });

  it("offers the readings as a table", () => {
    render(
      <ChartFrame title="Orders" height={120} table={table}>
        {() => null}
      </ChartFrame>,
    );
    const disclosure = screen.getByText("View as table");
    expect(disclosure.closest("details")).not.toBeNull();
    // Closed, it holds no rows to rebuild when the chart refreshes.
    expect(screen.queryByRole("table", { hidden: true })).toBeNull();
    chartTable();
    expect(screen.getByRole("columnheader", { name: "Orders" })).toBeTruthy();
    expect(screen.getByRole("cell", { name: "1,204" })).toBeTruthy();
  });

  it.each(["loading", "empty", "error"] as const)(
    "leaves stale readings out of the accessible description while %s",
    (state) => {
      render(
        <ChartFrame
          title="Orders"
          height={120}
          state={state}
          summary="North leads."
        >
          {() => null}
        </ChartFrame>,
      );
      const figure = screen.getByRole("figure", { name: "Orders" });
      expect(figure.hasAttribute("aria-describedby")).toBe(false);
      expect(screen.queryByText("North leads.")).toBeNull();
    },
  );

  it("leaves the table out while loading", () => {
    render(
      <ChartFrame title="Orders" height={120} table={table} state="loading">
        {() => null}
      </ChartFrame>,
    );
    expect(screen.queryByText("View as table")).toBeNull();
  });

  it("places a legend between the title and the plot", () => {
    render(
      <ChartFrame
        title="Orders"
        height={120}
        legend={
          <Legend
            items={[
              { label: "North", color: 1 },
              { label: "South", color: 2 },
            ]}
          />
        }
      >
        {() => null}
      </ChartFrame>,
    );
    const legend = screen.getByRole("list", { name: "Legend" });
    expect(legend.textContent).toBe("NorthSouth");
  });
});

describe("ChartFrame before it is measured", () => {
  // A legend that names the series below 300 pixels and is gone above,
  // and a plot that is taller below.
  const responsive = (
    <ChartFrame
      title="Orders"
      height={(width) => (width < 300 ? 160 : 120)}
      legend={(width) =>
        width < 300 ? <Legend items={[{ label: "North", color: 1 }]} /> : null
      }
      description="By region"
      caption={(width) =>
        width > 0 && width < 300 ? "Latest 30 days shown." : null
      }
      breakpoints={[299.5]}
    >
      {() => <svg data-testid="plot" />}
    </ChartFrame>
  );

  it("renders each span's parts on a server, for a container query to choose", () => {
    const page = parsed(renderToString(responsive));
    const style = page.querySelector("style")?.textContent ?? "";
    // A breakpoint is the first whole width at or past it.
    expect(style).toContain("@container (width >= 0px) and (width < 300px)");
    expect(style).toContain("@container (width >= 300px)");
    expect(style).toContain("height:160px!important");
    expect(style).toContain("height:120px!important");
    // The narrow legend is there, ready to show, so it does not push the
    // page down when it hydrates; the wide span has none to hold.
    const held = page.querySelectorAll("[data-frame-span]");
    expect(held).toHaveLength(2);
    expect(page.querySelector('[aria-label="Legend"]')?.textContent).toBe(
      "North",
    );
    // The narrow caption shows from the first frame, as the description
    // does: its words are the same across its span.
    const caption = page.querySelector("[data-frame-span] span");
    expect(caption?.textContent).toBe("Latest 30 days shown.");
    expect(caption?.className).toBe(
      page.querySelector("figcaption > span:nth-child(2)")?.className,
    );
    expect(page.querySelector('[data-testid="plot"]')).toBeNull();
  });

  it("reports a mismatch when hydrating, so its absence means something", () => {
    let renders = 0;
    function Count() {
      renders += 1;
      return <span>{renders}</span>;
    }
    const { errors, unmount } = hydrate(<Count />);
    expect(errors.length).toBeGreaterThan(0);
    unmount();
  });

  it("hydrates without a mismatch, then renders at the width alone", () => {
    const { container, errors, unmount } = hydrate(responsive);
    expect(errors).toEqual([]);
    expect(container.querySelector("style")).toBeNull();
    expect(container.querySelector("[data-frame-span]")).toBeNull();
    expect(container.querySelector('[aria-label="Legend"]')).toBeNull();
    expect(container.querySelector('[data-testid="plot"]')).not.toBeNull();
    unmount();
  });

  it("asks for breakpoints given as a function only until it is measured", () => {
    let asked = 0;
    const element = (
      <ChartFrame
        title="Orders"
        height={(width) => (width < 300 ? 160 : 120)}
        breakpoints={() => {
          asked += 1;
          return [300];
        }}
      >
        {() => null}
      </ChartFrame>
    );
    const page = parsed(renderToString(element));
    expect(page.querySelector("style")?.textContent).toContain(
      "@container (width >= 300px)",
    );
    const { errors, unmount } = hydrate(element);
    expect(errors).toEqual([]);
    // The server's render, and the browser's render that hydrates it: none
    // once the width is known.
    expect(asked).toBe(3);
    unmount();
  });

  it("holds a plot whose height follows its width with a CSS rule", () => {
    const page = parsed(
      renderToString(
        <ChartFrame
          title="Orders"
          height={(width) => width / 4}
          heightRule="calc(100cqi / 4)"
        >
          {() => null}
        </ChartFrame>,
      ),
    );
    expect(page.querySelector("style")?.textContent).toContain(
      "{height:calc(100cqi / 4)!important}",
    );
  });

  it("renders as it always has without breakpoints", () => {
    const page = parsed(
      renderToString(
        <ChartFrame
          title="Orders"
          height={120}
          legend={() => <Legend items={[{ label: "North", color: 1 }]} />}
        >
          {() => null}
        </ChartFrame>,
      ),
    );
    expect(page.querySelector("style")).toBeNull();
    expect(page.querySelector('[aria-label="Legend"]')).toBeNull();
  });
});

describe("Readout", () => {
  it("shows the idle line while nothing is inspected", () => {
    render(<Readout idle="Each dot is an hour" />);
    expect(screen.getByText("Each dot is an hour")).toBeTruthy();
  });

  it("leads with the value, then what it is", () => {
    const { container } = render(
      <Readout value="1,204" detail="North, March" idle="Unused" />,
    );
    expect(container.textContent).toBe("1,204North, March");
  });

  it("is announced only when the keyboard moved it", () => {
    const { container, rerender } = render(<Readout value="1" />);
    expect(container.firstElementChild?.getAttribute("aria-live")).toBe("off");
    rerender(<Readout value="1" announce />);
    expect(container.firstElementChild?.getAttribute("aria-live")).toBe(
      "polite",
    );
  });

  it("reads several series with their keys", () => {
    const { container } = render(
      <Readout
        value="March"
        entries={[
          { label: "North", value: "12", color: 1 },
          { label: "South", value: "9", color: 2 },
        ]}
      />,
    );
    expect(container.textContent).toBe("March12North9South");
  });
});
