import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Button, IconButton } from "./button.tsx";
import {
  iconBold,
  iconCheck,
  iconEllipsis,
  iconItalic,
  iconLink,
  iconPlay,
} from "./icon-set.ts";
import { Link, LinkProvider } from "./link.tsx";
import { Menu, MenuItem } from "./menu.tsx";
import { Popover } from "./popover.tsx";
import { Pressable } from "./pressable.tsx";
import { Toggle, ToggleGroup } from "./toggle-group.tsx";
import { Toolbar, ToolbarSeparator } from "./toolbar.tsx";
import { Tooltip } from "./tooltip.tsx";

afterEach(cleanup);

describe("Button", () => {
  it("is a button named by its children", () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
  });

  it("activates when enabled", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    fireEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("takes an icon that may be undefined, as a conditional icon is", () => {
    const followed = false as boolean;
    render(<Button icon={followed ? iconCheck : undefined}>Follow</Button>);
    const button = screen.getByRole("button", { name: "Follow" });
    expect(button.querySelector("svg")).toBeNull();
  });

  it("is disabled and skipped by focus when disabled", () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Save
      </Button>,
    );
    const button = screen.getByRole("button");
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(button.hasAttribute("disabled")).toBe(true);
  });

  it("stays focusable, busy and inert while loading", () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Save" });
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.hasAttribute("disabled")).toBe(false);
  });
});

