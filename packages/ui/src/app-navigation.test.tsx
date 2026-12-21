import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AccountMenu } from "./account-menu.tsx";
import { AppGrid } from "./app-grid.tsx";
import { AppMark } from "./app-mark.tsx";
import { AppSwitcher } from "./app-switcher.tsx";
import { Button } from "./button.tsx";
import {
  iconBookOpen,
  iconLayoutGrid,
  iconLogOut,
  iconSettings,
} from "./icon-set.ts";
import { LinkProvider } from "./link.tsx";
import type { RenderLink } from "./link.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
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

const routed: RenderLink = ({ children, ...props }) => (
  <a data-router="" {...props}>
    {children}
  </a>
);

describe("AppMark", () => {
  it("draws artwork from a URL, and the initials if it does not load", () => {
    render(<AppMark name="Field Notes" mark="/marks/notes.svg" size="md" />);
    const tile = document.querySelector("[aria-hidden]") as HTMLElement;
    const image = tile.querySelector("img") as HTMLImageElement;
    expect(image.getAttribute("src")).toBe("/marks/notes.svg");
    expect(image.getAttribute("alt")).toBe("");
    fireEvent.error(image);
    expect(tile.querySelector("img")).toBeNull();
    expect(tile.textContent).toBe("FN");
  });

  it("puts letters and icons on a tinted tile, artwork on a raised one", () => {
    const { container } = render(
      <>
        <AppMark name="Recipes" />
        <AppMark name="Recipes" mark={iconBookOpen} />
        <AppMark name="Recipes" mark={<svg data-testid="art" />} />
      </>,
    );
    const [letter, icon, art] = [...container.children] as Array<HTMLElement>;
    expect(letter?.textContent).toBe("R");
    expect(icon?.querySelector("svg")).not.toBeNull();
    expect(icon?.className).toBe(letter?.className);
    expect(art?.className).not.toBe(letter?.className);
    expect(within(art!).getByTestId("art")).toBeTruthy();
  });

  it("is decorative unless labeled", () => {
    render(
      <>
        <AppMark name="Recipes" />
        <AppMark name="Notes" label="Notes" />
      </>,
    );
    expect(screen.getAllByRole("img", { hidden: false })).toHaveLength(1);
    expect(screen.getByRole("img", { name: "Notes" })).toBeTruthy();
  });

  it("sets its side from size, a name or pixels", () => {
    const { container } = render(
      <>
        <AppMark name="Recipes" size="sm" />
        <AppMark name="Recipes" size={80} />
      </>,
    );
    const [small, large] = [...container.children] as Array<HTMLElement>;
    expect(small?.getAttribute("style")).toContain("24px");
    expect(large?.getAttribute("style")).toContain("80px");
    expect(small?.className).toBe(large?.className);
  });
});

