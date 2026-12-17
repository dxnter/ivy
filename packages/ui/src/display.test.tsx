import * as stylex from "@stylexjs/stylex";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useRef, useState } from "react";
import type { ReactElement } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";

import { AvatarGroup } from "./avatar-group.tsx";
import { Avatar, initials } from "./avatar.tsx";
import { Badge } from "./badge.tsx";
import { Board } from "./board.tsx";
import type { BoardColumn, BoardMove } from "./board.tsx";
import { Button } from "./button.tsx";
import { Callout } from "./callout.tsx";
import { Card, CardBody, CardHeader, CardLink, CardMedia } from "./card.tsx";
import { CodeBlock } from "./code-block.tsx";
import { DescriptionItem, DescriptionList } from "./description-list.tsx";
import { useDragScroll } from "./drag-scroll.ts";
import { EmptyState } from "./empty-state.tsx";
import { CharacterCount } from "./field.tsx";
import { FileList, FileRow, useFileQueue } from "./file-list.tsx";
import { focusRing } from "./focus.ts";
import { iconInbox, iconLaptop } from "./icon-set.ts";
import { Image } from "./image.tsx";
import type { ImageStatus } from "./image.tsx";
import { LinkProvider } from "./link.tsx";
import { List, ListRow } from "./list.tsx";
import { Menu } from "./menu.tsx";
import { Delta, MetricCard, MetricGroup } from "./metric-card.tsx";
import { NextAction } from "./next-action.tsx";
import { ActionGroup } from "./page-header.tsx";
import {
  Masked,
  maskText,
  PrivacyProvider,
  PrivacyToggle,
  useMasked,
} from "./privacy.tsx";
import { Progress } from "./progress.tsx";
import { Rail } from "./rail.tsx";
import { ScrollArea } from "./scroll-area.tsx";
import { Section } from "./section.tsx";
import { Separator } from "./separator.tsx";
import { Skeleton } from "./skeleton.tsx";
import { SortableList } from "./sortable-list.tsx";
import type { SortableMove } from "./sortable-list.tsx";
import { StageStepper } from "./stage-stepper.tsx";
import { ToastProvider } from "./toast.tsx";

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