describe("Button with hold", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const hints = () =>
    screen
      .queryAllByText("Hold to delete")
      .filter((node) => !node.hasAttribute("hidden"));

  it("runs onClick once it has been held for its duration", () => {
    vi.useFakeTimers();
    const onClick = vi.fn();
    render(
      <Button variant="danger" hold onClick={onClick}>
        Delete
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Delete" });
    fireEvent.pointerDown(button, {
      pointerType: "touch",
      button: 0,
      isPrimary: true,
    });
    act(() => {
      vi.advanceTimersByTime(1100);
    });
    expect(onClick).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(onClick).toHaveBeenCalledOnce();
    // The click its release leaves behind runs nothing more.
    fireEvent.pointerUp(button, {
      pointerType: "touch",
      button: 0,
      isPrimary: true,
    });
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
    expect(hints()).toHaveLength(0);
  });

  it("cancels when let go early, and a tap shows the hint", async () => {
    vi.useFakeTimers();
    const onClick = vi.fn();
    render(
      <Button hold={2000} onClick={onClick}>
        Delete
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Delete" });
    fireEvent.pointerDown(button, {
      pointerType: "mouse",
      button: 0,
      isPrimary: true,
    });
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    fireEvent.pointerUp(button, {
      pointerType: "mouse",
      button: 0,
      isPrimary: true,
    });
    fireEvent.click(button);
    // The press started loading the hint's module.
    await act(() => vi.dynamicImportSettled());
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(onClick).not.toHaveBeenCalled();
    expect(hints()).toHaveLength(1);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    // A click with no hold behind it, as a screen reader's, hints too.
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("holds with Space or Enter, and is described by its hint", () => {
    vi.useFakeTimers();
    const onClick = vi.fn();
    render(
      <IconButton label="Delete" icon={iconCheck} hold onClick={onClick} />,
    );
    const button = screen.getByRole("button", { name: "Delete" });
    const description = document.getElementById(
      button.getAttribute("aria-describedby") ?? "",
    );
    expect(description?.textContent).toBe("Hold to delete");
    fireEvent.keyDown(button, { key: "Enter" });
    // Enter's own click, and its repeats, wait for the hold.
    fireEvent.click(button);
    fireEvent.keyDown(button, { key: "Enter", repeat: true });
    act(() => {
      vi.advanceTimersByTime(1200);
    });
    expect(onClick).toHaveBeenCalledOnce();
    fireEvent.keyUp(button, { key: "Enter" });
    fireEvent.keyDown(button, { key: " " });
    fireEvent.keyUp(button, { key: " " });
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("does not hold while disabled or loading", () => {
    vi.useFakeTimers();
    const onClick = vi.fn();
    const { rerender } = render(
      <Button hold disabled onClick={onClick}>
        Delete
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Delete" });
    fireEvent.pointerDown(button, {
      pointerType: "touch",
      button: 0,
      isPrimary: true,
    });
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(onClick).not.toHaveBeenCalled();
    rerender(
      <Button hold loading onClick={onClick}>
        Delete
      </Button>,
    );
    fireEvent.pointerDown(button, {
      pointerType: "touch",
      button: 0,
      isPrimary: true,
    });
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(onClick).not.toHaveBeenCalled();
  });

  it("writes a hint for a label that is not text", () => {
    render(
      <Button hold>
        <span>Delete</span>
      </Button>,
    );
    const button = screen.getByRole("button");
    expect(
      document.getElementById(button.getAttribute("aria-describedby") ?? "")
        ?.textContent,
    ).toBe("Hold to confirm");
  });
});

describe("Button as a link", () => {
  it("is a link with its address and the button's look", () => {
    render(<Button href="/reports">Open reports</Button>);
    const link = screen.getByRole("link", { name: "Open reports" });
    expect(link.tagName).toBe("A");
    expect(link.getAttribute("href")).toBe("/reports");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("draws through renderLink, as a router's link would", () => {
    // A router's link takes the click instead of letting the browser navigate.
    const onClick = vi.fn((event: { preventDefault: () => void }) =>
      event.preventDefault(),
    );
    render(
      <Button
        href="/reports"
        target="_blank"
        onClick={onClick}
        renderLink={({ children, ...props }) => (
          <a data-router="" {...props}>
            {children}
          </a>
        )}
      >
        Open reports
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Open reports" });
    expect(link.hasAttribute("data-router")).toBe(true);
    expect(link.getAttribute("target")).toBe("_blank");
    fireEvent.click(link);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("drops its address and reports disabled when disabled", () => {
    const onClick = vi.fn();
    render(
      <Button href="/reports" disabled onClick={onClick}>
        Open reports
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Open reports" });
    expect(link.hasAttribute("href")).toBe(false);
    expect(link.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(link);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("keeps focus but ignores clicks while loading", () => {
    const onClick = vi.fn();
    render(
      <Button href="/reports" loading onClick={onClick}>
        Open reports
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Open reports" });
    expect(link.getAttribute("href")).toBe("/reports");
    expect(link.getAttribute("aria-busy")).toBe("true");
    expect(link.getAttribute("aria-disabled")).toBe("true");
    expect(fireEvent.click(link)).toBe(false);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("IconButton", () => {
  it("is a round, extra-large button named by its label", () => {
    render(<IconButton label="Play" icon={iconPlay} size="xl" round />);
    const button = screen.getByRole("button", { name: "Play" });
    expect(button.tagName).toBe("BUTTON");
  });

  it("is a link named by its label with href", () => {
    render(<IconButton label="Play" icon={iconPlay} href="/media/1" />);
    expect(
      screen.getByRole("link", { name: "Play" }).getAttribute("href"),
    ).toBe("/media/1");
  });
});

describe("Pressable", () => {
  it("is a button named by what it holds, and activates", () => {
    const onClick = vi.fn();
    render(
      <Pressable onClick={onClick}>
        <span>Planting plan</span>
        <span>Beds and dates</span>
      </Pressable>,
    );
    const button = screen.getByRole("button", {
      name: "Planting plan Beds and dates",
    });
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("does not activate while disabled", () => {
    const onClick = vi.fn();
    render(
      <Pressable disabled onClick={onClick}>
        Calendar
      </Pressable>,
    );
    const button = screen.getByRole("button", { name: "Calendar" });
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(button.hasAttribute("disabled")).toBe(true);
  });
});

describe("Link", () => {
  it("is a link named by its text", () => {
    render(<Link href="/guides">Watering guide</Link>);
    const link = screen.getByRole("link", { name: "Watering guide" });
    expect(link.getAttribute("href")).toBe("/guides");
  });

  it("says it opens a new tab and keeps the opener out of reach", () => {
    render(
      <Link href="https://example.org" target="_blank" rel="external">
        Almanac
      </Link>,
    );
    const link = screen.getByRole("link", {
      name: "Almanac (opens in new tab)",
    });
    expect(link.getAttribute("rel")).toBe("external noopener noreferrer");
    expect(link.querySelector('[aria-hidden="true"] svg')).not.toBeNull();
  });

  it("leaves out the new-tab icon on request but still says so", () => {
    render(
      <Link href="https://example.org" target="_blank" externalIcon={false}>
        Almanac
      </Link>,
    );
    const link = screen.getByRole("link", {
      name: "Almanac (opens in new tab)",
    });
    expect(link.querySelector("svg")).toBeNull();
  });

  it("drops its address and leaves the tab order when disabled", () => {
    render(
      <Link href="/archive" disabled>
        Archive
      </Link>,
    );
    const link = screen.getByRole("link", { name: "Archive" });
    expect(link.hasAttribute("href")).toBe(false);
    expect(link.getAttribute("aria-disabled")).toBe("true");
  });

  it("marks the current page", () => {
    render(
      <Link href="/beds" current>
        Beds
      </Link>,
    );
    expect(screen.getByRole("link").getAttribute("aria-current")).toBe("page");
  });
});

describe("LinkProvider", () => {
  it("draws every link below it with the router's link", () => {
    const routerLink = vi.fn(({ children, ...props }: ComponentProps<"a">) => (
      <a data-router="" {...props}>
        {children}
      </a>
    ));
    render(
      <LinkProvider renderLink={routerLink}>
        <Link href="/a">A</Link>
        <Button href="/b">B</Button>
      </LinkProvider>,
    );
    expect(routerLink).toHaveBeenCalledTimes(2);
    for (const name of ["A", "B"]) {
      expect(
        screen.getByRole("link", { name }).hasAttribute("data-router"),
      ).toBe(true);
    }
  });

  it("lets a component's own renderLink win", () => {
    render(
      <LinkProvider
        renderLink={({ children, ...props }) => (
          <a data-router="" {...props}>
            {children}
          </a>
        )}
      >
        <Link
          href="/a"
          renderLink={({ children, ...props }) => (
            <a data-own="" {...props}>
              {children}
            </a>
          )}
        >
          A
        </Link>
      </LinkProvider>,
    );
    const link = screen.getByRole("link", { name: "A" });
    expect(link.hasAttribute("data-own")).toBe(true);
    expect(link.hasAttribute("data-router")).toBe(false);
  });

  it("hands a plain click to navigate and leaves modified clicks alone", () => {
    const navigate = vi.fn();
    render(
      <LinkProvider navigate={navigate}>
        <Link href="/beds/north">North bed</Link>
        <Link href="/beds/south" target="_blank">
          South bed
        </Link>
        <Link href="#notes">Notes</Link>
      </LinkProvider>,
    );
    const north = screen.getByRole("link", { name: "North bed" });
    expect(fireEvent.click(north)).toBe(false);
    expect(navigate).toHaveBeenCalledWith("/beds/north", expect.anything());

    navigate.mockClear();
    expect(fireEvent.click(north, { metaKey: true })).toBe(true);
    expect(fireEvent.click(north, { button: 1 })).toBe(true);
    fireEvent.click(screen.getByRole("link", { name: /South bed/ }));
    fireEvent.click(screen.getByRole("link", { name: "Notes" }));
    expect(navigate).not.toHaveBeenCalled();
  });

  it("does not hand over a link to another origin", () => {
    const navigate = vi.fn();
    render(
      <LinkProvider navigate={navigate}>
        <Link href="https://example.org/elsewhere">Elsewhere</Link>
      </LinkProvider>,
    );
    fireEvent.click(screen.getByRole("link", { name: "Elsewhere" }));
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe("Toolbar", () => {
  const tabStops = () =>
    screen
      .getAllByRole("button")
      .filter((button) => button.getAttribute("tabindex") === "0");

  function Formatting({ linkDisabled = false }: { linkDisabled?: boolean }) {
    return (
      <Toolbar label="Formatting">
        <ToggleGroup label="Text style" multiple defaultValue={["bold"]}>
          <Toggle value="bold" icon={iconBold} label="Bold" />
          <Toggle value="italic" icon={iconItalic} label="Italic" />
        </ToggleGroup>
        <ToolbarSeparator />
        <Tooltip content="Add link">
          <IconButton
            label="Add link"
            icon={iconLink}
            disabled={linkDisabled}
          />
        </Tooltip>
        <Button>Clear</Button>
        <Menu trigger={<IconButton label="More" icon={iconEllipsis} />}>
          <MenuItem>Duplicate</MenuItem>
        </Menu>
      </Toolbar>
    );
  }

  it("is a named toolbar that is one tab stop", () => {
    render(<Formatting />);
    expect(screen.getByRole("toolbar", { name: "Formatting" })).toBeTruthy();
    expect(screen.getByRole("separator")).toBeTruthy();
    expect(tabStops()).toEqual([screen.getByRole("button", { name: "Bold" })]);
    for (const name of ["Italic", "Add link", "Clear", "More"]) {
      expect(
        screen.getByRole("button", { name }).getAttribute("tabindex"),
      ).toBe("-1");
    }
  });

  it("moves through toggles, buttons and a menu trigger with the arrow keys", async () => {
    render(<Formatting />);
    const order = ["Bold", "Italic", "Add link", "Clear", "More"];
    const first = screen.getByRole("button", { name: "Bold" });
    act(() => first.focus());
    for (const name of order.slice(1)) {
      fireEvent.keyDown(document.activeElement ?? first, { key: "ArrowRight" });
      await waitFor(() =>
        expect(document.activeElement).toBe(
          screen.getByRole("button", { name }),
        ),
      );
    }
    expect(tabStops()).toEqual([screen.getByRole("button", { name: "More" })]);
  });

  it("passes over a disabled button", async () => {
    render(<Formatting linkDisabled />);
    const italic = screen.getByRole("button", { name: "Italic" });
    act(() => italic.focus());
    fireEvent.keyDown(italic, { key: "ArrowRight" });
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Clear" }),
      ),
    );
  });

  it("opens a menu from a trigger among its items", async () => {
    render(<Formatting />);
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    expect(
      await screen.findByRole("menuitem", { name: "Duplicate" }),
    ).toBeTruthy();
  });

  it("presses toggles in its groups", () => {
    render(<Formatting />);
    const italic = screen.getByRole("button", { name: "Italic" });
    fireEvent.click(italic);
    expect(italic.getAttribute("aria-pressed")).toBe("true");
    expect(
      screen.getByRole("button", { name: "Bold" }).getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("makes a toggle on its own one of its items", () => {
    render(
      <Toolbar label="View">
        <Button>Refresh</Button>
        <Toggle icon={iconCheck} label="Show done" />
      </Toolbar>,
    );
    const toggle = screen.getByRole("button", { name: "Show done" });
    expect(toggle.getAttribute("tabindex")).toBe("-1");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
  });

  it("makes a link drawn as a button one of its items", () => {
    render(
      <Toolbar label="Document">
        <Button>Save</Button>
        <Button href="/help">Help</Button>
      </Toolbar>,
    );
    const link = screen.getByRole("link", { name: "Help" });
    expect(link.getAttribute("href")).toBe("/help");
    expect(link.getAttribute("tabindex")).toBe("-1");
  });

  it("leaves buttons in a popover it opens in their own tab order", async () => {
    render(
      <Toolbar label="Formatting">
        <Button>Clear</Button>
        <Popover
          title="Link"
          trigger={<IconButton label="Add link" icon={iconLink} />}
        >
          <Button>Save link</Button>
        </Popover>
      </Toolbar>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Add link" }));
    const save = await screen.findByRole("button", { name: "Save link" });
    expect(save.getAttribute("tabindex")).not.toBe("-1");
  });
});
