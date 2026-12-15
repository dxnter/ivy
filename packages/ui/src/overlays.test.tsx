import * as stylex from "@stylexjs/stylex";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AlertDialog } from "./alert-dialog.tsx";
import { Button, IconButton } from "./button.tsx";
import { clearance } from "./clearance.ts";
import type { Box } from "./clearance.ts";
import {
  CommandPalette,
  CommandProvider,
  matchText,
  useCommandPalette,
  useRegisterCommands,
} from "./command-palette.tsx";
import type { Command } from "./command-palette.tsx";
import { useConfirm } from "./confirm.tsx";
import { CopyField } from "./copy-field.tsx";
import { Dialog, DialogClose } from "./dialog.tsx";
import { focus } from "./focus.ts";
import { iconSearch } from "./icon-set.ts";
import { LinkProvider } from "./link.tsx";
import {
  Menu,
  MenuCheckboxItem,
  MenuItem,
  MenuLinkItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
} from "./menu.tsx";
import { Popover } from "./popover.tsx";
import { PrivacyProvider } from "./privacy.tsx";
import { Select } from "./select.tsx";
import { Sheet, sheetDim } from "./sheet.tsx";
import {
  ariaShortcut,
  formatShortcut,
  isApplePlatform,
  matchShortcut,
  useShortcut,
} from "./shortcut.ts";
import { TabBar as PhoneTabBar } from "./tab-bar.tsx";
import { ToastProvider, useToast } from "./toast.tsx";
import type { ToastOptions } from "./toast.tsx";
import { Tooltip } from "./tooltip.tsx";

afterEach(cleanup);

describe("IconButton", () => {
  it("is named by its label", () => {
    render(<IconButton label="Close" icon={iconSearch} />);
    expect(screen.getByRole("button", { name: "Close" })).toBeTruthy();
  });
});

describe("Dialog", () => {
  it("opens from its trigger, named and described", async () => {
    render(
      <Dialog
        trigger={<Button>Rename</Button>}
        title="Rename project"
        description="The name shows in every report."
      >
        <input aria-label="Name" />
      </Dialog>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Rename" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Rename project",
    });
    expect(dialog.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByText("The name shows in every report.")).toBeTruthy();
  });

  it("closes from the corner button and from DialogClose", async () => {
    const onOpenChange = vi.fn();
    render(
      <Dialog
        defaultOpen
        onOpenChange={onOpenChange}
        title="Rename project"
        footer={
          <DialogClose>
            <Button>Cancel</Button>
          </DialogClose>
        }
      />,
    );
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.anything());
  });

  it("can hide the close button", async () => {
    render(<Dialog defaultOpen closeButton={false} title="Done" />);
    await screen.findByRole("dialog");
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
  });

  it("comes up from the bottom as a sheet on a phone", async () => {
    const spy = screenWidth(true);
    const onOpenChange = vi.fn();
    render(
      <Dialog
        defaultOpen
        title="Harbor at dusk"
        onOpenChange={onOpenChange}
        footer={
          <DialogClose>
            <Button>Done</Button>
          </DialogClose>
        }
      />,
    );
    const sheet = await screen.findByRole("dialog", { name: "Harbor at dusk" });
    expect(sheet.getAttribute("data-swipe-direction")).toBe("down");
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
    spy.mockRestore();
  });

  it("stays a centered dialog on a wider screen", async () => {
    const spy = screenWidth(false);
    render(<Dialog defaultOpen title="Harbor at dusk" />);
    const dialog = await screen.findByRole("dialog", {
      name: "Harbor at dusk",
    });
    expect(dialog.hasAttribute("data-swipe-direction")).toBe(false);
    spy.mockRestore();
  });
});

describe("Dialog and Sheet media", () => {
  const backdrop = <img src="/fixtures/harbor.jpg" alt="" className="own" />;

  it("draws media above the title, cropped to fill, with the close button over it", async () => {
    render(
      <Dialog
        defaultOpen
        media={backdrop}
        title="Harbor at dusk"
        footer={<Button>Open</Button>}
      />,
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Harbor at dusk",
    });
    const image = dialog.querySelector("img") as HTMLImageElement;
    const title = screen.getByText("Harbor at dusk");
    expect(
      image.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    // Keeps its own class and gains the fill.
    expect(image.classList).toContain("own");
    expect(image.classList.length).toBeGreaterThan(1);
    // The close button reads over any picture: it is drawn dark, and stays
    // last in the tab order.
    const close = screen.getByRole("button", { name: "Close" });
    expect(close.closest('[data-theme="dark"]')).not.toBeNull();
    const buttons = within(dialog).getAllByRole("button");
    expect(buttons.at(-1)).toBe(close);
  });

  it("draws any other element as it is", async () => {
    render(
      <Sheet
        defaultOpen
        media={<div data-testid="clip" />}
        mediaRatio={2}
        title="Clip"
      />,
    );
    await screen.findByRole("dialog", { name: "Clip" });
    expect(screen.getByTestId("clip").className).toBe("");
    expect(
      screen.getByRole("button", { name: "Close" }).closest("[data-theme]"),
    ).not.toBeNull();
  });
});