describe("AppSwitcher", () => {
  const apps = [
    { name: "Recipes", href: "/recipes/", current: true },
    { name: "Notes", href: "/notes/" },
  ];

  it("lists each app as a link with its mark, the current one checked", async () => {
    render(<AppSwitcher apps={apps} renderLink={routed} />);
    fireEvent.click(screen.getByRole("button", { name: "Apps" }));
    const recipes = await screen.findByRole("menuitem", { name: "Recipes" });
    expect(recipes.tagName).toBe("A");
    expect(recipes.getAttribute("href")).toBe("/recipes/");
    expect(recipes.hasAttribute("data-router")).toBe(true);
    expect(recipes.getAttribute("aria-current")).toBe("page");
    // The tile's letter, then the name, then the check.
    expect(recipes.querySelectorAll("svg")).toHaveLength(1);
    const notes = screen.getByRole("menuitem", { name: "Notes" });
    expect(notes.hasAttribute("aria-current")).toBe(false);
    expect(notes.querySelector("svg")).toBeNull();
  });

  it("opens on the first arrow key, focus moving into the menu", async () => {
    render(<AppSwitcher apps={apps} />);
    const trigger = screen.getByRole("button", { name: "Apps" });
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    const recipes = await screen.findByRole("menuitem", { name: "Recipes" });
    await waitFor(() => expect(document.activeElement).toBe(recipes));
  });

  it("sets groups apart under their headings", async () => {
    render(
      <AppSwitcher
        label="Switch app"
        apps={[
          { apps },
          { label: "Admin", apps: [{ name: "Billing", href: "/billing/" }] },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Switch app" }));
    const admin = await screen.findByRole("group", { name: "Admin" });
    expect(
      within(admin).getByRole("menuitem", { name: "Billing" }),
    ).toBeTruthy();
    expect(screen.getAllByRole("separator")).toHaveLength(1);
  });

  it("keeps every style of the ghost Button its trigger is", () => {
    const button = (node: HTMLElement) =>
      node.querySelector("button")?.className.split(" ") ?? [];
    const trigger = button(render(<AppSwitcher apps={apps} />).container);
    const plain = button(
      render(
        <Button variant="ghost" icon={iconLayoutGrid}>
          Apps
        </Button>,
      ).container,
    );
    expect(plain.filter((name) => !trigger.includes(name))).toEqual([]);
  });

  it("reserves a loading row with the apps ahead of later groups", async () => {
    render(
      <AppSwitcher
        apps={[
          { label: "Apps", apps },
          { label: "Admin", apps: [{ name: "Members", href: "/members/" }] },
        ]}
        loading
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Apps" }));
    const group = await screen.findByRole("group", { name: "Apps" });
    expect(group.getAttribute("aria-busy")).toBe("true");
    expect(group.lastElementChild?.getAttribute("aria-hidden")).toBe("true");
    expect(
      screen.getByRole("group", { name: "Admin" }).hasAttribute("aria-busy"),
    ).toBe(false);
  });

  it("keeps the last rows during exit even when the caller clears them on close", async () => {
    function Switcher() {
      const [open, setOpen] = useState(false);
      return <AppSwitcher apps={open ? apps : []} onOpenChange={setOpen} />;
    }
    render(<Switcher />);
    fireEvent.click(screen.getByRole("button", { name: "Apps" }));
    const menu = await screen.findByRole("menu");
    const row = within(menu).getByRole("menuitem", { name: "Notes" });
    // Let the menu wait for the browser's animation frame before unmounting.
    Object.defineProperty(menu, "getAnimations", { value: () => [] });
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(menu.hasAttribute("data-ending-style")).toBe(true);
    expect(menu.contains(row)).toBe(true);
    await waitFor(() => expect(menu.isConnected).toBe(false));
  });

  it("tells the app as it opens and closes, and shows rows to come while loading", async () => {
    const onOpenChange = vi.fn();
    render(<AppSwitcher apps={[]} loading onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Apps" }));
    const menu = await screen.findByRole("menu");
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(menu.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(within(menu).queryAllByRole("menuitem")).toHaveLength(0);
    fireEvent.keyDown(menu, { key: "Escape" });
    await waitFor(() => expect(onOpenChange).toHaveBeenLastCalledWith(false));
  });
});

describe("AccountMenu", () => {
  const groups = [
    {
      items: [
        { label: "Profile", href: "/profile", icon: iconSettings },
        {
          label: "Help center",
          href: "https://help.example.com",
          external: true,
        },
      ],
    },
    {
      label: "Display",
      items: [{ label: "Compact rows", pressed: true, onSelect: vi.fn() }],
    },
  ];

  it("is named by the full name and opens a dropdown of groups on a wide screen", async () => {
    const signOut = vi.fn();
    const spy = screenWidth(false);
    render(
      <LinkProvider renderLink={routed}>
        <AccountMenu
          name="Alex Morgan"
          detail="Editor"
          groups={groups}
          finalAction={{
            label: "Sign out",
            icon: iconLogOut,
            onSelect: signOut,
          }}
        />
      </LinkProvider>,
    );
    const trigger = screen.getByRole("button", { name: "Alex Morgan" });
    expect(trigger.textContent).toContain("Alex");
    fireEvent.click(trigger);
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByText("Editor")).toBeTruthy();
    const profile = within(menu).getByRole("menuitem", { name: "Profile" });
    expect(profile.hasAttribute("data-router")).toBe(true);
    const help = within(menu).getByRole("menuitem", {
      name: "Help center (opens in new tab)",
    });
    expect(help.getAttribute("target")).toBe("_blank");
    expect(help.getAttribute("rel")).toBe("noopener noreferrer");
    const compact = within(menu).getByRole("menuitemcheckbox", {
      name: "Compact rows",
    });
    expect(compact.getAttribute("aria-checked")).toBe("true");
    expect(within(menu).getByRole("group", { name: "Display" })).toBeTruthy();
    // The final action comes last, after a line.
    const items = [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
    expect(items.at(-1)?.textContent).toBe("Sign out");
    fireEvent.click(items.at(-1)!);
    expect(signOut).toHaveBeenCalledOnce();
    spy.mockRestore();
  });

  it("opens a sheet of rows on a phone, and closes it as a link is followed", async () => {
    const spy = screenWidth(true);
    const toggle = vi.fn();
    render(
      <AccountMenu
        name="Alex Morgan"
        renderLink={routed}
        groups={[
          {
            items: [
              { label: "Profile", href: "/profile" },
              { label: "Compact rows", pressed: false, onSelect: toggle },
            ],
          },
        ]}
        finalAction={{ label: "Sign out", onSelect: () => {} }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Alex Morgan" }));
    const sheet = await screen.findByRole("dialog", { name: "Account" });
    expect(sheet.getAttribute("data-swipe-direction")).toBe("down");
    const compact = within(sheet).getByRole("button", { name: "Compact rows" });
    expect(compact.getAttribute("aria-pressed")).toBe("false");
    // A toggle keeps the sheet open to show its new state.
    fireEvent.click(compact);
    expect(toggle).toHaveBeenCalledOnce();
    expect(screen.getByRole("dialog", { name: "Account" })).toBeTruthy();
    const profile = within(sheet).getByRole("link", { name: "Profile" });
    expect(profile.hasAttribute("data-router")).toBe(true);
    fireEvent.click(profile);
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Account" })).toBeNull(),
    );
    spy.mockRestore();
  });
});

describe("AppGrid", () => {
  it("draws each app as one link, its mark above its name", () => {
    render(
      <AppGrid
        renderLink={routed}
        apps={[
          { name: "Recipes", href: "/recipes/" },
          { name: "Notes", href: "/notes/", mark: "/marks/notes.svg" },
        ]}
      />,
    );
    const list = screen.getByRole("list", { name: "Apps" });
    const links = within(list).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "RRecipes",
      "Notes",
    ]);
    expect(links[0]?.getAttribute("href")).toBe("/recipes/");
    expect(links[0]?.hasAttribute("data-router")).toBe(true);
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
  });

  it("names each section's list by its heading", () => {
    render(
      <AppGrid
        apps={[
          { apps: [{ name: "Recipes", href: "/recipes/" }] },
          {
            label: "Admin",
            apps: [{ name: "Billing", href: "/billing/" }],
          },
        ]}
      />,
    );
    expect(screen.getByRole("list", { name: "Apps" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Admin" })).toBeTruthy();
    const admin = screen.getByRole("list", { name: "Admin" });
    expect(within(admin).getByRole("link", { name: "Billing" })).toBeTruthy();
  });
});