describe("CodeBlock", () => {
  it("keeps a manual selection when clipboard access fails", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn().mockRejectedValue(new Error("Denied")) },
      configurable: true,
    });
    render(<CodeBlock>sample()</CodeBlock>);
    fireEvent.click(screen.getByRole("button", { name: "Copy code" }));
    await screen.findByText(/Could not copy/);
    expect(window.getSelection()?.toString()).toBe("sample()");
  });
  it("leaves hidden text out of the page and clipboard", () => {
    const { container } = render(
      <PrivacyProvider defaultHidden>
        <CodeBlock>privateValue</CodeBlock>
      </PrivacyProvider>,
    );
    expect(container.textContent).not.toContain("privateValue");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("copies the code it shows and says it did", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(
      <CodeBlock title="invite.sh" language="sh">
        {"pnpm add @dxnter/ui"}
      </CodeBlock>,
    );
    expect(screen.getByText("invite.sh")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copy code" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy(),
    );
    expect(writeText).toHaveBeenCalledWith("pnpm add @dxnter/ui");
  });

  it("leaves the copy button out when the code is not copyable", () => {
    render(<CodeBlock copyable={false}>{"Order #1042 shipped."}</CodeBlock>);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("takes focus, so a keyboard can scroll a long line", () => {
    render(<CodeBlock copyable={false}>{"Order #1042 shipped."}</CodeBlock>);
    const code = screen.getByText("Order #1042 shipped.");
    code.focus();
    expect(document.activeElement).toBe(code);
  });
});

describe("ScrollArea", () => {
  it("scrolls its content in a viewport without the browser's scrollbar", () => {
    render(
      <ScrollArea>
        <p>Northwind release notes</p>
      </ScrollArea>,
    );
    const viewport = screen.getByText("Northwind release notes").parentElement;
    expect(viewport?.style.overflow).toBe("scroll");
    expect(viewport?.classList.contains("base-ui-disable-scrollbar")).toBe(
      true,
    );
  });

  it("draws the focus ring on the viewport, which takes focus to scroll", () => {
    render(
      <ScrollArea>
        <p>Northwind release notes</p>
      </ScrollArea>,
    );
    const viewport = screen.getByText("Northwind release notes").parentElement;
    // The ring, drawn inside the frame that clips the viewport.
    const ring = classesOf([focusRing, spacing.ringInside]);
    expect(ring.length).toBeGreaterThan(0);
    expect(ring.every((name) => viewport?.classList.contains(name))).toBe(true);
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
    render(<Callout role="alert" tone="danger" title="Could not export." />);
    expect(screen.getByRole("alert").textContent).toContain(
      "Could not export.",
    );
  });

  it("keeps the icon with the first line when an action is taller", () => {
    const { container } = render(
      <Callout
        title="Export complete."
        action={<button type="button">Open</button>}
      />,
    );
    const message = screen.getByText("Export complete.").parentElement;
    expect(message?.contains(container.querySelector("svg"))).toBe(true);
    expect(
      message?.contains(screen.getByRole("button", { name: "Open" })),
    ).toBe(false);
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
    const images: Array<FakeImage> = [];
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

describe("AvatarGroup", () => {
  const team = [
    { name: "Ana Lima" },
    { name: "Theo Park" },
    { name: "Mara Quill" },
    { name: "Iris Vale" },
    { name: "Jon Reyes" },
  ];

  it("is a group named by its count, with the rest behind a button", () => {
    render(<AvatarGroup items={team} />);
    const group = screen.getByRole("group", { name: "5 people" });
    const shown = within(group).getAllByRole("img");
    expect(shown.map((avatar) => avatar.getAttribute("aria-label"))).toEqual([
      "Ana Lima",
      "Theo Park",
      "Mara Quill",
    ]);
    expect(within(group).getByRole("button", { name: "+2 more" })).toBeTruthy();
  });

  it("opens a list of everyone from the button", async () => {
    render(<AvatarGroup items={team} max={2} label="Viewing this page" />);
    fireEvent.click(screen.getByRole("button", { name: "+4 more" }));
    const list = await screen.findByRole("list");
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([
      "ALAna Lima",
      "TPTheo Park",
      "MQMara Quill",
      "IVIris Vale",
      "JRJon Reyes",
    ]);
    expect(
      screen.getByRole("dialog", { name: "Viewing this page" }),
    ).toBeTruthy();
  });

  it("shows everyone with no button when they fit, and reads Avatars", () => {
    render(
      <AvatarGroup max={3}>
        <Avatar name="Ana Lima" />
        <Avatar name="Theo Park" tone="accent" />
        <Avatar name="Theo Park" />
      </AvatarGroup>,
    );
    const group = screen.getByRole("group", { name: "3 people" });
    expect(within(group).getAllByRole("img")).toHaveLength(3);
    expect(within(group).queryByRole("button")).toBeNull();
  });

  it("names one person in the singular, and renders nothing for no one", () => {
    const { container, rerender } = render(
      <AvatarGroup items={[{ name: "Ana Lima" }]} />,
    );
    expect(screen.getByRole("group", { name: "1 person" })).toBeTruthy();
    rerender(<AvatarGroup items={[]} />);
    expect(container.firstChild).toBeNull();
  });
});

function DragRow({ onChoose }: { onChoose: () => void }) {
  const row = useRef<HTMLUListElement>(null);
  useDragScroll(row);
  return (
    <ul ref={row} aria-label="Services">
      <li>
        <button type="button" onClick={onChoose}>
          North
        </button>
      </li>
    </ul>
  );
}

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
    expect(list.hasAttribute("aria-busy")).toBe(false);
  });

  it("says it is busy while its items load", () => {
    render(
      <Rail label="Recently added" busy>
        {items}
      </Rail>,
    );
    expect(
      screen
        .getByRole("list", { name: "Recently added" })
        .getAttribute("aria-busy"),
    ).toBe("true");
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

  it("takes focus itself only when it overflows with nothing to focus", () => {
    overflowing();
    const { unmount } = render(<Rail label="Recently added">{items}</Rail>);
    expect(
      screen
        .getByRole("list", { name: "Recently added" })
        .hasAttribute("tabindex"),
    ).toBe(false);
    unmount();
    render(
      <Rail label="Recently added">
        <p>North</p>
        <p>South</p>
      </Rail>,
    );
    expect(
      screen
        .getByRole("list", { name: "Recently added" })
        .getAttribute("tabindex"),
    ).toBe("0");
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

  it("keeps snapping off through a drag that starts before the last one settles", () => {
    overflowing();
    vi.spyOn(Element.prototype, "scrollBy").mockImplementation(() => {});
    render(<Rail label="Recently added">{items}</Rail>);
    const list = screen.getByRole("list", { name: "Recently added" });
    const pointer = { pointerId: 1, pointerType: "mouse", button: 0 };
    const drag = (from: number, to: number) => {
      fireEvent.pointerDown(list, { ...pointer, clientX: from });
      fireEvent.pointerMove(list, { ...pointer, clientX: to });
    };
    drag(200, 120);
    fireEvent.pointerUp(list, { ...pointer, clientX: 120 });
    // The row is still settling when the next drag starts. The browser
    // ends a scroll after each move the drag makes; none of those may turn
    // snapping back on, or the row jumps an item at a time.
    drag(200, 150);
    fireEvent.scroll(list);
    list.dispatchEvent(new Event("scrollend"));
    expect(list.style.getPropertyValue("scroll-snap-type")).toBe("none");
    fireEvent.pointerMove(list, { ...pointer, clientX: 100 });
    list.dispatchEvent(new Event("scrollend"));
    expect(list.style.getPropertyValue("scroll-snap-type")).toBe("none");
    fireEvent.pointerUp(list, { ...pointer, clientX: 100 });
  });

  it("lends its mouse drag to a scroller of another shape", () => {
    overflowing();
    vi.spyOn(Element.prototype, "scrollBy").mockImplementation(() => {});
    const chosen = vi.fn();
    render(<DragRow onChoose={chosen} />);
    const row = screen.getByRole("list", { name: "Services" });
    const north = screen.getByRole("button", { name: "North" });
    const pointer = { pointerId: 1, pointerType: "mouse", button: 0 };
    fireEvent.pointerDown(north, { ...pointer, clientX: 200 });
    fireEvent.pointerMove(north, { ...pointer, clientX: 120 });
    expect(row.scrollLeft).toBe(80);
    fireEvent.pointerUp(north, { ...pointer, clientX: 120 });
    fireEvent.click(north);
    expect(chosen).not.toHaveBeenCalled();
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

  it("pages to the first item cut off, and back to the items before", () => {
    overflowing();
    const scrollBy = vi
      .spyOn(Element.prototype, "scrollBy")
      .mockImplementation(() => {});
    // Items 130px wide, 10px apart, in a row 300px wide: the third is cut
    // off at the far edge.
    let scrolled = 0;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      function (this: Element) {
        const index =
          this.tagName === "LI"
            ? [...(this.parentElement?.children ?? [])].indexOf(this)
            : -1;
        const left = index < 0 ? 0 : index * 140 - scrolled;
        const width = index < 0 ? 300 : 130;
        return DOMRect.fromRect({ x: left, y: 0, width, height: 40 });
      },
    );
    render(<Rail label="Recently added">{items}</Rail>);
    fireEvent.click(
      screen.getByRole("button", { name: "Next in Recently added" }),
    );
    expect(scrollBy).toHaveBeenLastCalledWith(
      expect.objectContaining({ left: 280 }),
    );
    scrolled = 280;
    const list = screen.getByRole("list", { name: "Recently added" });
    list.scrollLeft = 280;
    fireEvent.scroll(list);
    fireEvent.click(
      screen.getByRole("button", { name: "Previous in Recently added" }),
    );
    expect(scrollBy).toHaveBeenLastCalledWith(
      expect.objectContaining({ left: -280 }),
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

  it("titles a whole page with its one h1", () => {
    render(
      <EmptyState title="This page does not exist" titleAs="h1" size="lg" />,
    );
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "This page does not exist",
    );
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
      for (const name of flush) {
        expect(root()?.classList).toContain(name);
      }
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
  const stubClipboard = () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    return writeText;
  };

  it("copies a copyable value, or the copyValue it is given", async () => {
    const writeText = stubClipboard();
    render(
      <ToastProvider>
        <DescriptionList>
          <DescriptionItem label="Workspace ID" copyable>
            ws_4k9d2m
          </DescriptionItem>
          <DescriptionItem
            label="Webhook"
            copyable
            copyValue="https://example.test/hooks/1042"
          >
            example.test/hooks/1042
          </DescriptionItem>
          <DescriptionItem label="Region">North</DescriptionItem>
        </DescriptionList>
      </ToastProvider>,
    );
    expect(screen.getAllByRole("button")).toHaveLength(2);
    expect(screen.getAllByRole("definition")[0]?.textContent).toBe("ws_4k9d2m");
    fireEvent.click(screen.getByRole("button", { name: "Copy Workspace ID" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("ws_4k9d2m"));
    fireEvent.click(screen.getByRole("button", { name: "Copy Webhook" }));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith("https://example.test/hooks/1042"),
    );
  });

  it("reads the value as shown when it is not text and has no copyValue", async () => {
    const writeText = stubClipboard();
    render(
      <ToastProvider>
        <DescriptionList>
          <DescriptionItem label={<span>Order</span>} copyable>
            <code>#1042</code>
          </DescriptionItem>
        </DescriptionList>
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Copy value" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("#1042"));
  });

  it("hides a masked value until its button shows it", () => {
    const { container } = render(
      <ToastProvider>
        <DescriptionList>
          <DescriptionItem label="Secret key" masked>
            sk_test_4242example
          </DescriptionItem>
        </DescriptionList>
      </ToastProvider>,
    );
    expect(container.textContent).not.toContain("sk_test_4242example");
    expect(screen.getByRole("img", { name: "Hidden" }).textContent).toBe(
      maskText,
    );
    const show = screen.getByRole("button", { name: "Show Secret key" });
    expect(show.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(show);
    expect(container.textContent).toContain("sk_test_4242example");
    expect(show.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(show);
    expect(container.textContent).not.toContain("sk_test_4242example");
  });

  it("copies a masked value without showing it", async () => {
    const writeText = stubClipboard();
    const { container } = render(
      <ToastProvider>
        <DescriptionList>
          <DescriptionItem label="Secret key" masked copyable>
            sk_test_4242example
          </DescriptionItem>
        </DescriptionList>
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Copy Secret key" }));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith("sk_test_4242example"),
    );
    expect(container.textContent).not.toContain("sk_test_4242example");
  });

  it("stays hidden while a privacy provider hides values", () => {
    const { container } = render(
      <ToastProvider>
        <PrivacyProvider defaultHidden>
          <DescriptionList>
            <DescriptionItem label="Secret key" masked copyable>
              sk_test_4242example
            </DescriptionItem>
          </DescriptionList>
        </PrivacyProvider>
      </ToastProvider>,
    );
    const show = screen.getByRole("button", { name: "Show Secret key" });
    expect(show.hasAttribute("disabled")).toBe(true);
    expect(
      screen
        .getByRole("button", { name: "Copy Secret key" })
        .hasAttribute("disabled"),
    ).toBe(true);
    fireEvent.click(show);
    expect(container.textContent).not.toContain("sk_test_4242example");
  });
});

const classesOf = (style: stylex.StyleXStyles) =>
  stylex.props(style).className?.split(" ") ?? [];

// Atomic styles the components should or should not carry. StyleX names a
// class for its property and value, so the same declaration here gives the
// same class.
const spacing = stylex.create({
  flush: { paddingBlock: 0, paddingInline: 0 },
  ringInside: { outlineOffset: -2 },
  grid: { display: "grid" },
  stacksNarrow: {
    display: {
      default: null,
      "@container ivy-description-list (max-width: 399px)": "flex",
    },
  },
});

const bleeds = stylex.create({
  narrowShell: {
    borderRadius: {
      default: null,
      "@container ivy-shell (max-width: 639px)": 0,
    },
    borderInlineWidth: {
      default: null,
      "@container ivy-shell (max-width: 639px)": 0,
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

  it("keeps its title and badges apart in its button's text", () => {
    render(
      <List aria-label="Devices">
        <ListRow
          title="Studio laptop"
          badges={<Badge size="sm">This device</Badge>}
          onPress={() => {}}
        />
      </List>,
    );
    expect(screen.getByRole("button").textContent).toBe(
      "Studio laptop This device",
    );
  });
});

describe("ListRow with swipe actions", () => {
  const touch = { pointerType: "touch", pointerId: 4, isPrimary: true };

  function Inbox({
    onArchive = () => {},
    onDelete = () => {},
    onFlag = () => {},
    onPress,
  }: {
    onArchive?: () => void;
    onDelete?: () => void;
    onFlag?: () => void;
    onPress?: () => void;
  }) {
    return (
      <List aria-label="Messages">
        <ListRow
          title="Quarterly plan"
          description="From Ana Lima"
          {...(onPress === undefined ? {} : { onPress })}
          swipeActions={{
            leading: [{ label: "Flag", onAction: onFlag }],
            trailing: [
              { label: "Delete", tone: "danger", onAction: onDelete },
              { label: "Archive", onAction: onArchive },
            ],
          }}
        />
      </List>
    );
  }

  const row = () =>
    screen.getByRole("list", { name: "Messages" }).querySelector("li")!;
  const sized = () => {
    vi.spyOn(row(), "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ x: 0, y: 0, width: 360, height: 64 }),
    );
  };
  const strip = (side: "leading" | "trailing") =>
    row().querySelector<HTMLElement>(`[data-swipe-actions="${side}"]`)!;
  const swipe = (from: number, to: number, y = 30) => {
    fireEvent.pointerDown(row(), { ...touch, clientX: from, clientY: y });
    fireEvent.pointerMove(row(), {
      ...touch,
      clientX: from + (to - from) / 2,
      clientY: y,
    });
    fireEvent.pointerMove(row(), { ...touch, clientX: to, clientY: y });
    fireEvent.pointerUp(row(), { ...touch, clientX: to, clientY: y });
  };

  it("lists the same actions in a menu, destructive ones last", async () => {
    const onDelete = vi.fn();
    render(<Inbox onDelete={onDelete} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Quarterly plan actions" }),
    );
    const items = await screen.findAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "Flag",
      "Archive",
      "Delete",
    ]);
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it("opens to its actions after a short swipe, and runs the one tapped", () => {
    const onArchive = vi.fn();
    render(<Inbox onArchive={onArchive} />);
    sized();
    swipe(300, 200);
    // Two trailing actions, 72px each, stay open.
    expect(strip("trailing").style.width).toBe("144px");
    const buttons = strip("trailing").querySelectorAll("button");
    // The primary sits at the edge, last in the strip.
    expect([...buttons].map((button) => button.textContent)).toEqual([
      "Archive",
      "Delete",
    ]);
    fireEvent.pointerDown(buttons[0]!, { ...touch, clientX: 250, clientY: 30 });
    fireEvent.click(buttons[0]!);
    expect(onArchive).toHaveBeenCalledOnce();
    expect(strip("trailing").style.width).toBe("0px");
  });

  it("runs the primary action after a full swipe", () => {
    const onDelete = vi.fn();
    const onFlag = vi.fn();
    render(<Inbox onDelete={onDelete} onFlag={onFlag} />);
    sized();
    swipe(340, 60);
    expect(onDelete).toHaveBeenCalledOnce();
    expect(strip("trailing").style.width).toBe("0px");
    swipe(60, 320);
    expect(onFlag).toHaveBeenCalledOnce();
  });

  it("springs back from a swipe too short to open", () => {
    render(<Inbox />);
    sized();
    swipe(300, 260);
    expect(strip("trailing").style.width).toBe("0px");
  });

  it("leaves a vertical swipe, the screen's edge and a mouse alone", () => {
    const onPress = vi.fn();
    render(<Inbox onPress={onPress} />);
    sized();
    // Up and down first: a scroll.
    fireEvent.pointerDown(row(), { ...touch, clientX: 300, clientY: 30 });
    fireEvent.pointerMove(row(), { ...touch, clientX: 296, clientY: 60 });
    fireEvent.pointerMove(row(), { ...touch, clientX: 200, clientY: 70 });
    expect(strip("trailing").style.width).toBe("0px");
    fireEvent.pointerUp(row(), { ...touch, clientX: 200, clientY: 70 });
    // From the screen's edge: the browser's swipe back.
    swipe(8, 300);
    expect(strip("leading").style.width).toBe("0px");
    // A mouse drag.
    fireEvent.pointerDown(row(), {
      pointerType: "mouse",
      pointerId: 1,
      isPrimary: true,
      clientX: 300,
      clientY: 30,
    });
    fireEvent.pointerMove(row(), {
      pointerType: "mouse",
      pointerId: 1,
      isPrimary: true,
      clientX: 100,
      clientY: 30,
    });
    expect(strip("trailing").style.width).toBe("0px");
  });

  it("does not press the row when a swipe ends on it", () => {
    const onPress = vi.fn();
    render(<Inbox onPress={onPress} />);
    sized();
    swipe(300, 200);
    fireEvent.click(screen.getByRole("button", { name: "Quarterly plan" }));
    expect(onPress).not.toHaveBeenCalled();
    // A tap on the open row closes it, and only then is the row pressed.
    fireEvent.pointerDown(row(), { ...touch, clientX: 40, clientY: 30 });
    fireEvent.click(screen.getByRole("button", { name: "Quarterly plan" }));
    expect(onPress).not.toHaveBeenCalled();
    expect(strip("trailing").style.width).toBe("0px");
    fireEvent.click(screen.getByRole("button", { name: "Quarterly plan" }));
    expect(onPress).toHaveBeenCalledOnce();
  });
});

describe("SortableList", () => {
  interface Stage {
    id: string;
    name: string;
  }
  const stages: Array<Stage> = [
    { id: "brief", name: "Brief" },
    { id: "design", name: "Design" },
    { id: "build", name: "Build" },
  ];

  function Stages({
    initial = stages,
    disabled = false,
    onReorder,
  }: {
    initial?: Array<Stage>;
    disabled?: boolean;
    onReorder?: (next: Array<Stage>, move: SortableMove<Stage>) => void;
  }) {
    const [order, setOrder] = useState(initial);
    return (
      <SortableList
        label="Project stages"
        items={order}
        getKey={(stage) => stage.id}
        getLabel={(stage) => stage.name}
        disabled={disabled}
        onReorder={(next, move) => {
          setOrder(next);
          onReorder?.(next, move);
        }}
        renderItem={(stage, { handle }) => (
          <ListRow title={stage.name} actions={handle} />
        )}
      />
    );
  }

  // happy-dom lays nothing out, so each row is drawn 64px tall in its
  // list's order, and anything inside a row takes the row's box.
  function layOut() {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      function (this: Element) {
        const row = this.closest("li");
        const index =
          row?.parentElement == null
            ? 0
            : [...row.parentElement.children].indexOf(row);
        return DOMRect.fromRect({
          x: 0,
          y: index * 64,
          width: 480,
          height: 64,
        });
      },
    );
  }

  const tick = () =>
    act(
      () =>
        new Promise<void>((done) => {
          setTimeout(done, 20);
        }),
    );
  const status = () =>
    screen
      .getAllByRole("status")
      .find((region) => region.getAttribute("aria-live") === "polite");
  const titles = () =>
    [...screen.getByRole("list", { name: "Project stages" }).children].map(
      (row) => row.textContent,
    );

  it("is a named list with a grip named for each row", () => {
    render(<Stages />);
    expect(titles()).toEqual(["Brief", "Design", "Build"]);
    const grip = screen.getByRole("button", { name: "Reorder Design" });
    expect(grip.hasAttribute("disabled")).toBe(false);
    expect(grip.getAttribute("aria-describedby")).toBeTruthy();
  });

  it("moves a row from the keyboard and announces each step politely", async () => {
    layOut();
    const onReorder = vi.fn();
    render(<Stages onReorder={onReorder} />);
    const grip = screen.getByRole("button", { name: "Reorder Brief" });
    grip.focus();
    fireEvent.keyDown(grip, { code: "Space", key: " " });
    await tick();
    expect(status()?.textContent).toBe("Picked up Brief at position 1 of 3.");
    fireEvent.keyDown(grip, { code: "ArrowDown", key: "ArrowDown" });
    await tick();
    expect(status()?.textContent).toBe("Moved Brief to position 2 of 3.");
    fireEvent.keyDown(grip, { code: "Space", key: " " });
    await tick();
    expect(status()?.textContent).toBe("Dropped Brief at position 2 of 3.");
    expect(onReorder).toHaveBeenCalledOnce();
    expect(onReorder).toHaveBeenCalledWith([stages[1], stages[0], stages[2]], {
      item: stages[0],
      from: 0,
      to: 1,
    });
    expect(titles()).toEqual(["Design", "Brief", "Build"]);
  });

  it("puts a row back on Escape without reordering", async () => {
    layOut();
    const onReorder = vi.fn();
    render(<Stages onReorder={onReorder} />);
    const grip = screen.getByRole("button", { name: "Reorder Design" });
    grip.focus();
    fireEvent.keyDown(grip, { code: "Space", key: " " });
    await tick();
    fireEvent.keyDown(grip, { code: "ArrowDown", key: "ArrowDown" });
    await tick();
    fireEvent.keyDown(grip, { code: "Escape", key: "Escape" });
    await tick();
    expect(status()?.textContent).toBe("Returned Design to position 2 of 3.");
    expect(onReorder).not.toHaveBeenCalled();
    expect(titles()).toEqual(["Brief", "Design", "Build"]);
  });

  it("turns its grips off when disabled or holding one item", () => {
    const { unmount } = render(<Stages disabled />);
    for (const grip of screen.getAllByRole("button", { name: /^Reorder / })) {
      expect(grip.hasAttribute("disabled")).toBe(true);
    }
    unmount();
    render(<Stages initial={[{ id: "brief", name: "Brief" }]} />);
    expect(
      screen
        .getByRole("button", { name: "Reorder Brief" })
        .hasAttribute("disabled"),
    ).toBe(true);
  });

  it("shows an empty list with nothing in it", () => {
    render(<Stages initial={[]} />);
    expect(titles()).toEqual([]);
  });
});

describe("Board", () => {
  interface Task {
    id: string;
    title: string;
  }
  const columns: Array<BoardColumn<Task>> = [
    {
      id: "todo",
      title: "To do",
      items: [
        { id: "NW-1", title: "Draft the brief" },
        { id: "NW-2", title: "Book the venue" },
      ],
    },
    {
      id: "doing",
      title: "In progress",
      items: [{ id: "NW-3", title: "Order samples" }],
    },
    { id: "done", title: "Done", items: [] },
  ];

  function Tasks({
    initial = columns,
    disabled = false,
    onMove,
  }: {
    initial?: Array<BoardColumn<Task>>;
    disabled?: boolean;
    onMove?: (next: Array<BoardColumn<Task>>, move: BoardMove<Task>) => void;
  }) {
    const [board, setBoard] = useState(initial);
    return (
      <Board
        label="Northwind tasks"
        columns={board}
        getKey={(task) => task.id}
        getLabel={(task) => task.title}
        disabled={disabled}
        onMove={(next, move) => {
          setBoard(next);
          onMove?.(next, move);
        }}
        renderCard={(task, { handle, moves }) => (
          <div>
            <span>{task.title}</span>
            <Menu
              trigger={<button type="button">{`${task.title} actions`}</button>}
            >
              {moves}
            </Menu>
            {handle}
          </div>
        )}
      />
    );
  }

  // happy-dom lays nothing out, so each column's cards are drawn 288px
  // wide, 300px apart, and each card 64px tall in its column's order;
  // anything inside a card takes the card's box.
  function layOut() {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      function (this: Element) {
        const lists = [
          ...screen
            .getByRole("region", { name: "Northwind tasks" })
            .querySelectorAll("ul"),
        ];
        const card = this.closest("li");
        const list = card?.parentElement ?? this.querySelector("ul");
        const x =
          list == null ? 0 : lists.indexOf(list as HTMLUListElement) * 300;
        if (card?.parentElement == null) {
          return DOMRect.fromRect({ x, y: 0, width: 288, height: 400 });
        }
        const index = [...card.parentElement.children].indexOf(card);
        return DOMRect.fromRect({ x, y: index * 64, width: 288, height: 64 });
      },
    );
  }

  const tick = () =>
    act(
      () =>
        new Promise<void>((done) => {
          setTimeout(done, 20);
        }),
    );
  const status = () =>
    screen
      .getAllByRole("status")
      .find((region) => region.getAttribute("aria-live") === "polite");
  const titles = (column: string) =>
    [...screen.getByRole("list", { name: column }).children].map(
      (card) => card.querySelector("span")?.textContent,
    );
  const press = async (name: string, code: string, key = code) => {
    fireEvent.keyDown(screen.getByRole("button", { name }), { code, key });
    await tick();
  };

  it("names each column's list by its title and counts its cards", () => {
    render(<Tasks />);
    expect(
      screen.getByRole("region", { name: "Northwind tasks" }),
    ).toBeTruthy();
    expect(titles("To do")).toEqual(["Draft the brief", "Book the venue"]);
    expect(titles("In progress")).toEqual(["Order samples"]);
    expect(titles("Done")).toEqual([]);
    expect(screen.getByText("No cards")).toBeTruthy();
    const grip = screen.getByRole("button", { name: "Move Book the venue" });
    expect(grip.getAttribute("aria-describedby")).toBeTruthy();
    expect(
      within(screen.getByRole("radiogroup", { name: "Column" }))
        .getAllByRole("radio")
        .map((option) => option.textContent),
    ).toEqual(["To do", "In progress", "Done"]);
  });

  it("moves a card within its column from the keyboard", async () => {
    layOut();
    const onMove = vi.fn();
    render(<Tasks onMove={onMove} />);
    screen.getByRole("button", { name: "Move Draft the brief" }).focus();
    await press("Move Draft the brief", "Space", " ");
    expect(status()?.textContent).toBe(
      "Picked up Draft the brief in To do, position 1 of 2.",
    );
    await press("Move Draft the brief", "ArrowDown");
    expect(status()?.textContent).toBe(
      "Moved Draft the brief to To do, position 2 of 2.",
    );
    await press("Move Draft the brief", "Space", " ");
    expect(status()?.textContent).toBe(
      "Dropped Draft the brief in To do, position 2 of 2.",
    );
    expect(onMove).toHaveBeenCalledOnce();
    expect(onMove.mock.calls[0]?.[1]).toEqual({
      item: columns[0]?.items[0],
      from: { column: "todo", index: 0 },
      to: { column: "todo", index: 1 },
    });
    expect(titles("To do")).toEqual(["Book the venue", "Draft the brief"]);
  });

  it("moves a card across columns from the keyboard", async () => {
    layOut();
    const onMove = vi.fn();
    render(<Tasks onMove={onMove} />);
    screen.getByRole("button", { name: "Move Book the venue" }).focus();
    await press("Move Book the venue", "Space", " ");
    await press("Move Book the venue", "ArrowRight");
    expect(status()?.textContent).toBe(
      "Moved Book the venue to In progress, position 2 of 2.",
    );
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Move Book the venue" }),
    );
    await press("Move Book the venue", "ArrowUp");
    expect(status()?.textContent).toBe(
      "Moved Book the venue to In progress, position 1 of 2.",
    );
    await press("Move Book the venue", "ArrowRight");
    expect(status()?.textContent).toBe(
      "Moved Book the venue to Done, position 1 of 1.",
    );
    await press("Move Book the venue", "Space", " ");
    expect(status()?.textContent).toBe(
      "Dropped Book the venue in Done, position 1 of 1.",
    );
    expect(onMove).toHaveBeenCalledOnce();
    expect(onMove.mock.calls[0]?.[1]).toEqual({
      item: columns[0]?.items[1],
      from: { column: "todo", index: 1 },
      to: { column: "done", index: 0 },
    });
    expect(titles("To do")).toEqual(["Draft the brief"]);
    expect(titles("Done")).toEqual(["Book the venue"]);
  });

  it("puts a card back on Escape without moving it", async () => {
    layOut();
    const onMove = vi.fn();
    render(<Tasks onMove={onMove} />);
    screen.getByRole("button", { name: "Move Draft the brief" }).focus();
    await press("Move Draft the brief", "Space", " ");
    await press("Move Draft the brief", "ArrowRight");
    await press("Move Draft the brief", "Escape");
    expect(status()?.textContent).toBe(
      "Returned Draft the brief to To do, position 1 of 2.",
    );
    expect(onMove).not.toHaveBeenCalled();
    expect(titles("To do")).toEqual(["Draft the brief", "Book the venue"]);
    expect(titles("In progress")).toEqual(["Order samples"]);
  });

  it("moves a card to the end of another column from its menu", async () => {
    const onMove = vi.fn();
    render(<Tasks onMove={onMove} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Draft the brief actions" }),
    );
    expect(
      (await screen.findAllByRole("menuitem")).map((item) => item.textContent),
    ).toEqual(["In progress", "Done"]);
    fireEvent.click(screen.getByRole("menuitem", { name: "In progress" }));
    expect(onMove.mock.calls[0]?.[1]).toEqual({
      item: columns[0]?.items[0],
      from: { column: "todo", index: 0 },
      to: { column: "doing", index: 1 },
    });
    expect(titles("In progress")).toEqual(["Order samples", "Draft the brief"]);
    expect(status()?.textContent).toBe(
      "Moved Draft the brief to In progress, position 2 of 2.",
    );
  });

  it("turns off every grip and move when disabled", async () => {
    render(<Tasks disabled />);
    for (const grip of screen.getAllByRole("button", { name: /^Move / })) {
      expect(grip.hasAttribute("disabled")).toBe(true);
    }
    fireEvent.click(
      screen.getByRole("button", { name: "Order samples actions" }),
    );
    for (const item of await screen.findAllByRole("menuitem")) {
      expect(item.getAttribute("aria-disabled")).toBe("true");
    }
  });
});

describe("Card", () => {
  it("names an article by its header's title", () => {
    render(
      <Card as="article">
        <CardHeader title="North bed" description="Tomatoes and basil" />
      </Card>,
    );
    expect(screen.getByRole("article", { name: "North bed" })).toBeTruthy();
    expect(
      screen.getByRole("heading", { level: 3, name: "North bed" }),
    ).toBeTruthy();
  });

  it("does not label a card that has no header", () => {
    render(
      <Card as="article">
        <CardBody>Loose notes</CardBody>
      </Card>,
    );
    expect(screen.getByRole("article").hasAttribute("aria-labelledby")).toBe(
      false,
    );
  });

  // Its name and a horizontal picture's room come from its own children
  // while it renders, so a server draws them and hydrating changes nothing.
  it("renders its name and its picture's room on a server", async () => {
    const node = (
      <Card as="article" orientation="horizontal">
        <CardHeader title="North bed" />
        <CardMedia inset width={72}>
          <span>Picture</span>
        </CardMedia>
      </Card>
    );
    const html = renderToString(node);
    expect(html).toContain("aria-labelledby");
    const { errors, container } = await hydrate(node, html);
    expect(errors).toEqual([]);
    expect(container.innerHTML).toBe(html);
    expect(screen.getByRole("article", { name: "North bed" })).toBeTruthy();
  });

  it("finds a picture inside a component of its own once it mounts", async () => {
    function Picture() {
      return (
        <CardMedia>
          <span>Picture</span>
        </CardMedia>
      );
    }
    const node = (
      <Card orientation="horizontal">
        <CardHeader title="North bed" />
        <Picture />
      </Card>
    );
    const html = renderToString(node);
    const server = document.createElement("div");
    server.innerHTML = html;
    expect(server.firstElementChild?.hasAttribute("style")).toBe(false);
    const { container } = await hydrate(node, html);
    expect(container.firstElementChild?.getAttribute("style")).toContain(
      "112px",
    );
  });

  it("links its title, with its actions outside the link", () => {
    render(
      <Card>
        <CardHeader
          title={<CardLink href="/beds/north">North bed</CardLink>}
          actions={<button type="button">Share</button>}
        />
      </Card>,
    );
    const link = screen.getByRole("link", { name: "North bed" });
    expect(link.getAttribute("href")).toBe("/beds/north");
    expect(link.contains(screen.getByRole("button", { name: "Share" }))).toBe(
      false,
    );
  });

  it("leaves its link inert when disabled", () => {
    render(
      <Card disabled>
        <CardHeader title={<CardLink href="/beds/winter">Winter</CardLink>} />
      </Card>,
    );
    const link = screen.getByRole("link", { name: "Winter" });
    expect(link.hasAttribute("href")).toBe(false);
    expect(link.getAttribute("aria-disabled")).toBe("true");
  });

  it("goes through the LinkProvider's link", () => {
    render(
      <LinkProvider
        renderLink={({ children, ...props }) => (
          <a data-router="" {...props}>
            {children}
          </a>
        )}
      >
        <Card>
          <CardHeader title={<CardLink href="/beds">Beds</CardLink>} />
        </Card>
      </LinkProvider>,
    );
    expect(
      screen.getByRole("link", { name: "Beds" }).hasAttribute("data-router"),
    ).toBe(true);
  });

  it("asks for a Card around its parts", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<CardBody>Alone</CardBody>)).toThrow(
      "CardBody must be inside a Card",
    );
  });

  it("bleeds by the width of the shell it is in, as the shell lays itself out", () => {
    const { container } = render(
      <Card bleed>
        <CardBody>Runs edge to edge on a narrow shell</CardBody>
      </Card>,
    );
    const card = container.firstElementChild;
    expect(
      classesOf(bleeds.narrowShell).every((name) =>
        card?.classList.contains(name),
      ),
    ).toBe(true);
  });
});

describe("Section", () => {
  it("heads its content at the level given", () => {
    render(
      <Section title="Greenhouse" level={3} description="Three bays">
        Content
      </Section>,
    );
    expect(
      screen.getByRole("heading", { level: 3, name: "Greenhouse" }),
    ).toBeTruthy();
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("is a region named by its title as a landmark", () => {
    render(
      <Section title="Greenhouse" landmark>
        Content
      </Section>,
    );
    expect(screen.getByRole("region", { name: "Greenhouse" })).toBeTruthy();
  });

  it("keeps a hidden title for assistive technology", () => {
    render(
      <Section title="Filters" hideTitle landmark>
        Content
      </Section>,
    );
    expect(screen.getByRole("region", { name: "Filters" })).toBeTruthy();
  });
});

describe("Separator", () => {
  it("is announced as a separator", () => {
    render(<Separator orientation="vertical" />);
    const line = screen.getByRole("separator");
    expect(line.getAttribute("aria-orientation")).toBe("vertical");
  });

  it("is hidden when decorative", () => {
    render(<Separator decorative />);
    expect(screen.queryByRole("separator")).toBeNull();
  });

  it("reads its label as text and hides its lines", () => {
    const { container } = render(<Separator label="or" />);
    expect(screen.queryByRole("separator")).toBeNull();
    expect(container.textContent).toBe("or");
    expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(2);
  });
});

describe("Image", () => {
  it("holds the picture hidden until it loads, then shows it by name", () => {
    const onStatusChange = vi.fn<(status: ImageStatus) => void>();
    const { container } = render(
      <Image
        src="/plot.jpg"
        alt="The north bed in June"
        aspectRatio="4 / 3"
        onStatusChange={onStatusChange}
      />,
    );
    const frame = container.firstElementChild as HTMLElement;
    const img = container.querySelector("img") as HTMLImageElement;
    expect(frame.dataset.status).toBe("loading");
    expect(img.getAttribute("aria-hidden")).toBe("true");
    expect(img.getAttribute("loading")).toBe("lazy");
    fireEvent.load(img);
    expect(frame.dataset.status).toBe("loaded");
    expect(screen.getByRole("img", { name: "The north bed in June" })).toBe(
      img,
    );
    expect(onStatusChange.mock.calls.map((c) => c[0])).toEqual([
      "loading",
      "loaded",
    ]);
  });

  it("keeps its name on the frame when the picture fails", () => {
    const { container } = render(<Image src="/gone.jpg" alt="Seed tray" />);
    fireEvent.error(container.querySelector("img") as HTMLImageElement);
    const named = screen.getByRole("img", { name: "Seed tray" });
    expect(named.tagName).toBe("SPAN");
    expect(named.querySelector("svg")).toBeTruthy();
  });

  it("shows the fallback at once without a picture, and says nothing when decorative", () => {
    const { container } = render(
      <Image src={null} alt="" fallback={<span>No photo</span>} />,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText("No photo")).toBeTruthy();
  });

  it("offers other formats first through a picture element", () => {
    const { container } = render(
      <Image
        src="/bed.jpg"
        alt="Bed"
        sources={[{ srcSet: "/bed.avif", type: "image/avif" }]}
      />,
    );
    const source = container.querySelector("picture > source");
    expect(source?.getAttribute("type")).toBe("image/avif");
    expect(container.querySelector("picture > img")).toBeTruthy();
  });

  it("hands the drawing to renderImage", () => {
    render(
      <Image
        src="/bed.jpg"
        alt="Bed"
        renderImage={(props) => (
          <img {...props} data-framework="" alt={props.alt} />
        )}
      />,
    );
    expect(document.querySelector("img[data-framework]")).toBeTruthy();
  });
});

describe("FileRow", () => {
  it("names its buttons for the file", () => {
    const onRemove = vi.fn();
    const onRetry = vi.fn();
    render(
      <FileList aria-label="Attachments">
        <FileRow
          name="soil-test.pdf"
          size={820_000}
          type="application/pdf"
          status="error"
          error="The server is busy"
          onRemove={onRemove}
          onRetry={onRetry}
          locale="en-US"
        />
      </FileList>,
    );
    expect(screen.getByRole("list", { name: "Attachments" })).toBeTruthy();
    expect(screen.getByText("820 kB")).toBeTruthy();
    expect(screen.getByText("The server is busy")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Retry soil-test.pdf" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Remove soil-test.pdf" }),
    );
    expect(onRetry).toHaveBeenCalled();
    expect(onRemove).toHaveBeenCalled();
  });

  it("says a failed upload could not upload, in a sentence, by default", () => {
    render(
      <FileList>
        <FileRow name="bed.png" status="error" locale="en-US" />
      </FileList>,
    );
    expect(screen.getByText("Could not upload.")).toBeTruthy();
  });

  it("shows an upload's progress and a way to stop it", () => {
    render(
      <FileList>
        <FileRow
          name="bed.png"
          status="uploading"
          progress={0.4}
          onCancel={() => {}}
          onRemove={() => {}}
          locale="en-US"
        />
      </FileList>,
    );
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(
      "40",
    );
    expect(screen.getByText("Uploading, 40%")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Cancel upload of bed.png" }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Remove bed.png" })).toBeNull();
  });
});

function Queue({ upload }: { upload: (file: File) => Promise<void> }) {
  const queue = useFileQueue({ upload, concurrency: 1 });
  return (
    <>
      <button
        type="button"
        onClick={() =>
          queue.add([
            new File(["a"], "a.png", { type: "image/png" }),
            new File(["b"], "b.png", { type: "image/png" }),
          ])
        }
      >
        Add
      </button>
      <FileList announcement={queue.announcement}>
        {queue.items.map((item) => (
          <FileRow
            key={item.id}
            file={item.file}
            status={item.status}
            progress={item.progress}
            error={item.error}
            preview={false}
            onRetry={() => queue.retry(item.id)}
            onRemove={() => queue.remove(item.id)}
          />
        ))}
      </FileList>
    </>
  );
}
describe("useFileQueue", () => {
  it("sends files one at a time and announces each result", async () => {
    const pending: Array<() => void> = [];
    const upload = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          pending.push(resolve);
        }),
    );
    const { container } = render(<Queue upload={upload} />);
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
    expect(screen.getByText("Waiting")).toBeTruthy();
    await act(async () => pending[0]?.());
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(2));
    expect(container.querySelector("[aria-live=polite]")?.textContent).toBe(
      "a.png uploaded.",
    );
  });

  it("announces a failure with a reason in a sentence", async () => {
    const upload = vi.fn(() => Promise.reject(new Error("")));
    const { container, unmount } = render(<Queue upload={upload} />);
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() =>
      expect(screen.getAllByText("Could not upload.")).toHaveLength(2),
    );
    expect(container.querySelector("[aria-live=polite]")?.textContent).toBe(
      "b.png failed to upload. Could not upload.",
    );
    unmount();

    const offline = vi.fn(() => Promise.reject(new Error("Offline")));
    const second = render(<Queue upload={offline} />);
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(screen.getAllByText("Offline")).toHaveLength(2));
    expect(
      second.container.querySelector("[aria-live=polite]")?.textContent,
    ).toBe("b.png failed to upload. Offline.");
  });

  it("marks a failed upload and sends it again on retry", async () => {
    let fail = true;
    const upload = vi.fn(() =>
      fail ? Promise.reject(new Error("Offline")) : Promise.resolve(),
    );
    render(<Queue upload={upload} />);
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(screen.getAllByText("Offline")).toHaveLength(2));
    fail = false;
    fireEvent.click(screen.getByRole("button", { name: "Retry a.png" }));
    await waitFor(() => expect(screen.getAllByText("Offline")).toHaveLength(1));
    expect(screen.getByText("Uploaded")).toBeTruthy();
  });
});