describe("AlertDialog", () => {
  it("stays centered on a phone, where a confirmation belongs", async () => {
    const spy = screenWidth(true);
    render(
      <AlertDialog
        defaultOpen
        title="Delete?"
        description="Gone for good."
        confirmLabel="Delete"
        onConfirm={() => {}}
      />,
    );
    const alert = await screen.findByRole("alertdialog", { name: "Delete?" });
    expect(alert.hasAttribute("data-swipe-direction")).toBe(false);
    spy.mockRestore();
  });

  it("is an alert dialog that confirms and closes", async () => {
    const onConfirm = vi.fn();
    render(
      <AlertDialog
        defaultOpen
        title="Delete Atlas migration?"
        description="Its history goes too. This cannot be undone."
        confirmLabel="Delete"
        tone="danger"
        onConfirm={onConfirm}
      />,
    );
    await screen.findByRole("alertdialog", { name: "Delete Atlas migration?" });
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("stays open and busy while the action runs, and open if it fails", async () => {
    let fail: (reason: unknown) => void = () => {};
    const onOpenChange = vi.fn();
    render(
      <AlertDialog
        defaultOpen
        title="Delete?"
        description="Gone for good."
        confirmLabel="Delete"
        onOpenChange={onOpenChange}
        onConfirm={() =>
          new Promise((_, reject) => {
            fail = reject;
          })
        }
      />,
    );
    await screen.findByRole("alertdialog");
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() =>
      expect(
        screen
          .getByRole("button", { name: "Delete" })
          .getAttribute("aria-busy"),
      ).toBe("true"),
    );
    await act(async () => fail(new Error("refused")));
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(screen.getByRole("alertdialog")).toBeTruthy();
  });
});

describe("Popover", () => {
  it("opens from its trigger with a title", async () => {
    render(
      <Popover trigger={<Button>Details</Button>} title="Atlas migration">
        Runs every hour.
      </Popover>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(
      await screen.findByRole("dialog", { name: "Atlas migration" }),
    ).toBeTruthy();
    expect(screen.getByText("Runs every hour.")).toBeTruthy();
  });
});

describe("Tooltip", () => {
  it("shows its hint and shortcut while open", async () => {
    render(
      <Tooltip content="Search" shortcut={["⌘", "K"]} defaultOpen>
        <IconButton label="Search" icon={iconSearch} />
      </Tooltip>,
    );
    expect(await screen.findByText("Search")).toBeTruthy();
    expect(screen.getByText("⌘").tagName).toBe("KBD");
  });
});

function MenuExample({ onDelete }: { onDelete: () => void }) {
  return (
    <Menu trigger={<Button>Actions</Button>}>
      <MenuItem shortcut="⌘D">Duplicate</MenuItem>
      <MenuCheckboxItem defaultChecked>Show archived</MenuCheckboxItem>
      <MenuRadioGroup label="Sort by" defaultValue="name">
        <MenuRadioItem value="name">Name</MenuRadioItem>
        <MenuRadioItem value="runs">Runs</MenuRadioItem>
      </MenuRadioGroup>
      <MenuSeparator />
      <MenuItem tone="danger" onClick={onDelete}>
        Delete
      </MenuItem>
    </Menu>
  );
}

/** A row whose menu can delete it, sending focus to the heading. */
function RemovableRow() {
  const [shown, setShown] = useState(true);
  const [heading, setHeading] = useState<HTMLElement | null>(null);
  return (
    <>
      <h2 ref={setHeading} tabIndex={-1}>
        Jobs
      </h2>
      {shown && (
        <Menu trigger={<Button>Actions</Button>} finalFocus={() => heading}>
          <MenuItem onClick={() => setShown(false)}>Delete</MenuItem>
        </Menu>
      )}
    </>
  );
}

describe("Menu", () => {
  it("opens a menu of items, options and choices", async () => {
    render(<MenuExample onDelete={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    await screen.findByRole("menu");
    expect(screen.getByRole("menuitem", { name: /Duplicate/ })).toBeTruthy();
    expect(
      screen
        .getByRole("menuitemcheckbox", { name: "Show archived" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    expect(
      screen
        .getByRole("menuitemradio", { name: "Name" })
        .getAttribute("aria-checked"),
    ).toBe("true");
  });

  it("runs an item's action", async () => {
    const onDelete = vi.fn();
    render(<MenuExample onDelete={onDelete} />);
    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it("sends focus where it is told on close", async () => {
    render(<RemovableRow />);
    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    const heading = screen.getByRole("heading", { name: "Jobs" });
    await waitFor(() => expect(document.activeElement).toBe(heading));
  });

  it("draws a link item with the router's link, and closes on navigating", async () => {
    const visited: Array<string> = [];
    render(
      <LinkProvider
        renderLink={({ children, href, onClick, ...props }) => (
          <a
            data-router=""
            {...props}
            href={href}
            onClick={(event) => {
              onClick?.(event);
              event.preventDefault();
              visited.push(href ?? "");
            }}
          >
            {children}
          </a>
        )}
      >
        <Menu trigger={<Button>Reports</Button>}>
          <MenuLinkItem href="/reports/activity">Activity</MenuLinkItem>
        </Menu>
      </LinkProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Reports" }));
    const item = await screen.findByRole("menuitem", { name: "Activity" });
    expect(item.tagName).toBe("A");
    expect(item.hasAttribute("data-router")).toBe(true);
    expect(item.getAttribute("href")).toBe("/reports/activity");
    fireEvent.click(item);
    expect(visited).toEqual(["/reports/activity"]);
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });

  it("draws an element in an item's icon place at its own size", async () => {
    render(
      <Menu trigger={<Button>Apps</Button>}>
        <MenuItem icon={iconSearch}>Search</MenuItem>
        <MenuItem icon={<span data-testid="tile" />}>Recipes</MenuItem>
      </Menu>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Apps" }));
    const search = await screen.findByRole("menuitem", { name: "Search" });
    const recipes = screen.getByRole("menuitem", { name: "Recipes" });
    const iconSlot = search.firstElementChild;
    const artSlot = screen.getByTestId("tile").parentElement;
    expect(artSlot?.parentElement).toBe(recipes);
    // A set icon's slot is fixed at 16px; an element's is sized by it.
    expect(artSlot?.className).not.toBe(iconSlot?.className);
  });

  it("leads a checkbox item with its icon and moves the check to the end", async () => {
    render(
      <Menu trigger={<Button>View</Button>}>
        <MenuCheckboxItem checked icon={<span data-testid="icon" />}>
          Compact rows
        </MenuCheckboxItem>
        <MenuCheckboxItem checked>Show archived</MenuCheckboxItem>
      </Menu>,
    );
    fireEvent.click(screen.getByRole("button", { name: "View" }));
    const withIcon = await screen.findByRole("menuitemcheckbox", {
      name: "Compact rows",
    });
    expect(withIcon.getAttribute("aria-checked")).toBe("true");
    expect(
      withIcon.firstElementChild?.contains(screen.getByTestId("icon")),
    ).toBe(true);
    expect(withIcon.lastElementChild?.querySelector("svg")).not.toBeNull();
    const plain = screen.getByRole("menuitemcheckbox", {
      name: "Show archived",
    });
    expect(plain.firstElementChild?.querySelector("svg")).not.toBeNull();
  });
});

/** Makes the screen match `narrow` (under 640px wide) until restored. */
function screenWidth(narrow: boolean) {
  const matchMedia = window.matchMedia.bind(window);
  return vi.spyOn(window, "matchMedia").mockImplementation((query) => {
    const list = matchMedia(query);
    Object.defineProperty(list, "matches", {
      value: narrow && query.includes("max-width: 639px"),
    });
    return list;
  });
}

/**
 * Lays out the toast region as a browser would: its computed style reports
 * `place` (such as its left, width and bottom) until restored.
 */
function placeRegion(place: ReadonlyMap<string, string>) {
  const computed = window.getComputedStyle.bind(window);
  return vi.spyOn(window, "getComputedStyle").mockImplementation((element) => {
    const style = computed(element);
    if (element.getAttribute("role") !== "region") {
      return style;
    }
    return new Proxy(style, {
      get: (target, key) =>
        (typeof key === "string" ? place.get(key) : undefined) ??
        // oxlint-disable-next-line quality/no-reflect-get -- a Proxy trap forwards every other read to the real declaration.
        (Reflect.get(target, key, target) as unknown),
    });
  });
}

describe("Sheet", () => {
  it("comes up from the bottom on a phone when it would sit at the right", async () => {
    const spy = screenWidth(true);
    render(<Sheet defaultOpen title="Filters" />);
    const filters = await screen.findByRole("dialog", { name: "Filters" });
    expect(filters.getAttribute("data-swipe-direction")).toBe("down");
    cleanup();
    render(<Sheet defaultOpen side="left" title="Navigation" />);
    const navigation = await screen.findByRole("dialog", {
      name: "Navigation",
    });
    expect(navigation.getAttribute("data-swipe-direction")).toBe("left");
    spy.mockRestore();
  });

  it("keeps its scrim on a curve that follows the drag", async () => {
    const spy = screenWidth(true);
    render(<Sheet defaultOpen title="Details" />);
    await screen.findByRole("dialog", { name: "Details" });
    const scrim = [
      ...document.querySelectorAll<HTMLElement>('[role="presentation"]'),
    ].find((element) =>
      element.style.getPropertyValue("--drawer-swipe-progress"),
    );
    for (const name of stylex.props(sheetDim.follows).className?.split(" ") ??
      []) {
      expect(scrim?.classList.contains(name)).toBe(true);
    }
    spy.mockRestore();
  });

  it("stays at the right on a wider screen", async () => {
    const spy = screenWidth(false);
    render(<Sheet defaultOpen title="Filters" />);
    const filters = await screen.findByRole("dialog", { name: "Filters" });
    expect(filters.getAttribute("data-swipe-direction")).toBe("right");
    spy.mockRestore();
  });

  it("opens from its trigger as a named dialog", async () => {
    render(
      <Sheet trigger={<Button>Filters</Button>} title="Filters">
        Body
      </Sheet>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    expect(await screen.findByRole("dialog", { name: "Filters" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Close" })).toBeTruthy();
  });
});

/** A positioned box, like a video player, holding a sheet of settings. */
function Player({ open = false }: { open?: boolean }) {
  const [player, setPlayer] = useState<HTMLDivElement | null>(null);
  return (
    <div ref={setPlayer} data-testid="player" style={{ position: "relative" }}>
      <Sheet
        container={player}
        defaultOpen={open}
        trigger={<Button>Settings</Button>}
        title="Settings"
      >
        <Menu trigger={<Button>Quality</Button>}>
          <MenuItem>High</MenuItem>
        </Menu>
        <Popover trigger={<Button>About</Button>} title="About">
          Notes
        </Popover>
        <Select
          aria-label="Speed"
          items={[
            { value: "1", label: "Normal" },
            { value: "2", label: "Double" },
          ]}
        />
      </Sheet>
    </div>
  );
}

describe("Container", () => {
  it("opens a sheet inside its container and holds focus there", async () => {
    render(<Player />);
    const trigger = screen.getByRole("button", { name: "Settings" });
    trigger.focus();
    fireEvent.click(trigger);
    const sheet = await screen.findByRole("dialog", { name: "Settings" });
    expect(screen.getByTestId("player").contains(sheet)).toBe(true);
    // Contained, the sheet traps focus but leaves the page scrolling.
    expect(document.body.style.overflowY).toBe("");
    fireEvent.click(within(sheet).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it("renders the menu, popover and select opened inside it there too", async () => {
    render(<Player open />);
    const player = screen.getByTestId("player");
    await screen.findByRole("dialog", { name: "Settings" });
    fireEvent.click(screen.getByRole("button", { name: "Quality" }));
    expect(player.contains(await screen.findByRole("menu"))).toBe(true);
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "About" }));
    expect(player.contains(await screen.findByText("Notes"))).toBe(true);
    fireEvent.keyDown(screen.getByText("Notes"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByText("Notes")).toBeNull());
    fireEvent.click(screen.getByRole("combobox", { name: "Speed" }));
    expect(player.contains(await screen.findByRole("listbox"))).toBe(true);
  });

  it("opens a dialog inside its container, and waits while it is null", async () => {
    const { rerender } = render(
      <Dialog defaultOpen container={null} title="Chapters" />,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    const host = document.createElement("div");
    document.body.append(host);
    rerender(<Dialog defaultOpen container={host} title="Chapters" />);
    expect(
      host.contains(await screen.findByRole("dialog", { name: "Chapters" })),
    ).toBe(true);
    cleanup();
    host.remove();
  });

  it("keeps a sheet modal when asked, even inside a container", async () => {
    render(<Sheet defaultOpen modal container={document.body} title="Sort" />);
    await screen.findByRole("dialog", { name: "Sort" });
    expect(document.body.style.overflowY).toBe("hidden");
  });
});

describe("Toast in fullscreen", () => {
  it("moves the stack into the element in fullscreen", async () => {
    const player = document.createElement("div");
    document.body.append(player);
    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      get: () => player,
    });
    render(
      <ToastProvider>
        <ToastTrigger title="Saved" />
      </ToastProvider>,
    );
    act(() => {
      document.dispatchEvent(new Event("fullscreenchange"));
    });
    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    expect(player.contains(await screen.findByText("Saved"))).toBe(true);
    Reflect.deleteProperty(document, "fullscreenElement");
    cleanup();
    player.remove();
  });
});

const undo = { label: "Undo", onClick: () => {} };

function ToastTrigger(options: Partial<ToastOptions>) {
  const toast = useToast();
  return (
    <Button
      onClick={() =>
        toast.add({
          title: "Project archived",
          description: "It keeps its history.",
          tone: "success",
          ...options,
        })
      }
    >
      Archive
    </Button>
  );
}

function showToast(options: Partial<ToastOptions> = { action: undo }) {
  render(
    <ToastProvider>
      <ToastTrigger {...options} />
    </ToastProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Archive" }));
}

/** Runs the fake clock forward, a frame at a time. */
async function wait(ms: number) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
}

/** Whether the toast is up, after giving a leaving toast time to go. */
async function shown() {
  await wait(50);
  return screen.queryByText("Project archived") !== null;
}

describe("Toast", () => {
  it("shows a toast with its text, action and a dismiss button", async () => {
    showToast();
    expect(await screen.findByText("Project archived")).toBeTruthy();
    expect(screen.getByText("It keeps its history.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy();
    // Base UI hides the close button from assistive tech: Escape and the
    // swipe dismiss the toast for them.
    expect(
      document.querySelector('button[aria-label="Dismiss"]'),
    ).not.toBeNull();
  });

  it("draws Ivy's focus ring when F6 and Tab reach it", async () => {
    showToast();
    const toast = (await screen.findByText("Project archived")).closest(
      '[role="dialog"]',
    ) as HTMLElement;
    for (const name of stylex.props(focus.ring).className?.split(" ") ?? []) {
      expect(toast.classList).toContain(name);
    }
  });

  it("takes Escape for itself, leaving the sheet behind it open", async () => {
    const onOpenChange = vi.fn();
    render(
      <ToastProvider>
        <ToastTrigger action={undo} timeout={0} />
        <Sheet
          defaultOpen
          onOpenChange={onOpenChange}
          title="Filters"
          footer={<ToastTrigger action={undo} timeout={0} />}
        />
      </ToastProvider>,
    );
    const sheet = await screen.findByRole("dialog", { name: "Filters" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Archive" }));
    const toast = (await screen.findByText("Project archived")).closest(
      '[role="dialog"]',
    ) as HTMLElement;
    act(() => toast.focus());
    fireEvent.keyDown(toast, { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByText("Project archived")).toBeNull(),
    );
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Filters" })).toBeTruthy();
  });

  describe("timeouts", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("leaves after five seconds", async () => {
      showToast({});
      await wait(4900);
      expect(await shown()).toBe(true);
      await wait(100);
      expect(await shown()).toBe(false);
    });

    it("stays ten seconds when it holds an action", async () => {
      showToast();
      await wait(9900);
      expect(await shown()).toBe(true);
      await wait(100);
      expect(await shown()).toBe(false);
    });

    it("takes a timeout of its own, and 0 keeps it until dismissed", async () => {
      showToast({ action: undo, timeout: 2000 });
      await wait(2000);
      expect(await shown()).toBe(false);
      cleanup();
      showToast({ action: undo, timeout: 0 });
      await wait(60_000);
      expect(await shown()).toBe(true);
    });

    it("waits while the stack is hovered or focused", async () => {
      showToast();
      await wait(4000);
      const region = screen.getByRole("region", { name: "Notifications" });
      fireEvent.mouseOver(region);
      await wait(20_000);
      expect(await shown()).toBe(true);
      fireEvent.mouseOut(region);
      await wait(5800);
      expect(await shown()).toBe(true);
      // F6 moves focus into the stack, which holds it again.
      fireEvent.keyDown(window, { key: "F6" });
      await wait(20_000);
      expect(await shown()).toBe(true);
    });
  });
});

describe("Toast placement", () => {
  // A 1280 by 800 window with the stack 24px from its bottom-right corner,
  // and a 390 by 844 phone with it 16px from the edges.
  const desktop = { left: 896, right: 1256, top: 712, bottom: 776 };
  const phone = { left: 16, right: 374, top: 764, bottom: 828 };
  const sheet = (
    left: number,
    right: number,
    footerTop: number,
    bottom: number,
  ) => ({
    popup: { left, right, top: 0, bottom },
    footer: { left, right, top: footerTop, bottom },
  });

  it("moves beside a sheet whose footer it would cover, keeping its margin", () => {
    expect(clearance(desktop, sheet(880, 1280, 740, 800), 1280)).toEqual({
      x: -400,
      y: 0,
    });
  });

  it("rises above the footer when there is no room beside the sheet", () => {
    expect(clearance(phone, sheet(48, 390, 784, 844), 390)).toEqual({
      x: 0,
      y: -60,
    });
    // A bottom sheet centered on a wide screen leaves no room either side.
    expect(clearance(desktop, sheet(320, 960, 720, 800), 1280)).toEqual({
      x: 0,
      y: -80,
    });
  });

  it("rises above a phone's bottom sheet, or docks at the top when it is tall", () => {
    // A 47px inset under the status bar; the stack is 64px tall with a 16px
    // margin, so it needs 80px above the sheet and 16px below the inset.
    const bottomSheet = (top: number) => ({
      popup: { left: 0, right: 390, top, bottom: 844 },
      footer: { left: 0, right: 390, top: 784, bottom: 844 },
      whole: true,
    });
    // A short sheet: the stack's bottom moves to 16px above its top edge,
    // off its body and not only its footer.
    expect(clearance(phone, bottomSheet(500), 390, 47)).toEqual({
      x: 0,
      y: 420 - 764,
    });
    // Just enough room: the stack's top meets the margin under the inset.
    expect(clearance(phone, bottomSheet(143), 390, 47)).toEqual({
      x: 0,
      y: 63 - 764,
    });
    // A sheet nearly the screen's height: the stack docks at the top.
    expect(clearance(phone, bottomSheet(90), 390, 47)).toEqual({
      x: 0,
      y: 63 - 764,
    });
    expect(clearance(phone, bottomSheet(90), 390, 0)).toEqual({
      x: 0,
      y: 16 - 764,
    });
  });

  it("stays put when the footer is elsewhere", () => {
    // A sheet from the left.
    expect(clearance(desktop, sheet(0, 400, 740, 800), 1280)).toEqual({
      x: 0,
      y: 0,
    });
    // A centered dialog that ends above the stack.
    const dialog = {
      popup: { left: 280, right: 1000, top: 200, bottom: 600 },
      footer: { left: 280, right: 1000, top: 540, bottom: 600 },
    } satisfies { popup: Box; footer: Box };
    expect(clearance(desktop, dialog, 1280)).toEqual({ x: 0, y: 0 });
  });

  it("keeps clear of an open sheet's footer, and returns when it closes", async () => {
    const root = document.documentElement;
    // The stack's place, 24px in from the bottom-right corner.
    const place = new Map([
      ["left", "896px"],
      ["width", "360px"],
      ["bottom", "24px"],
    ]);
    const spies = [
      vi.spyOn(root, "clientWidth", "get").mockReturnValue(1280),
      vi.spyOn(root, "clientHeight", "get").mockReturnValue(800),
      placeRegion(place),
    ];
    render(<SheetOverToast />);
    const popup = await screen.findByRole("dialog", { name: "Filters" });
    const apply = screen.getByRole("button", { name: "Apply" });
    // Lays the sheet out as a browser would: 400px wide at the right edge,
    // with a 60px footer.
    layOut(popup, {
      offsetLeft: 880,
      offsetTop: 0,
      offsetWidth: 400,
      offsetHeight: 800,
    });
    layOut(apply.parentElement as HTMLElement, {
      offsetTop: 740,
      offsetHeight: 60,
    });
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    const stack = screen.getByRole("region", { name: "Notifications" });
    await waitFor(() =>
      expect(stack.getAttribute("style")).toContain("-400px 0px"),
    );
    fireEvent.click(apply);
    await waitFor(() =>
      expect(stack.getAttribute("style")).toContain(" 0px 0px"),
    );
    for (const spy of spies) {
      spy.mockRestore();
    }
  });

  it("rises above a bar that asks toasts to keep clear of it", async () => {
    const root = document.documentElement;
    const place = new Map([
      ["left", "16px"],
      ["width", "358px"],
      ["bottom", "16px"],
    ]);
    const spies = [
      vi.spyOn(root, "clientWidth", "get").mockReturnValue(390),
      vi.spyOn(root, "clientHeight", "get").mockReturnValue(844),
      placeRegion(place),
      vi
        .spyOn(HTMLElement.prototype, "getBoundingClientRect")
        .mockImplementation(function (this: HTMLElement) {
          return this.getAttribute("aria-label") === "Tabs"
            ? new DOMRect(16, 768, 358, 64)
            : new DOMRect(0, 0, 0, 0);
        }),
    ];
    render(
      <ToastProvider>
        <TabBar />
      </ToastProvider>,
    );
    const stack = screen.getByRole("region", { name: "Notifications" });
    // The bar's top is at 768, so the stack's bottom moves from 828 to 752.
    await waitFor(() =>
      expect(stack.getAttribute("style")).toContain("0px -76px"),
    );
    for (const spy of spies) {
      spy.mockRestore();
    }
  });
});

/** A sheet with no footer, open over the toast stack. */
function DownloadSheet() {
  return (
    <ToastProvider>
      <Sheet defaultOpen title="Download">
        Stays on this device only.
      </Sheet>
    </ToastProvider>
  );
}

describe("Toast over a phone's bottom sheet", () => {
  afterEach(() => vi.restoreAllMocks());

  /** Places the stack as a browser would on a screen of this size. */
  function placeStack(
    narrow: boolean,
    width: number,
    height: number,
    place: ReadonlyMap<string, string>,
  ) {
    const root = document.documentElement;
    return [
      screenWidth(narrow),
      vi.spyOn(root, "clientWidth", "get").mockReturnValue(width),
      vi.spyOn(root, "clientHeight", "get").mockReturnValue(height),
      placeRegion(place),
    ];
  }

  const resize = () =>
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });

  it("sits above the sheet, or at the top when the sheet grows tall", async () => {
    // A 390 by 844 phone with a 47px inset under the status bar.
    placeStack(
      true,
      390,
      844,
      new Map([
        ["left", "16px"],
        ["width", "358px"],
        ["bottom", "16px"],
        ["scrollPaddingTop", "47px"],
      ]),
    );
    render(<DownloadSheet />);
    const popup = await screen.findByRole("dialog", { name: "Download" });
    const stack = screen.getByRole("region", { name: "Notifications" });
    // A short sheet, its top edge at 500: the stack, 64px tall, rises from
    // 764 to 420, 16px above it, though the sheet has no footer.
    layOut(popup, {
      offsetLeft: 0,
      offsetTop: 500,
      offsetWidth: 390,
      offsetHeight: 344,
    });
    resize();
    await waitFor(() =>
      expect(stack.getAttribute("style")).toContain("0px -344px"),
    );
    // Grown nearly to the top: the stack docks 16px under the inset, at 63.
    layOut(popup, { offsetTop: 90, offsetHeight: 754 });
    resize();
    await waitFor(() =>
      expect(stack.getAttribute("style")).toContain("0px -701px"),
    );
  });

  it("keeps a dialog drawn as a bottom sheet off its body too", async () => {
    placeStack(
      true,
      390,
      844,
      new Map([
        ["left", "16px"],
        ["width", "358px"],
        ["bottom", "16px"],
        ["scrollPaddingTop", "47px"],
      ]),
    );
    render(
      <ToastProvider>
        <Dialog defaultOpen title="Details">
          Opened twice this year.
        </Dialog>
      </ToastProvider>,
    );
    const popup = await screen.findByRole("dialog", { name: "Details" });
    const stack = screen.getByRole("region", { name: "Notifications" });
    // The same short sheet as above: the stack rises 16px above its top edge.
    layOut(popup, {
      offsetLeft: 0,
      offsetTop: 500,
      offsetWidth: 390,
      offsetHeight: 344,
    });
    resize();
    await waitFor(() =>
      expect(stack.getAttribute("style")).toContain("0px -344px"),
    );
  });

  it("leaves a side sheet on a wider screen to its footer alone", async () => {
    placeStack(
      false,
      1280,
      800,
      new Map([
        ["left", "896px"],
        ["width", "360px"],
        ["bottom", "24px"],
        ["scrollPaddingTop", "0px"],
      ]),
    );
    render(<DownloadSheet />);
    const popup = await screen.findByRole("dialog", { name: "Download" });
    const stack = screen.getByRole("region", { name: "Notifications" });
    // At the right edge, over the stack; with no footer, nothing to clear.
    layOut(popup, {
      offsetLeft: 880,
      offsetTop: 0,
      offsetWidth: 400,
      offsetHeight: 800,
    });
    resize();
    await waitFor(() =>
      expect(stack.getAttribute("style")).toContain(" 0px 0px"),
    );
  });
});

/** The phone tab bar, floating 12px above the bottom of a 390 by 844 phone. */
function TabBar() {
  return (
    <PhoneTabBar
      items={[{ href: "/", label: "Home", current: true }]}
      label="Tabs"
      renderLink={({ children, ...props }) => <a {...props}>{children}</a>}
      fixed
      named={false}
    />
  );
}

/** Gives an element the layout a browser would. */
function layOut(element: HTMLElement, box: Record<string, number>) {
  for (const [key, value] of Object.entries(box)) {
    Object.defineProperty(element, key, { configurable: true, value });
  }
}

function SheetOverToast() {
  const [open, setOpen] = useState(true);
  return (
    <ToastProvider>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Filters"
        footer={<Button onClick={() => setOpen(false)}>Apply</Button>}
      />
    </ToastProvider>
  );
}

/** A button that removes a key, asking first through useConfirm. */
function Remover({
  onConfirm,
  onResult,
}: {
  onConfirm: () => void | Promise<void>;
  onResult: (confirmed: boolean) => void;
}) {
  const [confirm, confirmation] = useConfirm();
  return (
    <>
      <Button
        onClick={() =>
          void confirm({
            title: "Remove the spare key?",
            description: "It will no longer open anything.",
            confirmLabel: "Remove",
            tone: "danger",
            onConfirm,
          }).then(onResult)
        }
      >
        Remove key
      </Button>
      {confirmation}
    </>
  );
}
describe("useConfirm", () => {
  it("asks first, runs the action, and resolves true", async () => {
    const onConfirm = vi.fn();
    const onResult = vi.fn();
    render(<Remover onConfirm={onConfirm} onResult={onResult} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove key" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "Remove the spare key?",
    });
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(onResult).toHaveBeenCalledWith(true));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("resolves false on Cancel without running the action", async () => {
    const onConfirm = vi.fn();
    const onResult = vi.fn();
    render(<Remover onConfirm={onConfirm} onResult={onResult} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove key" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(onResult).toHaveBeenCalledWith(false));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("stays open with the reason when the action fails", async () => {
    const onResult = vi.fn();
    render(
      <Remover
        onConfirm={() => Promise.reject(new Error("This key is in use."))}
        onResult={onResult}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove key" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove" }));
    expect((await within(dialog).findByRole("alert")).textContent).toContain(
      "This key is in use.",
    );
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    expect(onResult).not.toHaveBeenCalled();
  });
});

describe("CopyField", () => {
  it("copies its value, says so in place and with a toast", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const onCopy = vi.fn();
    render(
      <ToastProvider>
        <CopyField
          value="https://example.test/join#a1b2"
          label="invite link"
          toast="Invite link copied"
          onCopy={onCopy}
        >
          example.test/join#a1b2
        </CopyField>
      </ToastProvider>,
    );
    expect(screen.getByText("example.test/join#a1b2")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copy invite link" }));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith("https://example.test/join#a1b2"),
    );
    expect(
      await screen.findByRole("button", { name: "Copied invite link" }),
    ).toBeTruthy();
    expect(await screen.findByText("Invite link copied")).toBeTruthy();
    expect(onCopy).toHaveBeenCalledOnce();
  });

  it("hides the full value and blocks copying while masked", () => {
    const writeText = vi.fn();
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const { container } = render(
      <ToastProvider>
        <PrivacyProvider defaultHidden>
          <CopyField label="code" value="record-1042">
            1042
          </CopyField>
        </PrivacyProvider>
      </ToastProvider>,
    );
    expect(container.textContent).not.toContain("1042");
    fireEvent.click(screen.getByRole("button", { name: "Copy code" }));
    expect(writeText).not.toHaveBeenCalled();
  });

  it("offers Share only where the browser can share", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const { unmount } = render(
      <ToastProvider>
        <CopyField
          value="https://example.test/a"
          label="link"
          shareTitle="Join"
        />
      </ToastProvider>,
    );
    expect(screen.queryByRole("button", { name: "Share link" })).toBe(null);
    unmount();
    Object.defineProperty(navigator, "share", {
      value: share,
      configurable: true,
    });
    render(
      <ToastProvider>
        <CopyField
          value="https://example.test/a"
          label="link"
          shareTitle="Join"
        />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Share link" }));
    expect(share).toHaveBeenCalledWith({
      title: "Join",
      url: "https://example.test/a",
    });
    Reflect.deleteProperty(navigator, "share");
  });
});

function SlashShortcut({ handler }: { handler: () => void }) {
  useShortcut("/", handler);
  return <input aria-label="Note" />;
}

function PageCommands({ commands }: { commands: ReadonlyArray<Command> }) {
  useRegisterCommands(commands);
  const palette = useCommandPalette();
  return <Button onClick={palette.toggle}>Commands</Button>;
}

describe("matchText", () => {
  const score = (query: string, text: string) =>
    matchText(query, text)?.score ?? -1;

  it("ranks exact, prefix, word start, initials, inside, then scattered", () => {
    const ranked = [
      score("plan", "Plan"),
      score("plan", "Planner"),
      score("plan", "Open the planner"),
      score("tp", "Open the planner"),
      score("lan", "Open the planner"),
      score("opr", "Open the planner"),
    ];
    expect([...ranked].sort((a, b) => b - a)).toEqual(ranked);
    expect(new Set(ranked).size).toBe(ranked.length);
  });

  it("says where it matched, for highlighting", () => {
    expect(matchText("pl", "Open planner")?.ranges).toEqual([[5, 7]]);
    expect(matchText("np", "New project")?.ranges).toEqual([
      [0, 1],
      [4, 5],
    ]);
  });

  it("finds nothing when a letter is missing or out of order", () => {
    expect(matchText("xyz", "Open planner")).toBeNull();
    expect(matchText("rp", "Open planner")).toBeNull();
  });

  it("treats regular expression characters as text", () => {
    expect(matchText("c++", "Learn c++ basics")).not.toBeNull();
  });
});

describe("shortcuts", () => {
  const press = (init: Partial<KeyboardEvent>) => ({
    key: "",
    code: "",
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...init,
  });

  it("writes keys the way each platform does", () => {
    expect(formatShortcut("$mod+K", true)).toEqual(["⌘", "K"]);
    expect(formatShortcut("$mod+K", false)).toEqual(["Ctrl", "K"]);
    expect(formatShortcut("shift+Enter", true)).toEqual(["⇧", "↵"]);
    expect(ariaShortcut("$mod+K", true)).toBe("Meta+K");
    expect(ariaShortcut("$mod+shift+P", false)).toBe("Control+Shift+P");
  });

  it("matches the modifiers exactly", () => {
    expect(
      matchShortcut(press({ key: "k", code: "KeyK", ctrlKey: true }), "ctrl+K"),
    ).toBe(true);
    expect(
      matchShortcut(
        press({ key: "k", code: "KeyK", ctrlKey: true, altKey: true }),
        "ctrl+K",
      ),
    ).toBe(false);
    expect(matchShortcut(press({ key: "k", code: "KeyK" }), "ctrl+K")).toBe(
      false,
    );
  });

  it("reads a letter by its key position, which Option does not change", () => {
    expect(
      matchShortcut(
        press({ key: "˚", code: "KeyK", ctrlKey: true, altKey: true }),
        "ctrl+alt+K",
      ),
    ).toBe(true);
  });

  it("matches a shifted symbol by the character it types", () => {
    expect(
      matchShortcut(
        press({ key: "?", code: "Slash", shiftKey: true }),
        "shift+?",
      ),
    ).toBe(true);
    expect(matchShortcut(press({ key: "/", code: "Slash" }), "/")).toBe(true);
  });

  it("leaves a key without a modifier to the field being typed in", () => {
    const handler = vi.fn();
    render(<SlashShortcut handler={handler} />);
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "/", code: "Slash" });
    expect(handler).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: "/", code: "Slash" });
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

const modK = () =>
  fireEvent.keyDown(document.body, {
    key: "k",
    code: "KeyK",
    metaKey: isApplePlatform(),
    ctrlKey: !isApplePlatform(),
  });

const paletteCommands = (spy: (id: string) => void): Array<Command> => [
  {
    id: "new",
    label: "New project",
    section: "Create",
    perform: () => spy("new"),
  },
  {
    id: "invite",
    label: "Invite member",
    section: "Create",
    perform: () => spy("invite"),
  },
  { id: "theme", label: "Change theme", section: "Settings" },
  { id: "dark", label: "Dark", parent: "theme", perform: () => spy("dark") },
  { id: "light", label: "Light", parent: "theme", perform: () => spy("light") },
  { id: "off", label: "Archive project", section: "Settings", disabled: true },
];

const paletteOptions = () =>
  screen.queryAllByRole("option").map((o) => o.textContent);

describe("CommandPalette", () => {
  it("opens with $mod+K, named, with the search focused", async () => {
    render(<CommandPalette commands={paletteCommands(vi.fn())} />);
    modK();
    const dialog = await screen.findByRole("dialog", {
      name: "Command palette",
    });
    const input = within(dialog).getByRole("combobox", {
      name: "Search commands",
    });
    await waitFor(() => expect(document.activeElement).toBe(input));
    expect(within(dialog).getByRole("group", { name: "Create" })).toBeTruthy();
  });

  it("lists the top page, then finds commands on any page as you type", async () => {
    render(<CommandPalette commands={paletteCommands(vi.fn())} open />);
    const input = await screen.findByRole("combobox", {
      name: "Search commands",
    });
    expect(paletteOptions()).toEqual([
      "New project",
      "Invite member",
      "Change theme",
      "Archive project",
    ]);
    fireEvent.change(input, { target: { value: "dark" } });
    await waitFor(() =>
      expect(paletteOptions()).toEqual(["Change theme › Dark"]),
    );
    expect(
      screen.getAllByRole("status").map((status) => status.textContent),
    ).toContain("1 result");
  });

  it("runs the highlighted command with Enter and closes", async () => {
    const spy = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <CommandPalette
        commands={paletteCommands(spy)}
        onOpenChange={onOpenChange}
      />,
    );
    modK();
    const input = await screen.findByRole("combobox", {
      name: "Search commands",
    });
    fireEvent.change(input, { target: { value: "invite" } });
    await waitFor(() => expect(paletteOptions()).toEqual(["Invite member"]));
    fireEvent.keyDown(input, { key: "Enter" });
    expect(spy).toHaveBeenCalledWith("invite");
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("opens a page of more commands, and Backspace goes back", async () => {
    render(<CommandPalette commands={paletteCommands(vi.fn())} open />);
    await screen.findByRole("combobox", { name: "Search commands" });
    fireEvent.click(screen.getByRole("option", { name: "Change theme" }));
    const pageInput = await screen.findByRole("combobox", {
      name: "Search Change theme",
    });
    expect(paletteOptions()).toEqual(["Dark", "Light"]);
    expect(
      screen.getByRole("button", { name: "Back from Change theme" }),
    ).toBeTruthy();
    fireEvent.keyDown(pageInput, { key: "Backspace" });
    await screen.findByRole("combobox", { name: "Search commands" });
  });

  it("clears the search with Escape before it goes back or closes", async () => {
    const onOpenChange = vi.fn();
    render(
      <CommandPalette
        commands={paletteCommands(vi.fn())}
        open
        onOpenChange={onOpenChange}
      />,
    );
    fireEvent.click(
      await screen.findByRole("option", { name: "Change theme" }),
    );
    const input = await screen.findByRole("combobox", {
      name: "Search Change theme",
    });
    fireEvent.change(input, { target: { value: "da" } });
    fireEvent.keyDown(input, { key: "Escape" });
    await waitFor(() => expect((input as HTMLInputElement).value).toBe(""));
    expect(onOpenChange).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: "Escape" });
    await screen.findByRole("combobox", { name: "Search commands" });
    expect(onOpenChange).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Escape" });
    await waitFor(() => expect(onOpenChange).toHaveBeenLastCalledWith(false));
  });

  it("does not run a disabled command", async () => {
    render(<CommandPalette commands={paletteCommands(vi.fn())} open />);
    const row = await screen.findByRole("option", { name: "Archive project" });
    expect(row.getAttribute("aria-disabled")).toBe("true");
  });

  it("says when nothing matches", async () => {
    render(<CommandPalette commands={paletteCommands(vi.fn())} open />);
    const input = await screen.findByRole("combobox", {
      name: "Search commands",
    });
    fireEvent.change(input, { target: { value: "qqq" } });
    expect(await screen.findByText("Nothing found for “qqq”")).toBeTruthy();
  });
});

describe("CommandProvider", () => {
  it("gathers registered commands, opens from anywhere and binds their shortcuts", async () => {
    const spy = vi.fn<(command: string) => void>();
    const pageCommands: Array<Command> = [
      {
        id: "save",
        label: "Save draft",
        shortcut: "$mod+S",
        perform: () => spy("save"),
      },
    ];
    render(
      <CommandProvider>
        <PageCommands commands={pageCommands} />
        <CommandPalette />
      </CommandProvider>,
    );
    fireEvent.keyDown(document.body, {
      key: "s",
      code: "KeyS",
      metaKey: isApplePlatform(),
      ctrlKey: !isApplePlatform(),
    });
    expect(spy).toHaveBeenCalledWith("save");
    fireEvent.click(screen.getByRole("button", { name: "Commands" }));
    expect(
      await screen.findByRole("option", { name: "Save draft" }),
    ).toBeTruthy();
  });
});

it("keeps the toast actions stable when a command consumer renders again", () => {
  const actions: Array<ReturnType<typeof useToast>> = [];
  function Consumer() {
    actions.push(useToast());
    return null;
  }
  const { rerender } = render(
    <ToastProvider>
      <Consumer />
    </ToastProvider>,
  );
  rerender(
    <ToastProvider>
      <Consumer />
    </ToastProvider>,
  );
  expect(actions.at(-1)).toBe(actions[0]);
});
