import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Button, IconButton } from "./button.tsx";
// oxlint-disable-next-line import-x/no-namespace -- the test checks every export of the generated set.
import * as set from "./icon-set.ts";
import {
  iconCategories,
  iconCircleCheck,
  iconDownload,
  iconPlus,
  iconSearch,
  iconServer,
  iconTrash2,
  iconTriangleAlert,
  iconWallet,
  iconX,
} from "./icon-set.ts";
import { defineIcon, Icon, IconTile, renderIcon, strokeFor } from "./icon.tsx";
import { Spinner } from "./spinner.tsx";

afterEach(cleanup);

const svg = (container: HTMLElement) => {
  const found = container.querySelector("svg");
  if (found === null) {
    throw new Error("no svg");
  }
  return found;
};

describe("Icon", () => {
  it("draws a glyph from the set, hidden from assistive technology", () => {
    const { container } = render(<Icon icon={iconSearch} />);
    const icon = svg(container);
    expect(icon.dataset.icon).toBe("search");
    expect(icon.getAttribute("aria-hidden")).toBe("true");
    expect(icon.getAttribute("width")).toBe("16");
    expect(icon.getAttribute("viewBox")).toBe("0 0 24 24");
    expect(icon.querySelectorAll("path, circle")).toHaveLength(2);
  });

  it("is an image with a name when labeled", () => {
    render(<Icon icon={iconTriangleAlert} label="Overdue" />);
    expect(screen.getByRole("img", { name: "Overdue" })).toBeTruthy();
  });

  it("holds the stroke in pixels for the size it renders at", () => {
    expect(strokeFor(12)).toBe(1.25);
    expect(strokeFor(16)).toBe(1.5);
    expect(strokeFor(20)).toBe(1.75);
    expect(strokeFor(24)).toBe(2);
    expect(strokeFor(16, "bold")).toBe(2);
    // On the 24 grid a 16px icon needs a 2.25 stroke to draw 1.5px.
    const small = svg(render(<Icon icon={iconX} />).container);
    expect(small.getAttribute("stroke-width")).toBe("2.25");
    const large = svg(render(<Icon icon={iconX} size="xl" />).container);
    expect(large.getAttribute("stroke-width")).toBe("2");
    const custom = svg(render(<Icon icon={iconX} size={32} />).container);
    expect(custom.getAttribute("width")).toBe("32");
  });

  it("draws an app's own glyph, filled or stroked", () => {
    const mark = defineIcon({ name: "leaf", path: "M2 22 22 2", filled: true });
    const filled = svg(render(<Icon icon={mark} />).container);
    expect(filled.getAttribute("fill")).toBe("currentColor");
    expect(filled.getAttribute("stroke")).toBeNull();
    const line = defineIcon({ name: "tick", grid: 16, path: "m3 8 3 3 7-7" });
    const stroked = svg(render(<Icon icon={line} size="xs" />).container);
    expect(stroked.getAttribute("viewBox")).toBe("0 0 16 16");
    expect(stroked.getAttribute("stroke")).toBe("currentColor");
  });

  it("exports each icon under its name, and lists each in a category", () => {
    const exported = Object.entries(set).filter(
      ([key]) => key !== "iconCategories",
    );
    for (const [key, icon] of exported) {
      const name = key
        .slice(4)
        .replaceAll(/(?<=[a-z0-9])([A-Z0-9])/g, "-$1")
        .toLowerCase();
      expect(icon).toMatchObject({ name, grid: 24 });
    }
    const listed = new Set(Object.values(iconCategories).flat());
    expect(listed.size).toBe(exported.length);
    expect(iconCircleCheck.directional).toBe(false);
    expect(set.iconChevronRight.directional).toBe(true);
  });

  it("lists every icon in exactly one category", () => {
    const counts = new Map<string, number>();
    for (const icon of Object.values(iconCategories).flat()) {
      counts.set(icon.name, (counts.get(icon.name) ?? 0) + 1);
    }
    const repeated = [...counts].filter(([, count]) => count > 1);
    expect(repeated).toEqual([]);
    const exported = Object.keys(set).filter((key) => key !== "iconCategories");
    expect(counts.size).toBe(exported.length);
  });
});

describe("icon slots", () => {
  it("draws a definition and passes an element through", () => {
    const { container } = render(
      <>
        {renderIcon(iconPlus, "sm")}
        {renderIcon(<b>custom</b>, "sm")}
      </>,
    );
    expect(svg(container).getAttribute("width")).toBe("14");
    expect(screen.getByText("custom")).toBeTruthy();
  });

  it("takes an icon from the set on buttons", () => {
    const { container } = render(
      <>
        <Button icon={iconDownload}>Export</Button>
        <IconButton label="Delete" icon={iconTrash2} />
      </>,
    );
    const drawn = [...container.querySelectorAll("svg")].map(
      (icon) => icon.dataset.icon,
    );
    expect(drawn).toEqual(["download", "trash-2"]);
    expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
  });
});

describe("IconTile", () => {
  it("is decorative unless labeled", () => {
    const { container } = render(<IconTile icon={iconWallet} tone="accent" />);
    expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe(
      "true",
    );
    render(<IconTile icon={iconServer} label="Server" />);
    expect(screen.getByRole("img", { name: "Server" })).toBeTruthy();
  });
});

describe("Spinner", () => {
  it("names the work when labeled", () => {
    render(<Spinner label="Loading jobs" />);
    expect(screen.getByRole("img", { name: "Loading jobs" })).toBeTruthy();
  });
});