const stages = [
  { id: "placed", label: "Placed" },
  { id: "packed", label: "Packed" },
  { id: "shipped", label: "Shipped" },
  { id: "delivered", label: "Delivered" },
];

describe("StageStepper", () => {
  it("lists the stages in order and marks the current step", () => {
    render(<StageStepper stages={stages} current="shipped" />);
    expect(screen.getByRole("navigation", { name: "Progress" })).toBeTruthy();
    const items = screen.getAllByRole("listitem");
    expect(items.map((item) => item.textContent?.replace(/^\d/, ""))).toEqual([
      "Placed, completed",
      "Packed, completed",
      "Shipped, current",
      "Delivered, not started",
    ]);
    expect(items[2]?.getAttribute("aria-current")).toBe("step");
  });

  it("lets a person go back to stages already reached, but not ahead", () => {
    const onStageSelect = vi.fn();
    render(
      <StageStepper
        stages={stages}
        current="packed"
        collapse="never"
        onStageSelect={onStageSelect}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: /^Placed ?, completed$/ }),
    );
    expect(onStageSelect).toHaveBeenCalledWith("placed");
    expect(
      screen
        .getByRole("button", { name: /^Packed ?, current$/ })
        .getAttribute("aria-current"),
    ).toBe("step");
    expect(screen.queryByRole("button", { name: /Shipped/ })).toBeNull();
  });

  it("takes a status a stage sets for itself", () => {
    render(
      <StageStepper
        stages={[
          ...stages.slice(0, 2),
          { id: "shipped", label: "Shipped", status: "error" },
        ]}
        current="shipped"
      />,
    );
    expect(screen.getAllByText(", has an error").length).toBeGreaterThan(0);
  });

  it("says where it is in one line when collapsed", () => {
    render(
      <StageStepper stages={stages} current="shipped" collapse="always" />,
    );
    expect(screen.getByText("Stage 3 of 4")).toBeTruthy();
    expect(screen.getByText("2 of 4 done")).toBeTruthy();
  });

  const setup = [
    {
      id: "plan",
      label: "Choose a plan",
      description: "Pick the plan that fits",
      summary: "Team, 12 seats",
    },
    {
      id: "bank",
      label: "Connect a bank",
      description: "Read-only access",
      summary: "Checking ending 4242",
      content: <p>Bank form</p>,
    },
    { id: "launch", label: "Launch", summary: "Not shown yet" },
  ];

  it("shows a done stage's summary in place of its description", () => {
    render(
      <StageStepper orientation="vertical" stages={setup} current="bank" />,
    );
    expect(screen.getByText("Team, 12 seats")).toBeTruthy();
    expect(screen.queryByText("Pick the plan that fits")).toBeNull();
    expect(screen.getByText("Read-only access")).toBeTruthy();
    expect(screen.queryByText("Checking ending 4242")).toBeNull();
    expect(screen.queryByText("Not shown yet")).toBeNull();
  });

  it("puts an Edit button named for its stage on each done stage", () => {
    const onStageEdit = vi.fn();
    render(
      <StageStepper
        orientation="vertical"
        stages={[
          ...setup.slice(0, 2),
          { id: "tax", label: "Add tax details", disabled: true },
          { id: "launch", label: "Launch" },
        ]}
        current="launch"
        onStageSelect={() => {}}
        onStageEdit={onStageEdit}
      />,
    );
    const edits = screen.getAllByRole("button", { name: /^Edit/ });
    expect(edits.map((button) => button.textContent)).toEqual(["Edit", "Edit"]);
    fireEvent.click(
      screen.getByRole("button", { name: "Edit Connect a bank" }),
    );
    expect(onStageEdit).toHaveBeenCalledWith("bank");
    expect(
      screen.queryByRole("button", { name: "Edit Add tax details" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit Launch" })).toBeNull();
  });

  it("shows the current stage's content below a horizontal stepper", () => {
    const { container } = render(
      <StageStepper stages={setup} current="bank" collapse="never" />,
    );
    const form = screen.getByText("Bank form");
    expect(container.querySelector("ol")?.contains(form)).toBe(false);
    expect(
      screen.getByRole("navigation", { name: "Progress" }).contains(form),
    ).toBe(true);
  });

  it("takes its own Edit text, in a horizontal stepper too", () => {
    render(
      <StageStepper
        stages={setup}
        current="bank"
        collapse="never"
        editLabel="Change"
        onStageEdit={() => {}}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Change Choose a plan" }),
    ).toBeTruthy();
  });
});

describe("NextAction", () => {
  it("is a region named by its title, with its actions", () => {
    const onDismiss = vi.fn();
    render(
      <NextAction
        title="Confirm the delivery window"
        description="The courier needs it by Thursday."
        level={2}
        primaryAction={<Button>Confirm</Button>}
        secondaryAction={<Button variant="ghost">Later</Button>}
        onDismiss={onDismiss}
      />,
    );
    const region = screen.getByRole("region", {
      name: "Confirm the delivery window",
    });
    expect(region.querySelector("h2")?.textContent).toBe(
      "Confirm the delivery window",
    );
    expect(screen.getByRole("button", { name: "Confirm" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(onDismiss).toHaveBeenCalled();
  });
});

function MaskedTitle({ value }: { value: string }) {
  return <h2>{useMasked(value)}</h2>;
}

describe("Masked", () => {
  it("shows the value until values are hidden, then keeps it out of the page", () => {
    render(
      <PrivacyProvider>
        <PrivacyToggle />
        <p>
          Balance <Masked>$12,480.00</Masked>
        </p>
        <MaskedTitle value="$3,200" />
      </PrivacyProvider>,
    );
    expect(screen.getByText(/12,480\.00/)).toBeTruthy();
    const toggle = screen.getByRole("button", { name: "Hide values" });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(document.body.textContent).not.toContain("12,480");
    expect(document.body.textContent).not.toContain("3,200");
    expect(screen.getByRole("img", { name: "Hidden" }).textContent).toBe(
      maskText,
    );
    expect(screen.getByRole("heading").textContent).toBe(maskText);
  });

  it("hides every value behind the same mask, whatever its length or sign", () => {
    render(
      <PrivacyProvider defaultHidden>
        <Masked>-$4.00</Masked>
        <Masked>$1,250,000.00</Masked>
      </PrivacyProvider>,
    );
    const masks = screen.getAllByRole("img", { name: "Hidden" });
    expect(masks.map((m) => m.textContent)).toEqual([maskText, maskText]);
  });

  it("lets one value override the provider", () => {
    render(
      <PrivacyProvider defaultHidden>
        <Masked hidden={false}>Public total</Masked>
      </PrivacyProvider>,
    );
    expect(screen.getByText("Public total")).toBeTruthy();
  });

  it("remembers the choice when given a storage key", () => {
    window.localStorage.setItem("test-privacy", "hidden");
    render(
      <PrivacyProvider storageKey="test-privacy">
        <Masked>$90</Masked>
      </PrivacyProvider>,
    );
    expect(screen.queryByText("$90")).toBeNull();
    window.localStorage.removeItem("test-privacy");
  });

  // A page rendered on a server hydrates in a browser that may have stored
  // either choice. Both render the values hidden, then the browser shows
  // them if that was the choice, so a hidden value is never painted.
  it.each([
    ["shown", "$90"],
    ["hidden", maskText],
  ])(
    "hydrates hidden, then follows a stored choice of %s",
    async (choice, text) => {
      window.localStorage.setItem("test-privacy", choice);
      onTestFinished(() => window.localStorage.removeItem("test-privacy"));
      const node = (
        <PrivacyProvider storageKey="test-privacy">
          <Masked>$90</Masked>
        </PrivacyProvider>
      );
      const html = renderToString(node);
      expect(html).not.toContain("$90");
      const { errors, container } = await hydrate(node, html);
      expect(errors).toEqual([]);
      expect(container.textContent).toBe(text);
    },
  );

  it("shows values outside a provider", () => {
    render(<Masked>$5</Masked>);
    expect(screen.getByText("$5")).toBeTruthy();
  });
});

it("only announces a count when it crosses a threshold", () => {
  const show = (count: number) => (
    <CharacterCount count={count} limit={20} warningThreshold={5} />
  );
  const { rerender } = render(show(1));
  const live = screen.getByRole("status");
  expect(live.textContent).toBe("");
  rerender(show(15));
  expect(live.textContent).toBe("5 left");
  rerender(show(18));
  expect(live.textContent).toBe("5 left");
  rerender(show(23));
  expect(live.textContent).toBe("3 over");
  rerender(show(3));
  expect(live.textContent).toBe("17 left");
});

it("keeps the primary action and ordinary destinations in tab order", () => {
  render(
    <ActionGroup
      label="Reports"
      primary={<Button>Save</Button>}
      actions={[{ id: "help", href: "/help", label: "Help" }]}
    />,
  );
  expect(screen.getByRole("link", { name: "Help" }).getAttribute("href")).toBe(
    "/help",
  );
  expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
});

it("moves the actions that do not fit into a More menu, opening it on the first click", async () => {
  // 200px of room, every slot 80px wide: the primary and one action fit
  // beside the More button.
  const spies = [
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(200),
    vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue(new DOMRect(0, 0, 80, 32)),
  ];
  onTestFinished(() => {
    for (const spy of spies) {
      spy.mockRestore();
    }
  });
  const onArchive = vi.fn();
  render(
    <ActionGroup
      label="Invoice"
      primary={<Button>Send</Button>}
      actions={[
        { id: "copy", label: "Duplicate", onClick: () => {}, priority: 2 },
        { id: "archive", label: "Archive", onClick: onArchive },
      ]}
    />,
  );
  const more = await screen.findByRole("button", { name: "More" });
  expect(more.getAttribute("aria-haspopup")).toBe("menu");
  fireEvent.click(more);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Archive" }));
  expect(onArchive).toHaveBeenCalledOnce();
});

it("groups readings and gives a change meaning only when supplied", () => {
  render(
    <MetricGroup label="Traffic" period="Since Monday">
      <MetricCard
        label="Hits"
        value="20"
        change={{ label: "+5", direction: "up" }}
      />
      <MetricCard
        label="Errors"
        value="2"
        change={{ label: "−3", direction: "down", sentiment: "positive" }}
      />
    </MetricGroup>,
  );
  const group = screen.getByRole("group", { name: "Traffic" });
  expect(group.textContent).toContain("+5");
  expect(group.textContent).toContain("−3 improvement");
  expect(group.textContent).not.toContain("Down");
  render(<Delta label={null} />);
  expect(screen.getByText("No comparison")).toBeTruthy();
});

it("cancels waiting and active files while retrying only failures", async () => {
  const upload = vi
    .fn(() => new Promise<void>(() => {}))
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(new Error("Offline"));
  const { result } = renderHook(() =>
    useFileQueue({
      upload,
      concurrency: 1,
      initial: ["a", "b", "c", "d"].map((name) => new File(["file"], name)),
    }),
  );
  await waitFor(() => expect(upload).toHaveBeenCalledTimes(3));
  act(() => result.current.cancelPending());
  expect(result.current.items.map((item) => item.status)).toEqual([
    "done",
    "error",
    "canceled",
    "canceled",
  ]);
  expect(result.current.items[1]?.error).toBe("Offline");
  expect(result.current.announcement).toBe("2 uploads canceled.");
  act(() => result.current.retryFailed());
  expect(upload).toHaveBeenCalledTimes(4);
  expect(result.current.items.map((item) => item.status)).toEqual([
    "done",
    "uploading",
    "canceled",
    "canceled",
  ]);
});

it("keeps a reserved metric note mounted through inspection", () => {
  const card = (note?: string) => (
    <MetricCard label="Rain" value="8" reserveNote note={note} />
  );
  const { rerender } = render(card("Yesterday"));
  const slot = screen.getByText("Yesterday");
  rerender(card());
  expect(slot.isConnected).toBe(true);
  expect(slot.textContent).toBe("");
});
it("keeps a trailing visual separate from row actions", () => {
  render(
    <List>
      <ListRow
        title="Rain"
        visual={<span>Plot</span>}
        onPress={() => {}}
        actions={<button type="button">More</button>}
      />
    </List>,
  );
  expect(screen.getByText("Plot").closest('[aria-hidden="true"]')).toBeTruthy();
  expect(screen.getByRole("button", { name: "Rain" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "More" })).toBeTruthy();
});

/** Hydrates server HTML in a new container, collecting what React reports. */
async function hydrate(node: ReactElement, html: string) {
  const container = document.createElement("div");
  container.innerHTML = html;
  document.body.append(container);
  const errors: Array<unknown> = [];
  const consoleError = vi
    .spyOn(console, "error")
    .mockImplementation((...args: Array<unknown>) => {
      errors.push(args);
    });
  try {
    await act(async () => {
      const root = hydrateRoot(container, node, {
        onRecoverableError: (error) => errors.push(error),
      });
      onTestFinished(() => {
        act(() => root.unmount());
        container.remove();
      });
    });
  } finally {
    consoleError.mockRestore();
  }
  return { errors, container };
}
