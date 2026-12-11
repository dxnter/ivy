import * as stylex from "@stylexjs/stylex";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Avatar, initials } from "./avatar.tsx";
import { Badge } from "./badge.tsx";
import { Button } from "./button.tsx";
import { Callout } from "./callout.tsx";
import { DescriptionItem, DescriptionList } from "./description-list.tsx";
import { EmptyState } from "./empty-state.tsx";
import { iconInbox, iconLaptop } from "./icon-set.ts";
import { List, ListRow } from "./list.tsx";
import { Progress } from "./progress.tsx";
import { Rail } from "./rail.tsx";
import { Skeleton } from "./skeleton.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Badge", () => {
  it("shows its label, with the dot and icon hidden from assistive tech", () => {
    render(
      <Badge tone="success" dot icon={<svg data-testid="icon" />}>
        Healthy
      </Badge>,
    );
    const badge = screen.getByText("Healthy");
    expect(badge.tagName).toBe("SPAN");
    expect(badge.querySelector('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.getByTestId("icon")).toBeTruthy();
  });

  it("passes native attributes through", () => {
    render(<Badge title="3 unread">3</Badge>);
    expect(screen.getByTitle("3 unread").textContent).toBe("3");
  });
});

describe("Callout", () => {
  it("names a status before its title so it is not carried by color", () => {
    render(<Callout tone="warning" title="Two builds are waiting." />);
    expect(screen.getByText("Warning:")).toBeTruthy();
    expect(screen.getByText("Two builds are waiting.")).toBeTruthy();
  });

  it("does not name a neutral note", () => {
    const { container } = render(<Callout tone="neutral">Heads up.</Callout>);
    expect(container.textContent).toBe("Heads up.");
  });

  it("dismisses from a named button", () => {
    const onDismiss = vi.fn();
    render(
      <Callout title="Backup finished." onDismiss={onDismiss} tone="success" />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it("takes a role when it announces something", () => {
    render(<Callout role="alert" tone="danger" title="Export failed." />);
    expect(screen.getByRole("alert").textContent).toContain("Export failed.");
  });

  it("renders an action and can drop its icon", () => {
    const { container } = render(
      <Callout icon={false} action={<button type="button">Review</button>}>
        Body
      </Callout>,
    );
    expect(screen.getByRole("button", { name: "Review" })).toBeTruthy();
    expect(container.querySelector("svg")).toBeNull();
  });
});

describe("Skeleton", () => {
  it("is hidden from assistive tech", () => {
    const { container } = render(<Skeleton width={80} />);
    expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe(
      "true",
    );
  });

  it("takes its height from an aspect ratio", () => {
    const { container } = render(
      <Skeleton width={120} aspectRatio="2 / 3" shape="card" />,
    );
    const style = container.firstElementChild?.getAttribute("style") ?? "";
    expect(style).toContain("2 / 3");
    expect(style).toContain("auto");
    expect(style).not.toContain("12px");
  });
});

describe("Progress", () => {
  it("is a named progressbar with its value", () => {
    render(<Progress label="Uploading" value={40} showValue />);
    const bar = screen.getByRole("progressbar", { name: "Uploading" });
    expect(bar.getAttribute("aria-valuenow")).toBe("40");
    expect(bar.textContent).toContain("40%");
  });

  it("has no value while indeterminate", () => {
    render(<Progress label="Scanning" value={null} shape="ring" />);
    const bar = screen.getByRole("progressbar", { name: "Scanning" });
    expect(bar.hasAttribute("aria-valuenow")).toBe(false);
  });

  it("keeps a hidden label for assistive technology", () => {
    render(<Progress label="Storage" value={72} hideLabel />);
    expect(screen.getByRole("progressbar", { name: "Storage" })).toBeTruthy();
  });

  it("draws a stop square or an icon inside a ring, hidden from assistive tech", () => {
    render(
      <>
        <Progress
          shape="ring"
          label="Downloading"
          value={40}
          hideLabel
          inner="stop"
        />
        <Progress
          shape="ring"
          label="Waiting"
          value={null}
          hideLabel
          inner={<svg data-testid="glyph" />}
        />
      </>,
    );
    const downloading = screen.getByRole("progressbar", {
      name: "Downloading",
    });
    expect(downloading.getAttribute("aria-valuenow")).toBe("40");
    const marks = downloading.querySelectorAll('[aria-hidden="true"]');
    expect(marks.length).toBeGreaterThanOrEqual(2);
    expect(
      screen.getByTestId("glyph").closest('[aria-hidden="true"]'),
    ).not.toBeNull();
    expect(
      screen
        .getByRole("progressbar", { name: "Waiting" })
        .contains(screen.getByTestId("glyph")),
    ).toBe(true);
  });

  it("ignores the inner mark on a bar", () => {
    render(
      <Progress label="Copying" value={10} inner={<svg data-testid="x" />} />,
    );
    expect(screen.queryByTestId("x")).toBeNull();
  });
});

describe("Avatar", () => {
  it("takes initials from the first and last words", () => {
    expect(initials("Ada Lovelace")).toBe("AL");
    expect(initials("Grace Brewster Murray Hopper")).toBe("GH");
    expect(initials("cher")).toBe("C");
    expect(initials("  ")).toBe("");
  });

  it("is an image named for the person, showing initials until the photo loads", () => {
    render(<Avatar name="Ada Lovelace" src="/ada.jpg" />);
    const avatar = screen.getByRole("img", { name: "Ada Lovelace" });
    expect(avatar.textContent).toBe("AL");
  });

  it("draws a portrait half as tall again as it is wide", () => {
    render(<Avatar name="Ada Lovelace" shape="portrait" size={40} />);
    const avatar = screen.getByRole("img", { name: "Ada Lovelace" });
    const style = avatar.getAttribute("style") ?? "";
    expect(style).toContain("40px");
    expect(style).toContain("60px");
  });

  it("fades a photo in once it loads, and shows a cached one at once", async () => {
    // An image the test loads by hand, or one already in the cache.
    const images: FakeImage[] = [];
    let cached = false;
    class FakeImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      complete = false;
      naturalWidth = 0;
      crossOrigin: string | null = null;
      set src(_: string) {
        images.push(this);
        if (cached) {
          this.complete = true;
          this.naturalWidth = 64;
        }
      }
    }
    vi.stubGlobal("Image", FakeImage);
    const has = (element: Element | null, style: stylex.StyleXStyles) =>
      classesOf(style).every((name) => element?.classList.contains(name));

    const { container, unmount } = render(
      <Avatar name="Ada Lovelace" src="/ada.jpg" />,
    );
    expect(container.querySelector("img")).toBeNull();
    act(() => {
      const image = images.at(-1) as FakeImage;
      image.complete = true;
      image.naturalWidth = 64;
      image.onload?.();
    });
    const photo = container.querySelector("img");
    expect(has(photo, fades.fade)).toBe(true);
    expect(has(photo, fades.hidden)).toBe(true);
    await waitFor(() =>
      expect(has(container.querySelector("img"), fades.hidden)).toBe(false),
    );
    unmount();

    cached = true;
    const again = render(<Avatar name="Ada Lovelace" src="/ada.jpg" />);
    const instant = again.container.querySelector("img");
    expect(instant).not.toBeNull();
    expect(has(instant, fades.fade)).toBe(false);
    expect(has(instant, fades.hidden)).toBe(false);
  });

  it("is hidden when decorative", () => {
    const { container } = render(<Avatar name="Ada Lovelace" decorative />);
    expect(screen.queryByRole("img")).toBeNull();
    expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe(
      "true",
    );
  });
});

describe("Rail", () => {
  // happy-dom lays nothing out: a list 300px wide holding 900px of items,
  // scrolled to its start.
  const overflowing = () => {
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(
      function (this: HTMLElement) {
        return this.tagName === "UL" ? 900 : 0;
      },
    );
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(
      function (this: HTMLElement) {
        return this.tagName === "UL" ? 300 : 0;
      },
    );
  };
  const items = ["North", "South", "East", "West"].map((name) => (
    <a key={name} href={`#${name}`}>
      {name}
    </a>
  ));

  it("is a named list with one item per child", () => {
    render(<Rail label="Recently added">{items}</Rail>);
    const list = screen.getByRole("list", { name: "Recently added" });
    expect(list.querySelectorAll("li")).toHaveLength(4);
  });

  it("names its controls after the rail, out of the tab order", () => {
    overflowing();
    render(<Rail label="Recently added">{items}</Rail>);
    const next = screen.getByRole("button", { name: "Next in Recently added" });
    expect(next.getAttribute("tabindex")).toBe("-1");
    // At the start there is nothing to go back to.
    expect(
      screen.queryByRole("button", { name: "Previous in Recently added" }),
    ).toBeNull();
  });

  it("takes its own control names", () => {
    overflowing();
    render(
      <Rail label="Cast" previousLabel="Earlier cast" nextLabel="More cast">
        {items}
      </Rail>,
    );
    expect(screen.getByRole("button", { name: "More cast" })).toBeTruthy();
  });

  it("drags with a mouse, settles on an item, and the release is not a click", () => {
    overflowing();
    const scrollBy = vi
      .spyOn(Element.prototype, "scrollBy")
      .mockImplementation(() => {});
    const opened = vi.fn();
    render(
      <Rail label="Recently added">
        <button type="button" onClick={opened}>
          North
        </button>
        <button type="button">South</button>
      </Rail>,
    );
    const list = screen.getByRole("list", { name: "Recently added" });
    const north = screen.getByRole("button", { name: "North" });
    const pointer = { pointerId: 1, pointerType: "mouse", button: 0 };
    fireEvent.pointerDown(north, { ...pointer, clientX: 200 });
    fireEvent.pointerMove(north, { ...pointer, clientX: 120 });
    expect(list.scrollLeft).toBe(80);
    fireEvent.pointerUp(north, { ...pointer, clientX: 120 });
    fireEvent.click(north);
    expect(opened).not.toHaveBeenCalled();
    expect(scrollBy).toHaveBeenCalled();
    // Touch is left to the browser.
    fireEvent.pointerDown(north, { pointerId: 2, pointerType: "touch" });
    fireEvent.pointerMove(north, {
      pointerId: 2,
      pointerType: "touch",
      clientX: 0,
    });
    expect(list.scrollLeft).toBe(80);
  });

  it("pages forward when the next control is pressed", () => {
    overflowing();
    const scrollBy = vi
      .spyOn(Element.prototype, "scrollBy")
      .mockImplementation(() => {});
    render(<Rail label="Recently added">{items}</Rail>);
    fireEvent.click(
      screen.getByRole("button", { name: "Next in Recently added" }),
    );
    expect(scrollBy).toHaveBeenCalledWith(
      expect.objectContaining({ left: 255 }),
    );
  });
});

describe("EmptyState", () => {
  it("titles itself with a heading, with its description and actions", () => {
    render(
      <EmptyState
        icon={iconInbox}
        title="No saved views yet"
        description="Save a set of filters to come back to it."
        actions={<Button>Create a view</Button>}
      />,
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "No saved views yet" }),
    ).toBeTruthy();
    expect(
      screen.getByText("Save a set of filters to come back to it."),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Create a view" })).toBeTruthy();
  });

  it("keeps its icon from assistive tech", () => {
    const { container } = render(
      <EmptyState icon={iconInbox} title="Nothing here" />,
    );
    expect(
      container.querySelector("svg")?.closest('[aria-hidden="true"]'),
    ).not.toBeNull();
  });

  it("drops the heading where one would break the outline", () => {
    render(<EmptyState title="No rows match" titleAs="p" size="sm" />);
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getByText("No rows match").tagName).toBe("P");
  });

  it("sits flush with the content around it when aligned to the start", () => {
    const { container, rerender } = render(
      <EmptyState title="Could not load" />,
    );
    const root = () => container.firstElementChild;
    const flush = classesOf(spacing.flush);
    expect(flush.length).toBeGreaterThan(0);
    expect(flush.some((name) => root()?.classList.contains(name))).toBe(false);
    for (const size of ["sm", "md", "lg"] as const) {
      rerender(<EmptyState align="start" size={size} title="Could not load" />);
      for (const name of flush) expect(root()?.classList).toContain(name);
    }
  });

  it("passes a role through when it reports a failure", () => {
    render(
      <EmptyState
        role="alert"
        tone="danger"
        title="Could not load the list"
        actions={<Button>Try again</Button>}
      />,
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "Could not load the list",
    );
  });
});

describe("DescriptionList", () => {
  const facts = (layout: "horizontal" | "inline" | "stacked") => (
    <DescriptionList layout={layout} aria-label="File">
      <DescriptionItem label="Size">4.2 GB</DescriptionItem>
      <DescriptionItem label="Format">Lossless</DescriptionItem>
    </DescriptionList>
  );

  it.each(["horizontal", "inline", "stacked"] as const)(
    "is a description list of terms and their details, %s",
    (layout) => {
      const { container } = render(facts(layout));
      expect(container.querySelector("dl")?.getAttribute("aria-label")).toBe(
        "File",
      );
      expect(screen.getAllByRole("term").map((t) => t.textContent)).toEqual([
        "Size",
        "Format",
      ]);
      expect(
        screen.getAllByRole("definition").map((d) => d.textContent),
      ).toEqual(["4.2 GB", "Lossless"]);
      // Each term sits with its value, in a div the list may hold.
      const pair = screen.getByText("Size").parentElement;
      expect(pair?.tagName).toBe("DIV");
      expect(pair?.parentElement?.tagName).toBe("DL");
    },
  );

  it("keeps labels beside their values at every width when inline", () => {
    const stacks = classesOf(spacing.stacksNarrow);
    expect(stacks.length).toBeGreaterThan(0);
    const { rerender } = render(facts("horizontal"));
    const item = () => screen.getByText("Size").parentElement;
    expect(stacks.every((name) => item()?.classList.contains(name))).toBe(true);
    rerender(facts("inline"));
    expect(stacks.some((name) => item()?.classList.contains(name))).toBe(false);
    // Still one row per item, on the list's two columns.
    expect(item()?.className).toContain(classesOf(spacing.grid)[0]);
  });

  it("takes a label column width", () => {
    const { container } = render(
      <DescriptionList labelWidth={120}>
        <DescriptionItem label="Size">4.2 GB</DescriptionItem>
      </DescriptionList>,
    );
    expect(container.querySelector("dl")?.getAttribute("style")).toContain(
      "120px",
    );
  });
});

const classesOf = (style: stylex.StyleXStyles) =>
  stylex.props(style).className?.split(" ") ?? [];

// Atomic styles the components should or should not carry. StyleX names a
// class for its property and value, so the same declaration here gives the
// same class.
const spacing = stylex.create({
  flush: { paddingBlock: 0, paddingInline: 0 },
  grid: { display: "grid" },
  stacksNarrow: {
    display: {
      default: null,
      "@container ivy-description-list (max-width: 399px)": "flex",
    },
  },
});

const fades = stylex.create({
  fade: { transitionProperty: "opacity" },
  hidden: { opacity: 0 },
});

describe("ListRow", () => {
  it("shows its title, badges, detail and meta in a named list", () => {
    render(
      <List aria-label="Devices">
        <ListRow
          icon={iconLaptop}
          title="Studio laptop"
          badges={<Badge size="sm">This device</Badge>}
          description="Browser · Desktop"
          meta="Active now"
        />
      </List>,
    );
    const list = screen.getByRole("list", { name: "Devices" });
    expect(list.querySelectorAll("li")).toHaveLength(1);
    expect(screen.getByText("Studio laptop")).toBeTruthy();
    expect(screen.getByText("This device")).toBeTruthy();
    expect(screen.getByText("Browser · Desktop")).toBeTruthy();
    expect(screen.getByText("Active now")).toBeTruthy();
    expect(screen.queryByRole("button")).toBe(null);
  });

  it("is one button across the row with onPress, keeping its actions apart", () => {
    const onPress = vi.fn();
    const onAction = vi.fn();
    render(
      <List aria-label="Devices">
        <ListRow
          title="Studio laptop"
          pressLabel="Studio laptop details"
          onPress={onPress}
          actions={<Button onClick={onAction}>Sign out</Button>}
        />
      </List>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Studio laptop details" }),
    );
    expect(onPress).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(onAction).toHaveBeenCalledOnce();
    expect(onPress).toHaveBeenCalledOnce();
  });
});
