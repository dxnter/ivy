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
import {
  StrictMode,
  createRef,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { ReactElement, ReactNode, RefObject } from "react";
import { createPortal } from "react-dom";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";

import { AppShell } from "./app-shell.tsx";
import { Breadcrumbs } from "./breadcrumbs.tsx";
import { Button, IconButton } from "./button.tsx";
import { ContextMenu } from "./context-menu.tsx";
import { iconEllipsis } from "./icon-set.ts";
import { isInstalledApp, useThemeColor } from "./installed.ts";
import { LinkProvider } from "./link.tsx";
import { MenuItem } from "./menu.tsx";
import { MetricCard } from "./metric-card.tsx";
import {
  carryType,
  navigationTypes,
  startNavigation,
  useScrollMemory,
} from "./navigation.ts";
import { PageHeader } from "./page-header.tsx";
import { Page } from "./page.tsx";
import { haptic, useLongPress } from "./press.ts";
import type { PointerKind } from "./press.ts";
import { PullStretch } from "./pull-stretch.tsx";
import { Rail } from "./rail.tsx";
import { SplitView } from "./split-view.tsx";
import { StackPage } from "./stack-page.tsx";
import { TableOfContents } from "./table-of-contents.tsx";
import { ThemeScope } from "./theme-scope.tsx";

afterEach(cleanup);

const nav = [
  { label: "Overview", href: "#overview", current: true },
  { label: "Projects", href: "#projects", count: 4 },
];

// Fixtures for the touch tests below.
function Card({
  onLongPress,
  onOpen,
  pointerTypes,
  portal,
}: {
  onLongPress: () => void;
  onOpen?: () => void;
  pointerTypes?: ReadonlyArray<PointerKind>;
  portal?: ReactNode;
}) {
  const press = useLongPress<HTMLDivElement>({
    onLongPress,
    ...(pointerTypes ? { pointerTypes } : {}),
  });
  return (
    <div data-testid="card" {...press}>
      <button type="button" onClick={onOpen}>
        Harbor Lights
      </button>
      {portal}
    </div>
  );
}

function Tile({
  onOpen,
  onRename,
}: {
  onOpen: () => void;
  onRename: () => void;
}) {
  return (
    <ContextMenu
      trigger={
        <IconButton label="More for Harbor Lights" icon={iconEllipsis} />
      }
      items={
        <>
          <MenuItem onClick={onRename}>Rename</MenuItem>
          <MenuItem>Remove</MenuItem>
        </>
      }
    >
      <button type="button" onClick={onOpen}>
        Harbor Lights
      </button>
    </ContextMenu>
  );
}

/** A list whose one card's menu can remove it, sending focus to the heading. */
function RemovableTile() {
  const [shown, setShown] = useState(true);
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <section>
      <h2 ref={heading} tabIndex={-1}>
        Saved places
      </h2>
      {shown && (
        <ContextMenu
          finalFocus={heading}
          trigger={
            <IconButton label="More for Harbor Lights" icon={iconEllipsis} />
          }
          items={<MenuItem onClick={() => setShown(false)}>Remove</MenuItem>}
        >
          <button type="button">Harbor Lights</button>
        </ContextMenu>
      )}
    </section>
  );
}

function StackApp({ open }: { open: boolean }) {
  return (
    <AppShell brand="Northwind" nav={nav}>
      <button type="button">Harbor Lights</button>
      {open && (
        <StackPage label="Harbor Lights">
          <h1>Harbor Lights</h1>
        </StackPage>
      )}
    </AppShell>
  );
}

/** A shell whose pushed page is opened from inside a dark theme scope. */
function ScopedApp({ open }: { open: boolean }) {
  return (
    <AppShell brand="Northwind" nav={nav}>
      <ThemeScope theme="dark">
        <button type="button">Harbor Lights</button>
        {open && (
          <StackPage label="Harbor Lights">
            <h1>Harbor Lights</h1>
          </StackPage>
        )}
      </ThemeScope>
    </AppShell>
  );
}

/** A shell whose pushed page scrolls the window to its top as it mounts. */
function ScrolledApp({ open }: { open: boolean }) {
  return (
    <AppShell brand="Northwind" nav={nav}>
      {open && (
        <StackPage label="Harbor Lights">
          <ScrollsToTop />
        </StackPage>
      )}
    </AppShell>
  );
}

/** A page with a field, opened by `handle.current.open`. */
function SearchPage({
  handle,
}: {
  handle: RefObject<{ open: () => void } | null>;
}) {
  const [shown, setShown] = useState(false);
  useImperativeHandle(handle, () => ({ open: () => setShown(true) }), []);
  return shown ? <input aria-label="Search runs" /> : null;
}

/** A page's content that scrolls the window to its top as it mounts. */
function ScrollsToTop() {
  useLayoutEffect(() => window.scrollTo(0, 0), []);
  return <h1>Harbor Lights</h1>;
}

/** Records, each time it mounts, whether it mounted inside the theme scope. */
function MountProbe({ mounts }: { mounts: Array<boolean> }) {
  const probe = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    mounts.push(probe.current?.closest("[data-theme]") != null);
  }, [mounts]);
  return <span ref={probe} />;
}

function MemoryTab({ name }: { name: string }) {
  useScrollMemory(name);
  return null;
}

function ThemedCanvas() {
  const frame = useRef<HTMLDivElement>(null);
  useThemeColor(frame);
  // oxlint-disable-next-line ivy/color-literal -- the test compares the computed color the browser reports
  return <div ref={frame} style={{ backgroundColor: "rgb(14, 17, 22)" }} />;
}

describe("AppShell", () => {
  it("has banner, navigation and main landmarks, and marks the current page", () => {
    render(
      <AppShell brand="Northwind" nav={nav}>
        Page
      </AppShell>,
    );
    expect(screen.getByRole("banner")).toBeTruthy();
    expect(screen.getByRole("main").textContent).toBe("Page");
    const current = screen.getByRole("link", { name: "Overview" });
    expect(current.getAttribute("aria-current")).toBe("page");
  });

  it("puts a sidebar shell's areas in the bar and atop the sheet, marking the current one", async () => {
    const areas = [
      { label: "Guides", href: "#guides" },
      { label: "Reference", href: "#reference", current: true },
    ];
    render(
      <AppShell brand="Northwind" nav={nav} areas={areas} layout="sidebar">
        Page
      </AppShell>,
    );
    const bar = within(screen.getByRole("banner")).getByRole("navigation", {
      name: "Sections",
    });
    const current = within(bar).getByRole("link", { name: "Reference" });
    // The area holds the page being shown; it is not that page.
    expect(current.getAttribute("aria-current")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    const sheet = await screen.findByRole("dialog", { name: "Main" });
    const inSheet = within(sheet).getAllByRole("navigation");
    expect(inSheet.map((n) => n.getAttribute("aria-label"))).toEqual([
      "Sections",
      "Main",
    ]);
  });

  it("spans the shell with the bar when there are areas, the brand in it", () => {
    render(
      <AppShell
        brand={{ mark: <svg />, name: "Northwind" }}
        nav={nav}
        areas={[{ label: "Guides", href: "#guides", current: true }]}
        layout="sidebar"
      >
        Page
      </AppShell>,
    );
    const banner = screen.getByRole("banner");
    expect(
      within(banner).getByRole("link", { name: "Northwind" }),
    ).toBeTruthy();
    // The bar sits above the sidebar, not beside it in the page's column.
    expect(banner.closest("main")).toBeNull();
    expect(banner.parentElement?.contains(screen.getByRole("main"))).toBe(true);
    const sidebar = screen.getAllByRole("navigation", { name: "Main" })[0];
    expect(sidebar?.contains(banner)).toBe(false);
    expect(within(sidebar!).queryByText("Northwind")).toBeNull();
  });

  it("keeps a sidebar's brand out of the list that scrolls", () => {
    render(
      <AppShell brand="Northwind" nav={nav} layout="sidebar">
        Page
      </AppShell>,
    );
    const sidebar = screen.getAllByRole("navigation", { name: "Main" })[0];
    if (sidebar === undefined) {
      throw new Error("no sidebar");
    }
    const viewport = within(sidebar)
      .getByRole("link", { name: "Overview" })
      .closest('[data-id$="-viewport"]');
    expect(viewport).not.toBeNull();
    expect(viewport?.contains(within(sidebar).getByText("Northwind"))).toBe(
      false,
    );
  });

  it("hydrates its menu button and opens the sheet beside it, returning focus to it", async () => {
    const node = (
      <AppShell brand="Northwind" nav={nav}>
        Page
      </AppShell>
    );
    const container = document.createElement("div");
    container.innerHTML = renderToString(node);
    document.body.append(container);
    const served = container.querySelector("button");
    expect(served?.getAttribute("aria-haspopup")).toBe("dialog");
    expect(served?.getAttribute("aria-expanded")).toBe("false");
    expect(await hydrate(container, node)).toEqual([]);
    const button = screen.getByRole("button", { name: "Open navigation" });
    // The sheet loads beside the button, which stays the element the
    // server drew.
    expect(button).toBe(served);
    fireEvent.click(button);
    const sheet = await screen.findByRole("dialog", { name: "Main" });
    expect(container.querySelector("button")).toBe(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(button.getAttribute("aria-controls")).toBe(sheet.id);
    expect(button.hasAttribute("data-popup-open")).toBe(true);
    fireEvent.keyDown(sheet, { key: "Escape" });
    await waitFor(() => expect(document.activeElement).toBe(button));
    expect(button.getAttribute("aria-expanded")).toBe("false");
  });

  it("opens the navigation in a sheet from the menu button", async () => {
    render(
      <AppShell brand="Northwind" nav={nav}>
        Page
      </AppShell>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    const sheet = await screen.findByRole("dialog", { name: "Main" });
    expect(sheet.querySelector('a[href="#projects"]')).not.toBeNull();
  });

  it("holds a page's blocks in a Page inside main, passing its attributes on", () => {
    render(
      <AppShell brand="Northwind" nav={nav}>
        <Page width="narrow" aria-labelledby="title" data-testid="page">
          <h1 id="title">Billing</h1>
          <p>Invoices go to the account owner.</p>
        </Page>
      </AppShell>,
    );
    const page = screen.getByTestId("page");
    expect(screen.getByRole("main").contains(page)).toBe(true);
    expect(page.getAttribute("aria-labelledby")).toBe("title");
    expect(page.textContent).toBe("BillingInvoices go to the account owner.");
  });

  it("uses the given link renderer", () => {
    render(
      <AppShell
        brand="Northwind"
        nav={nav}
        renderLink={({ children, ...props }) => (
          <a data-router="" {...props}>
            {children}
          </a>
        )}
      >
        Page
      </AppShell>,
    );
    expect(
      screen
        .getByRole("link", { name: "Overview" })
        .hasAttribute("data-router"),
    ).toBe(true);
  });

  it("draws an app's own mark and name as one link home", () => {
    render(
      <AppShell
        brand={{
          mark: <svg data-testid="mark" width={32} height={32} />,
          name: "Northwind",
        }}
        nav={nav}
        renderLink={({ children, ...props }) => (
          <a data-router="" {...props}>
            {children}
          </a>
        )}
      >
        Page
      </AppShell>,
    );
    const banner = screen.getByRole("banner");
    const home = within(banner).getByRole("link", { name: "Northwind" });
    expect(home.getAttribute("href")).toBe("/");
    expect(home.hasAttribute("data-router")).toBe(true);
    expect(within(home).getByTestId("mark")).toBeTruthy();
  });

  it("gives a narrow shell a plain header, keeping the brand's name", () => {
    const header = (phoneHeader: "bar" | "plain") => {
      const { unmount } = render(
        <AppShell
          brand={{ mark: <svg />, name: "Northwind", href: "/home" }}
          nav={nav}
          phoneHeader={phoneHeader}
          actions={<button type="button">Account</button>}
        >
          Page
        </AppShell>,
      );
      const banner = screen.getByRole("banner");
      const home = within(banner).getByRole("link", { name: "Northwind" });
      const drawn = {
        bar: banner.className,
        name: home.lastElementChild?.className ?? "",
        href: home.getAttribute("href"),
        account: within(banner).queryByRole("button", { name: "Account" }),
      };
      unmount();
      return drawn;
    };
    const bar = header("bar");
    const plain = header("plain");
    expect(plain.bar).not.toBe(bar.bar);
    // The name is hidden only in the plain header, and only while narrow.
    expect(bar.name).toBe("");
    expect(plain.name).not.toBe("");
    expect(plain.href).toBe("/home");
    expect(plain.account).toBeTruthy();
  });

  it("draws the app's actions, then the switcher, then the account, last in the bar", () => {
    const order = (props: Partial<Parameters<typeof AppShell>[0]>) => {
      const { unmount } = render(
        <AppShell
          brand={{ mark: <svg />, name: "Northwind" }}
          nav={nav}
          actions={<button type="button">Search</button>}
          switcher={<button type="button">Apps</button>}
          account={<button type="button">Ana Lima</button>}
          {...props}
        >
          Page
        </AppShell>,
      );
      const names = within(screen.getByRole("banner"))
        .getAllByRole("button")
        .map((button) => button.textContent)
        .filter((name) => name !== "");
      unmount();
      return names;
    };
    const expected = ["Search", "Apps", "Ana Lima"];
    expect(order({})).toEqual(expected);
    expect(order({ layout: "sidebar" })).toEqual(expected);
    expect(order({ phoneNav: "tabs", phoneHeader: "plain" })).toEqual(expected);
    expect(
      order({
        layout: "sidebar",
        areas: [{ label: "Guides", href: "#guides", current: true }],
      }),
    ).toEqual(expected);
  });

  it("draws the switcher and the account without actions of the app's own", () => {
    render(
      <AppShell
        brand="Northwind"
        nav={nav}
        switcher={<button type="button">Apps</button>}
        account={<button type="button">Ana Lima</button>}
      >
        Page
      </AppShell>,
    );
    const banner = screen.getByRole("banner");
    expect(
      within(banner)
        .getAllByRole("button")
        .map((button) => button.textContent)
        .slice(-2),
    ).toEqual(["Apps", "Ana Lima"]);
  });

  it("sets the layout and the phone's navigation and header from a presentation", () => {
    const drawn = (props: Partial<Parameters<typeof AppShell>[0]>) => {
      const { unmount } = render(
        <AppShell
          brand={{ mark: <svg />, name: "Northwind" }}
          nav={nav}
          {...props}
        >
          Page
        </AppShell>,
      );
      const banner = screen.getByRole("banner");
      const shape = {
        bar: banner.className,
        menuButton:
          screen.queryByRole("button", { name: "Open navigation" }) !== null,
        navInBar:
          within(banner).queryByRole("navigation", { name: "Main" }) !== null,
        navs: screen.getAllByRole("navigation", { name: "Main" }).length,
      };
      unmount();
      return shape;
    };
    // An app: navigation in the bar, a tab bar on a phone, the plain header.
    const app = drawn({ presentation: "app" });
    expect(app).toEqual(
      drawn({ layout: "header", phoneNav: "tabs", phoneHeader: "plain" }),
    );
    expect(app.menuButton).toBe(false);
    expect(app.navInBar).toBe(true);
    expect(app.navs).toBe(2);
    // A workspace: a sidebar, a sheet on a phone, the bar header.
    const workspace = drawn({ presentation: "workspace" });
    expect(workspace).toEqual(
      drawn({ layout: "sidebar", phoneNav: "sheet", phoneHeader: "bar" }),
    );
    expect(workspace.menuButton).toBe(true);
    expect(workspace.navInBar).toBe(false);
    // Without one, the shell's defaults are as they were.
    expect(drawn({})).toEqual(
      drawn({ layout: "header", phoneNav: "sheet", phoneHeader: "bar" }),
    );
  });

  it("lets a prop given beside a presentation win over it", () => {
    render(
      <AppShell brand="Northwind" nav={nav} presentation="app" phoneNav="sheet">
        Page
      </AppShell>,
    );
    expect(
      screen.getByRole("button", { name: "Open navigation" }),
    ).toBeTruthy();
    cleanup();
    render(
      <AppShell
        brand="Northwind"
        nav={nav}
        presentation="workspace"
        layout="header"
      >
        Page
      </AppShell>,
    );
    expect(
      within(screen.getByRole("banner")).getByRole("navigation", {
        name: "Main",
      }),
    ).toBeTruthy();
  });

  it("scrolls the bar's navigation sideways where it does not fit, by mouse drag too", () => {
    // The bar is narrower than its items: 600px of navigation in 240px.
    const spies = [
      vi
        .spyOn(HTMLElement.prototype, "scrollWidth", "get")
        .mockImplementation(function (this: HTMLElement) {
          return this.tagName === "NAV" ? 600 : 0;
        }),
      vi
        .spyOn(HTMLElement.prototype, "clientWidth", "get")
        .mockImplementation(function (this: HTMLElement) {
          return this.tagName === "NAV" ? 240 : 0;
        }),
      vi.spyOn(Element.prototype, "scrollBy").mockImplementation(() => {}),
    ];
    onTestFinished(() => {
      for (const spy of spies) {
        spy.mockRestore();
      }
    });
    const opened = vi.fn((event: MouseEvent) => event.preventDefault());
    render(
      <AppShell
        brand="Northwind"
        nav={nav}
        actions={<button type="button">Account</button>}
      >
        Page
      </AppShell>,
    );
    const banner = screen.getByRole("banner");
    const bar = within(banner).getByRole("navigation", { name: "Main" });
    const projects = within(bar).getByRole("link", { name: "Projects 4" });
    projects.addEventListener("click", opened);
    const pointer = { pointerId: 1, pointerType: "mouse", button: 0 };
    fireEvent.pointerDown(projects, { ...pointer, clientX: 200 });
    fireEvent.pointerMove(projects, { ...pointer, clientX: 120 });
    expect(bar.scrollLeft).toBe(80);
    fireEvent.pointerUp(projects, { ...pointer, clientX: 120 });
    // The release that ends a drag does not follow the link.
    fireEvent.click(projects);
    expect(opened).not.toHaveBeenCalled();
  });

  it("keeps the current destination in the bar's navigation in view, fading an edge with more beyond it", () => {
    // happy-dom lays nothing out: the bar's navigation is 240px wide, and
    // its links 100px each, side by side.
    const spies = [
      vi
        .spyOn(HTMLElement.prototype, "scrollWidth", "get")
        .mockImplementation(function (this: HTMLElement) {
          return this.tagName === "NAV" ? 500 : 0;
        }),
      vi
        .spyOn(HTMLElement.prototype, "clientWidth", "get")
        .mockImplementation(function (this: HTMLElement) {
          return this.tagName === "NAV" ? 240 : 0;
        }),
      vi
        .spyOn(HTMLElement.prototype, "getBoundingClientRect")
        .mockImplementation(function (this: HTMLElement) {
          if (this.tagName === "NAV") {
            return DOMRect.fromRect({ x: 0, y: 0, width: 240, height: 40 });
          }
          const row = this.parentElement;
          const index =
            row === null ? 0 : Array.from(row.children).indexOf(this);
          return DOMRect.fromRect({
            x: index * 100,
            y: 0,
            width: 100,
            height: 32,
          });
        }),
    ];
    const scrollBy = vi
      .spyOn(Element.prototype, "scrollBy")
      .mockImplementation(() => {});
    onTestFinished(() => {
      for (const spy of [...spies, scrollBy]) {
        spy.mockRestore();
      }
    });
    render(
      <AppShell
        brand="Northwind"
        nav={[
          { label: "Overview", href: "#overview" },
          { label: "Projects", href: "#projects" },
          { label: "Inbox", href: "#inbox" },
          { label: "Calendar", href: "#calendar" },
          { label: "Reports", href: "#reports", current: true },
        ]}
        actions={<button type="button">Account</button>}
      >
        Page
      </AppShell>,
    );
    // Reports sits at 400 to 500: centered, the row moves 450 - 120 along.
    expect(scrollBy).toHaveBeenCalledWith({ left: 330, behavior: "auto" });
    const bar = within(screen.getByRole("banner")).getByRole("navigation", {
      name: "Main",
    });
    expect(
      classesOf(rowFades.right).every((name) => bar.classList.contains(name)),
    ).toBe(true);
  });

  it("renders a sidebar with section headings", () => {
    render(
      <AppShell
        layout="sidebar"
        brand="Northwind"
        nav={[{ label: "Workspace", items: nav }]}
      >
        Page
      </AppShell>,
    );
    expect(screen.getByText("Workspace")).toBeTruthy();
    // The sidebar is one landmark, the navigation, with the brand in it.
    expect(
      within(screen.getByRole("navigation", { name: "Main" })).getByText(
        "Northwind",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("complementary")).toBeNull();
  });

  const sidebarOf = () => {
    const sidebar = screen.getAllByRole("navigation", { name: "Main" })[0];
    if (sidebar === undefined) {
      throw new Error("no sidebar");
    }
    return sidebar;
  };

  it("folds the sidebar into a rail from its button, keeping every label", () => {
    const onCollapsedChange = vi.fn();
    render(
      <AppShell
        layout="sidebar"
        brand={{ mark: <svg />, name: "Northwind" }}
        nav={[
          { items: nav },
          { label: "Workspace", items: [{ label: "Billing", href: "#bill" }] },
        ]}
        sidebarFooter={<span>Team plan</span>}
        collapsible
        onCollapsedChange={onCollapsedChange}
      >
        Page
      </AppShell>,
    );
    expect(within(sidebarOf()).getByText("Team plan")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(onCollapsedChange).toHaveBeenCalledWith(true);
    const sidebar = sidebarOf();
    // Labels, counts and headings stay with screen readers.
    expect(
      within(sidebar).getByRole("link", { name: "Projects 4" }),
    ).toBeTruthy();
    expect(within(sidebar).getByText("Workspace")).toBeTruthy();
    expect(
      within(sidebar).getByRole("link", { name: "Northwind" }),
    ).toBeTruthy();
    // An item with no icon shows its initial, hidden from assistive tech.
    const billing = within(sidebar).getByRole("link", { name: "Billing" });
    expect(billing.querySelector('[aria-hidden="true"]')?.textContent).toBe(
      "B",
    );
    // The rail leaves the footer out.
    expect(within(sidebar).queryByText("Team plan")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(onCollapsedChange).toHaveBeenLastCalledWith(false);
    expect(within(sidebarOf()).getByText("Team plan")).toBeTruthy();
  });

  it("names a rail's item in a tooltip on focus", async () => {
    render(
      <AppShell brand="Northwind" nav={nav} layout="sidebar" defaultCollapsed>
        Page
      </AppShell>,
    );
    // Focused before the tooltip's module has loaded, which it then opens.
    act(() =>
      within(sidebarOf()).getByRole("link", { name: "Projects 4" }).focus(),
    );
    expect(
      await screen.findByText("Projects", { selector: "div" }),
    ).toBeTruthy();
    expect(document.activeElement).toBe(
      within(sidebarOf()).getByRole("link", { name: "Projects 4" }),
    );
  });

  it("follows a controlled collapsed value", () => {
    const onCollapsedChange = vi.fn();
    const { rerender } = render(
      <AppShell
        brand="Northwind"
        nav={nav}
        layout="sidebar"
        collapsible
        collapsed
        onCollapsedChange={onCollapsedChange}
      >
        Page
      </AppShell>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(onCollapsedChange).toHaveBeenCalledWith(false);
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeTruthy();
    rerender(
      <AppShell
        brand="Northwind"
        nav={nav}
        layout="sidebar"
        collapsible
        collapsed={false}
      >
        Page
      </AppShell>,
    );
    expect(
      screen.getByRole("button", { name: "Collapse sidebar" }),
    ).toBeTruthy();
  });

  it("has no rail button unless collapsible", () => {
    render(
      <AppShell brand="Northwind" nav={nav} layout="sidebar">
        Page
      </AppShell>,
    );
    expect(screen.queryByRole("button", { name: /sidebar/ })).toBeNull();
  });
});

describe("PageHeader", () => {
  it("is the page's h1 with its actions", () => {
    render(
      <PageHeader
        title="Overview"
        description="Updated 4 minutes ago"
        actions={<button type="button">Export</button>}
      />,
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "Overview" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Export" })).toBeTruthy();
  });
});

describe("Breadcrumbs", () => {
  const path = [
    { label: "Home", href: "/" },
    { label: "Projects", href: "/projects" },
    { label: "Northwind", href: "/projects/northwind" },
    { label: "Reports", href: "/projects/northwind/reports" },
    { label: "March 2026" },
  ];

  it("links each page above the current one, which is plain text", () => {
    render(<Breadcrumbs items={path} />);
    const nav = screen.getByRole("navigation", { name: "Breadcrumbs" });
    const list = within(nav).getByRole("list");
    expect(within(list).getAllByRole("listitem")).toHaveLength(5);
    expect(
      within(list).getByRole("link", { name: "Projects" }).getAttribute("href"),
    ).toBe("/projects");
    const current = within(list).getByText("March 2026");
    expect(current.getAttribute("aria-current")).toBe("page");
    expect(current.closest("a")).toBeNull();
    // Separators are drawn, not read.
    for (const icon of list.querySelectorAll("svg")) {
      expect(icon.getAttribute("aria-hidden")).toBe("true");
    }
  });

  it("offers a link back to the parent page for a narrow container", () => {
    render(<Breadcrumbs items={path} />);
    const nav = screen.getByRole("navigation", { name: "Breadcrumbs" });
    const back = [...nav.children].find((child) => child.tagName === "A");
    expect(back?.getAttribute("href")).toBe("/projects/northwind/reports");
    expect(back?.textContent).toBe("Reports");
  });

  it("folds the middle pages into a menu past maxItems", async () => {
    render(<Breadcrumbs items={path} maxItems={3} />);
    const list = screen.getByRole("list");
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);
    expect(within(list).getByRole("link", { name: "Home" })).toBeTruthy();
    expect(within(list).queryByRole("link", { name: "Projects" })).toBeNull();
    fireEvent.click(within(list).getByRole("button", { name: "More pages" }));
    const folded = await screen.findByRole("menu");
    expect(
      within(folded)
        .getAllByRole("menuitem")
        .map((item) => [item.textContent, item.getAttribute("href")]),
    ).toEqual([
      ["Projects", "/projects"],
      ["Northwind", "/projects/northwind"],
    ]);
  });

  it("draws its links with the router's link", () => {
    render(
      <LinkProvider
        renderLink={({ children, ...props }) => (
          <a data-router="" {...props}>
            {children}
          </a>
        )}
      >
        <Breadcrumbs items={path.slice(0, 2)} />
      </LinkProvider>,
    );
    const list = screen.getByRole("list");
    expect(
      within(list)
        .getByRole("link", { name: "Home" })
        .hasAttribute("data-router"),
    ).toBe(true);
  });
});

describe("TableOfContents", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const sections = [
    { id: "install", label: "Install", level: 2 },
    { id: "with-pnpm", label: "With pnpm", level: 3 },
    { id: "deep", label: "A deep heading", level: 4 },
    { id: "usage", label: "Usage", level: 2 },
  ];

  /** The page: a heading for each section, at the top of the document. */
  function Article({ children }: { children?: ReactNode }) {
    return (
      <>
        {children}
        <h2 id="install">Install</h2>
        <h3 id="with-pnpm">With pnpm</h3>
        <h4 id="deep">A deep heading</h4>
        <h2 id="usage">Usage</h2>
      </>
    );
  }

  /** Each heading's top edge on screen, for the reading line to compare. */
  function placeHeadings(tops: Record<string, number>) {
    for (const [id, top] of Object.entries(tops)) {
      const heading = document.getElementById(id);
      if (heading) {
        vi.spyOn(heading, "getBoundingClientRect").mockReturnValue(
          DOMRect.fromRect({ x: 0, y: top, width: 600, height: 24 }),
        );
      }
    }
  }

  /** Stands in for IntersectionObserver; `fire()` runs its callbacks. */
  function observeIntersections() {
    const callbacks: Array<() => void> = [];
    class Observer {
      constructor(callback: () => void) {
        callbacks.push(callback);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    }
    vi.stubGlobal("IntersectionObserver", Observer);
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    return {
      fire: () => {
        act(() => {
          for (const callback of callbacks) {
            callback();
          }
        });
      },
    };
  }

  const firstList = () =>
    screen.getAllByRole("list")[0] ?? document.createElement("ul");

  it("links the headings at its levels, the second one step in", () => {
    render(<TableOfContents items={sections} />);
    expect(
      screen.getByRole("navigation", { name: "On this page" }),
    ).toBeTruthy();
    const links = within(firstList()).getAllByRole("link");
    expect(
      links.map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["Install", "#install"],
      ["With pnpm", "#with-pnpm"],
      ["Usage", "#usage"],
    ]);
    const [install, pnpm] = links;
    expect(pnpm?.className).not.toBe(install?.className);
  });

  it("folds into a disclosure of the same links for a phone", () => {
    render(<TableOfContents items={sections} label="Contents" />);
    const summary = document.querySelector("details > summary");
    expect(summary?.textContent).toBe("Contents");
    const folded = summary?.parentElement?.querySelectorAll("a") ?? [];
    expect([...folded].map((link) => link.getAttribute("href"))).toEqual([
      "#install",
      "#with-pnpm",
      "#usage",
    ]);
  });

  it("renders nothing without headings", () => {
    const { container } = render(<TableOfContents items={[]} />);
    expect(container.innerHTML).toBe("");
  });

  it("reads the headings from a container", async () => {
    function Page() {
      const ref = useRef<HTMLElement>(null);
      return (
        <>
          <TableOfContents container={ref} />
          <article ref={ref}>
            <Article />
          </article>
        </>
      );
    }
    render(<Page />);
    await waitFor(() =>
      expect(
        within(firstList())
          .getAllByRole("link")
          .map((link) => link.textContent),
      ).toEqual(["Install", "With pnpm", "Usage"]),
    );
  });

  it("marks the last heading above the reading line as the page scrolls", () => {
    const observer = observeIntersections();
    render(
      <Article>
        <TableOfContents items={sections} />
      </Article>,
    );
    const current = () =>
      within(firstList())
        .getAllByRole("link")
        .filter((link) => link.getAttribute("aria-current") === "location")
        .map((link) => link.textContent);
    placeHeadings({ install: 40, "with-pnpm": 120, usage: 900 });
    observer.fire();
    expect(current()).toEqual(["With pnpm"]);
    placeHeadings({ install: -800, "with-pnpm": -600, usage: 60 });
    observer.fire();
    expect(current()).toEqual(["Usage"]);
  });

  it("marks the first heading before any reaches the line, while it shows", () => {
    const observer = observeIntersections();
    render(
      <Article>
        <TableOfContents items={sections} />
      </Article>,
    );
    placeHeadings({ install: 500, "with-pnpm": 700, usage: 1400 });
    observer.fire();
    expect(
      within(firstList())
        .getByRole("link", { name: "Install" })
        .getAttribute("aria-current"),
    ).toBe("location");
  });

  it("scrolls to a heading, smoothly or at once, and replaces the address", () => {
    const scrollIntoView = vi
      .spyOn(Element.prototype, "scrollIntoView")
      .mockImplementation(() => {});
    const reduce = vi.fn(() => ({ matches: false }) as MediaQueryList);
    vi.spyOn(window, "matchMedia").mockImplementation(reduce);
    const replaceState = vi.spyOn(window.history, "replaceState");
    const pushState = vi.spyOn(window.history, "pushState");
    render(
      <Article>
        <TableOfContents items={sections} />
      </Article>,
    );
    const usage = within(firstList()).getByRole("link", { name: "Usage" });
    fireEvent.click(usage);
    expect(scrollIntoView).toHaveBeenLastCalledWith({
      behavior: "smooth",
      block: "start",
    });
    expect(replaceState).toHaveBeenLastCalledWith(
      window.history.state,
      "",
      "#usage",
    );
    expect(pushState).not.toHaveBeenCalled();
    expect(usage.getAttribute("aria-current")).toBe("location");
    expect(document.activeElement).toBe(document.getElementById("usage"));

    reduce.mockImplementation(() => ({ matches: true }) as MediaQueryList);
    fireEvent.click(within(firstList()).getByRole("link", { name: "Install" }));
    expect(scrollIntoView).toHaveBeenLastCalledWith({
      behavior: "auto",
      block: "start",
    });
  });

  it("scrolls only the element the headings scroll in", () => {
    const scrollIntoView = vi
      .spyOn(Element.prototype, "scrollIntoView")
      .mockImplementation(() => {});
    const scrollTo = vi
      .spyOn(Element.prototype, "scrollTo")
      .mockImplementation(() => {});
    render(
      <div data-testid="scroller" style={{ overflowY: "auto" }}>
        <Article>
          <TableOfContents items={sections} />
        </Article>
      </div>,
    );
    placeHeadings({ usage: 340 });
    fireEvent.click(within(firstList()).getByRole("link", { name: "Usage" }));
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo.mock.contexts[0]).toBe(screen.getByTestId("scroller"));
    expect(scrollTo).toHaveBeenLastCalledWith(
      expect.objectContaining({ top: 340 }),
    );
  });

  it("leaves a click with a modifier key to the browser", () => {
    const scrollIntoView = vi
      .spyOn(Element.prototype, "scrollIntoView")
      .mockImplementation(() => {});
    render(
      <Article>
        <TableOfContents items={sections} />
      </Article>,
    );
    fireEvent.click(within(firstList()).getByRole("link", { name: "Usage" }), {
      metaKey: true,
    });
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});

describe("MetricCard", () => {
  it("shows the value with its unit and a spoken change", () => {
    const { container } = render(
      <MetricCard
        label="Response time"
        value="182"
        unit="ms"
        change={{ label: "−12%", direction: "down", sentiment: "positive" }}
      />,
    );
    expect(container.textContent).toContain("182ms");
    expect(container.textContent).toContain("−12%");
  });

  it("marks itself busy with skeletons while loading", () => {
    const { container } = render(
      <MetricCard label="Storage" value="61%" loading />,
    );
    expect(container.firstElementChild?.getAttribute("aria-busy")).toBe("true");
    expect(container.textContent).not.toContain("61%");
  });

  it("is a section its heading names, with an action at the head", () => {
    const onInspect = vi.fn();
    render(
      <MetricCard
        label="Pantry"
        value="74%"
        headingLevel={2}
        action={
          <button type="button" onClick={onInspect}>
            Inspect pantry
          </button>
        }
      />,
    );
    const card = screen.getByRole("region", { name: "Pantry" });
    expect(
      screen.getByRole("heading", { level: 2, name: "Pantry" }),
    ).toBeTruthy();
    fireEvent.click(
      within(card).getByRole("button", { name: "Inspect pantry" }),
    );
    expect(onInspect).toHaveBeenCalledOnce();
  });

  it("mutes a stale value whatever its tone", () => {
    const value = (props: { tone?: "warning"; stale?: boolean }) => {
      const { getByText, unmount } = render(
        <MetricCard label="Pantry" value="91%" {...props} />,
      );
      const className = getByText("91%").className;
      unmount();
      return className;
    };
    const plain = value({});
    const warning = value({ tone: "warning" });
    const stale = value({ tone: "warning", stale: true });
    expect(warning).not.toBe(plain);
    expect(stale).not.toBe(warning);
    expect(value({ stale: true })).toBe(stale);
  });
});

describe("AppShell tab bar", () => {
  const tabs = [
    { label: "Overview", href: "#overview", current: true },
    { label: "Projects", href: "#projects", count: 4 },
    { label: "Inbox", href: "#inbox" },
    { label: "Search", href: "#search", apart: true },
  ];
  const bar = () =>
    screen.getAllByRole("navigation", { name: "Main" }).at(-1) as HTMLElement;

  it("puts navigation in a glass capsule and sets one item apart", () => {
    render(
      <AppShell brand="Northwind" nav={tabs} phoneNav="tabs">
        Page
      </AppShell>,
    );
    expect(
      screen.queryByRole("button", { name: "Open navigation" }),
    ).toBeNull();
    const capsule = bar().firstElementChild as HTMLElement;
    expect(capsule.querySelectorAll("a").length).toBe(3);
    const search = bar().querySelector('a[href="#search"]');
    expect(search?.closest("nav > div")).toBeNull();
    expect(search?.textContent).toBe("Search");
    expect(
      capsule
        .querySelector('a[href="#overview"]')
        ?.getAttribute("aria-current"),
    ).toBe("page");
    for (const link of bar().querySelectorAll("a")) {
      expect(link.getAttribute("draggable")).toBe("false");
    }
  });

  it("reads a tab's count after its name, as the bar and the sidebar do", () => {
    render(
      <AppShell brand="Northwind" nav={tabs} phoneNav="tabs">
        Page
      </AppShell>,
    );
    expect(
      within(bar()).getByRole("link", { name: "Projects 4" }),
    ).toBeTruthy();
  });

  it("returns the current tab's page to its top instead of loading it again", () => {
    window.location.hash = "#overview";
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    render(
      <AppShell brand="Northwind" nav={tabs} phoneNav="tabs">
        Page
      </AppShell>,
    );
    const current = bar().querySelector('a[href="#overview"]') as HTMLElement;
    expect(fireEvent.click(current)).toBe(false);
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
    const other = bar().querySelector('a[href="#projects"]') as HTMLElement;
    scrollTo.mockClear();
    other.addEventListener("click", (event) => event.preventDefault());
    fireEvent.click(other);
    expect(scrollTo).not.toHaveBeenCalled();
    scrollTo.mockRestore();
  });

  describe("lens", () => {
    // happy-dom lays nothing out: give the capsule three 100px columns.
    const layOut = () => {
      const capsule = bar().firstElementChild as HTMLElement;
      const rect = { left: 0, top: 0, width: 300, height: 62 };
      capsule.getBoundingClientRect = () =>
        DOMRect.fromRect({ x: rect.left, y: rect.top, ...rect });
      Object.defineProperty(capsule, "offsetWidth", { value: 300 });
      capsule
        .querySelectorAll<HTMLElement>(":scope > span > a")
        .forEach((link, index) => {
          Object.defineProperty(link, "offsetLeft", { value: index * 100 });
          Object.defineProperty(link, "offsetWidth", { value: 100 });
        });
      return capsule;
    };
    const finger = (
      target: HTMLElement,
      type: string,
      clientX: number,
      pointerType = "touch",
    ) =>
      target.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          isPrimary: true,
          pointerType,
          clientX,
          clientY: 30,
        }),
      );
    const opened: Array<string> = [];
    const record = (event: MouseEvent) => {
      const link = (event.target as Element).closest("a");
      if (!link) {
        return;
      }
      event.preventDefault();
      opened.push(link.getAttribute("href") ?? "");
    };
    const renderBar = () =>
      render(
        <AppShell brand="Northwind" nav={tabs} phoneNav="tabs">
          Page
        </AppShell>,
      );

    beforeEach(() => {
      opened.length = 0;
      document.addEventListener("click", record);
      vi.useFakeTimers({
        toFake: [
          "setTimeout",
          "clearTimeout",
          "requestAnimationFrame",
          "cancelAnimationFrame",
        ],
      });
    });
    afterEach(() => {
      document.removeEventListener("click", record);
      vi.useRealTimers();
    });

    it("rises after a held press and opens the tab it is let go over", () => {
      renderBar();
      const capsule = layOut();
      finger(capsule, "pointerdown", 50);
      act(() => {
        vi.advanceTimersByTime(160);
      });
      act(() => {
        vi.advanceTimersByTime(200);
      });
      const lens = capsule.querySelector<HTMLElement>(
        ':scope > [aria-hidden="true"]',
      );
      expect(Number(lens?.style.opacity)).toBeGreaterThan(0);
      finger(capsule, "pointermove", 250);
      finger(capsule, "pointerup", 250);
      expect(opened).toEqual(["#inbox"]);
      // The click the release itself makes opens nothing more.
      const release = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
      });
      Object.defineProperty(release, "isTrusted", { value: true });
      capsule.querySelector('a[href="#projects"]')?.dispatchEvent(release);
      expect(release.defaultPrevented).toBe(true);
      expect(opened).toEqual(["#inbox"]);
    });

    it("rises at once when the finger drags across the capsule", () => {
      renderBar();
      const capsule = layOut();
      finger(capsule, "pointerdown", 50);
      finger(capsule, "pointermove", 160);
      finger(capsule, "pointerup", 160);
      expect(opened).toEqual(["#projects"]);
    });

    it("opens nothing when let go over the tab already open", () => {
      renderBar();
      const capsule = layOut();
      finger(capsule, "pointerdown", 50);
      finger(capsule, "pointermove", 70);
      act(() => {
        vi.advanceTimersByTime(160);
      });
      finger(capsule, "pointerup", 60);
      expect(opened).toEqual([]);
    });

    it("leaves a tap and a mouse as ordinary clicks", () => {
      renderBar();
      const capsule = layOut();
      finger(capsule, "pointerdown", 150);
      finger(capsule, "pointerup", 150);
      finger(capsule, "pointerdown", 50, "mouse");
      finger(capsule, "pointermove", 250, "mouse");
      act(() => {
        vi.advanceTimersByTime(400);
      });
      finger(capsule, "pointerup", 250, "mouse");
      expect(opened).toEqual([]);
    });
  });
});

describe("useLongPress", () => {
  const card = () => screen.getByTestId("card");
  const press = (
    type: "pointerDown" | "pointerMove" | "pointerUp" | "pointerCancel",
    init: { pointerType?: string; clientX?: number; clientY?: number } = {},
  ) =>
    fireEvent[type](screen.getByRole("button", { name: "Harbor Lights" }), {
      pointerId: 1,
      isPrimary: true,
      pointerType: "touch",
      clientX: 10,
      clientY: 10,
      ...init,
    });

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("fires once a finger has been held for the delay", () => {
    const onLongPress = vi.fn();
    render(<Card onLongPress={onLongPress} />);
    press("pointerDown");
    vi.advanceTimersByTime(499);
    expect(onLongPress).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onLongPress).toHaveBeenCalledOnce();
    expect(onLongPress.mock.calls[0]?.[0]).toMatchObject({
      x: 10,
      y: 10,
      pointerType: "touch",
    });
  });

  it("answers touch alone unless asked", () => {
    const onLongPress = vi.fn();
    const { unmount } = render(<Card onLongPress={onLongPress} />);
    press("pointerDown", { pointerType: "mouse" });
    press("pointerDown", { pointerType: "pen" });
    vi.advanceTimersByTime(1000);
    expect(onLongPress).not.toHaveBeenCalled();
    unmount();
    render(<Card onLongPress={onLongPress} pointerTypes={["pen"]} />);
    press("pointerDown", { pointerType: "pen" });
    vi.advanceTimersByTime(500);
    expect(onLongPress).toHaveBeenCalledOnce();
  });

  it("is canceled by moving past the tolerance, lifting or a scroll", () => {
    const onLongPress = vi.fn();
    render(<Card onLongPress={onLongPress} />);
    press("pointerDown");
    press("pointerMove", { clientX: 16, clientY: 16 });
    vi.advanceTimersByTime(500);
    expect(onLongPress).toHaveBeenCalledOnce();
    press("pointerDown");
    press("pointerMove", { clientX: 22 });
    vi.advanceTimersByTime(500);
    press("pointerDown");
    vi.advanceTimersByTime(300);
    press("pointerUp");
    vi.advanceTimersByTime(500);
    press("pointerDown");
    press("pointerCancel");
    vi.advanceTimersByTime(500);
    expect(onLongPress).toHaveBeenCalledOnce();
  });

  it("swallows the click the long press leaves, and only that one", () => {
    const onOpen = vi.fn();
    render(<Card onLongPress={() => {}} onOpen={onOpen} />);
    const button = screen.getByRole("button", { name: "Harbor Lights" });
    press("pointerDown");
    vi.advanceTimersByTime(500);
    press("pointerUp");
    fireEvent.click(button);
    expect(onOpen).not.toHaveBeenCalled();
    fireEvent.click(button);
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it("swallows that click wherever the lift lands, until the next press", () => {
    const clicked = vi.fn();
    document.addEventListener("click", clicked);
    render(<Card onLongPress={() => {}} />);
    press("pointerDown");
    vi.advanceTimersByTime(500);
    press("pointerUp");
    // The mouse events a browser makes up for the lifted finger go too.
    const moved = vi.fn();
    document.addEventListener("mousemove", moved);
    fireEvent.mouseMove(document.body);
    expect(moved).not.toHaveBeenCalled();
    document.removeEventListener("mousemove", moved);
    // A menu the press opened can put its backdrop under the finger.
    fireEvent.click(document.body);
    expect(clicked).not.toHaveBeenCalled();
    fireEvent.click(document.body);
    expect(clicked).toHaveBeenCalledOnce();
    press("pointerDown");
    vi.advanceTimersByTime(500);
    press("pointerUp");
    fireEvent.pointerDown(document.body, { pointerType: "touch" });
    fireEvent.click(document.body);
    expect(clicked).toHaveBeenCalledTimes(2);
    document.removeEventListener("click", clicked);
  });

  it("lets the next tap through once the click window has passed", () => {
    const onOpen = vi.fn();
    render(<Card onLongPress={() => {}} onOpen={onOpen} />);
    press("pointerDown");
    vi.advanceTimersByTime(500);
    press("pointerUp");
    vi.advanceTimersByTime(600);
    fireEvent.click(screen.getByRole("button", { name: "Harbor Lights" }));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it("never swallows a tap in a portal the press opened", () => {
    const chosen = vi.fn();
    render(
      <Card
        onLongPress={() => {}}
        portal={createPortal(
          <button type="button" onClick={chosen}>
            Rename
          </button>,
          document.body,
        )}
      />,
    );
    press("pointerDown");
    vi.advanceTimersByTime(500);
    press("pointerUp");
    // The portal's events bubble through the card in React's tree, but not
    // in the document's: the first tap in it must work.
    const rename = screen.getByRole("button", { name: "Rename" });
    fireEvent.pointerDown(rename, { pointerType: "touch", isPrimary: true });
    fireEvent.click(rename);
    expect(chosen).toHaveBeenCalledOnce();
    expect(card().contains(rename)).toBe(false);
  });

  it("answers the system's own long-press menu instead of showing it", () => {
    const onLongPress = vi.fn();
    render(<Card onLongPress={onLongPress} />);
    press("pointerDown");
    vi.advanceTimersByTime(300);
    const menu = fireEvent.contextMenu(
      screen.getByRole("button", { name: "Harbor Lights" }),
    );
    expect(menu).toBe(false);
    expect(onLongPress).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(500);
    expect(onLongPress).toHaveBeenCalledOnce();
  });

  it("vibrates where the device can, and is silent where it cannot", () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, "vibrate", {
      value: vibrate,
      configurable: true,
    });
    render(<Card onLongPress={() => {}} />);
    press("pointerDown");
    vi.advanceTimersByTime(500);
    expect(vibrate).toHaveBeenCalledWith(10);
    Object.defineProperty(navigator, "vibrate", {
      value: undefined,
      configurable: true,
    });
    expect(haptic()).toBe(false);
  });
});

describe("ContextMenu", () => {
  const holdFor = (ms: number) => {
    const card = screen.getByRole("button", { name: "Harbor Lights" });
    const init = { pointerId: 1, isPrimary: true, pointerType: "touch" };
    fireEvent.pointerDown(card, init);
    act(() => {
      vi.advanceTimersByTime(ms);
    });
    fireEvent.pointerUp(card, init);
    return card;
  };

  beforeEach(() =>
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] }),
  );
  afterEach(() => vi.useRealTimers());

  it("opens on a long press, without opening what was held", async () => {
    const onOpen = vi.fn();
    render(<Tile onOpen={onOpen} onRename={() => {}} />);
    const card = holdFor(500);
    fireEvent.click(card);
    expect(onOpen).not.toHaveBeenCalled();
    vi.useRealTimers();
    expect(await screen.findByRole("menu")).toBeTruthy();
    // Nothing looks chosen under the finger.
    await waitFor(() =>
      expect(document.activeElement?.getAttribute("role")).toBe("menu"),
    );
    expect(document.querySelector("[data-highlighted]")).toBeNull();
  });

  it("runs the first item tapped after a long press", async () => {
    const onRename = vi.fn();
    render(<Tile onOpen={() => {}} onRename={onRename} />);
    holdFor(500);
    vi.useRealTimers();
    const rename = await screen.findByRole("menuitem", { name: "Rename" });
    fireEvent.pointerDown(rename, { pointerType: "touch", isPrimary: true });
    fireEvent.click(rename);
    expect(onRename).toHaveBeenCalledOnce();
  });

  it("leaves a short tap to what was tapped", () => {
    const onOpen = vi.fn();
    render(<Tile onOpen={onOpen} onRename={() => {}} />);
    fireEvent.click(holdFor(120));
    expect(onOpen).toHaveBeenCalledOnce();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("opens from its button and from a right click", async () => {
    vi.useRealTimers();
    const { unmount } = render(<Tile onOpen={() => {}} onRename={() => {}} />);
    fireEvent.click(
      screen.getByRole("button", { name: "More for Harbor Lights" }),
    );
    expect(await screen.findByRole("menu")).toBeTruthy();
    unmount();
    render(<Tile onOpen={() => {}} onRename={() => {}} />);
    const menu = fireEvent.contextMenu(
      screen.getByRole("button", { name: "Harbor Lights" }),
      { button: 2, clientX: 40, clientY: 40 },
    );
    expect(menu).toBe(false);
    expect(await screen.findByRole("menu")).toBeTruthy();
  });
  it("sends focus where it is told when an item removes what it was for", async () => {
    vi.useRealTimers();
    render(<RemovableTile />);
    fireEvent.click(
      screen.getByRole("button", { name: "More for Harbor Lights" }),
    );
    fireEvent.click(await screen.findByRole("menuitem", { name: "Remove" }));
    const heading = screen.getByRole("heading", { name: "Saved places" });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    expect(screen.queryByRole("button", { name: "Harbor Lights" })).toBeNull();
  });
});

describe("StackPage", () => {
  it("covers the shell, pinned where it was scrolled, and returns it on close", () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    Object.defineProperty(window, "scrollY", {
      value: 420,
      configurable: true,
    });
    const { rerender, container } = render(<StackApp open={false} />);
    const shell = container.firstElementChild as HTMLElement;
    screen.getByRole("button", { name: "Harbor Lights" }).focus();
    rerender(<StackApp open />);
    expect(shell.style.position).toBe("fixed");
    expect(shell.style.top).toBe("-420px");
    expect(shell.inert).toBe(true);
    expect(shell.getAttribute("aria-hidden")).toBe("true");
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
    const page = screen.getByRole("main", { name: "Harbor Lights" });
    expect(document.activeElement).toBe(page);
    expect(shell.contains(page)).toBe(false);
    rerender(<StackApp open={false} />);
    expect(shell.style.position).toBe("");
    expect(shell.inert).toBe(false);
    expect(shell.hasAttribute("aria-hidden")).toBe(false);
    expect(scrollTo).toHaveBeenLastCalledWith(0, 420);
    expect(document.activeElement?.textContent).toBe("Harbor Lights");
    scrollTo.mockRestore();
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
  });

  it("leaves focus with content that took it as the page opened", () => {
    render(
      <StackPage label="Search">
        <input aria-label="Find" ref={(field) => field?.focus()} />
      </StackPage>,
    );
    expect(document.activeElement).toBe(
      screen.getByRole("textbox", { name: "Find" }),
    );
  });

  it("covers the shell when the page opens with it, as from a shared link", () => {
    // The page's effects run before the shell's frame is attached, and
    // StrictMode detaches and attaches it again: the shell still ends pinned.
    const { container } = render(
      <StrictMode>
        <StackApp open />
      </StrictMode>,
    );
    const shell = container.firstElementChild as HTMLElement;
    expect(shell.style.position).toBe("fixed");
    expect(shell.inert).toBe(true);
    expect(screen.getAllByRole("main", { name: "Harbor Lights" })).toHaveLength(
      1,
    );
  });
  it("returns the shell to where it was when the page scrolls itself to the top", () => {
    // The page's content scrolls the window as it mounts, before the page's
    // own effects run: the shell's place is read before that.
    let scrollY = 420;
    const scrollY_ = vi
      .spyOn(window, "scrollY", "get")
      .mockImplementation(() => scrollY);
    const scrollTo = vi
      .spyOn(window, "scrollTo")
      .mockImplementation((_x: number, y: number) => {
        scrollY = y;
      });
    const { rerender, container } = render(<ScrolledApp open={false} />);
    const shell = container.firstElementChild as HTMLElement;
    rerender(<ScrolledApp open />);
    expect(shell.style.top).toBe("-420px");
    rerender(<ScrolledApp open={false} />);
    expect(scrollTo).toHaveBeenLastCalledWith(0, 420);
    scrollTo.mockRestore();
    scrollY_.mockRestore();
  });

  it("renders inside its theme scope from its first render", () => {
    // Opened straight onto the page: the scope's element is not yet set on
    // the first render. The page never mounts in the body and moves.
    const mounts: Array<boolean> = [];
    render(
      <ThemeScope theme="dark">
        <StackPage label="Harbor Lights">
          <MountProbe mounts={mounts} />
        </StackPage>
      </ThemeScope>,
    );
    expect(mounts).toEqual([true]);
    const page = screen.getByRole("main", { name: "Harbor Lights" });
    expect(page.closest("[data-theme]")).not.toBeNull();
    expect(document.activeElement).toBe(page);
  });

  it("covers the shell from inside a theme scope, beside the shell, in the scope's theme", () => {
    // The scope is inside the shell, which the page pins: rendered in the
    // scope, the page would be pinned and hidden with it.
    const { rerender, container } = render(<ScopedApp open={false} />);
    const shell = container.firstElementChild as HTMLElement;
    rerender(<ScopedApp open />);
    const page = screen.getByRole("main", { name: "Harbor Lights" });
    expect(shell.inert).toBe(true);
    expect(shell.contains(page)).toBe(false);
    expect(page.parentElement).toBe(shell.parentElement);
    expect(page.getAttribute("data-theme")).toBe("dark");
    expect(document.activeElement).toBe(page);
    rerender(<ScopedApp open={false} />);
    expect(shell.inert).toBe(false);
  });

  it("renders where it is outside a full-height shell, with nothing to cover", () => {
    const { container } = render(
      <div>
        <StackPage label="Harbor Lights">
          <h1>Harbor Lights</h1>
        </StackPage>
      </div>,
    );
    const page = screen.getByRole("main", { name: "Harbor Lights" });
    expect(container.firstElementChild?.contains(page)).toBe(true);
    expect(page.hasAttribute("data-theme")).toBe(false);
  });
});

describe("startNavigation", () => {
  const document_: { startViewTransition?: unknown } = document;
  afterEach(() => {
    delete document_.startViewTransition;
  });

  it("changes the page at once without the View Transitions API", async () => {
    const update = vi.fn();
    await startNavigation("push", update);
    expect(update).toHaveBeenCalledOnce();
  });

  it.each(["AbortError", "TimeoutError"])(
    "finishes navigation when ready rejects with %s",
    async (reason) => {
      document_.startViewTransition = ({
        update,
      }: {
        update: () => Promise<void>;
      }) => ({
        ready: Promise.reject(new DOMException("Animation skipped", reason)),
        finished: update(),
        skipTransition: () => {},
      });
      const update = vi.fn();
      await startNavigation("push", update);
      expect(update).toHaveBeenCalledOnce();
      expect(document.documentElement.dataset.ivyNavigation).toBeUndefined();
    },
  );

  it("slides with the direction's type, and not after a swipe the browser drew", async () => {
    const start = vi.fn(
      (options: { update: () => Promise<void>; types: Array<string> }) => {
        const finished = options.update();
        return { ready: Promise.resolve(), finished, skipTransition: () => {} };
      },
    );
    document_.startViewTransition = start;
    const update = vi.fn();
    await startNavigation("pop", update);
    expect(start.mock.calls[0]?.[0].types).toEqual([navigationTypes.pop]);
    expect(update).toHaveBeenCalledOnce();
    expect(document.documentElement.dataset.ivyNavigation).toBeUndefined();
    const swiped = Object.assign(new Event("popstate"), {
      hasUAVisualTransition: true,
    });
    await startNavigation("pop", update, { event: swiped });
    expect(start).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledTimes(2);
  });
  it("cross-fades instead of sliding while it carries an element", async () => {
    const root = document.documentElement;
    let carrying: string | undefined;
    const start = vi.fn(
      (options: { update: () => Promise<void>; types: Array<string> }) => {
        carrying = root.dataset.ivyCarry;
        const finished = options.update();
        return { ready: Promise.resolve(), finished, skipTransition: () => {} };
      },
    );
    document_.startViewTransition = start;
    const card = document.createElement("img");
    document.body.append(card);
    await startNavigation("push", () => {}, {
      carry: { from: card, to: () => null },
    });
    expect(start.mock.calls[0]?.[0].types).toEqual([
      navigationTypes.push,
      carryType,
    ]);
    expect(carrying).toBe("");
    expect(root.dataset.ivyCarry).toBeUndefined();
    // With nothing to carry from, the step slides as usual.
    await startNavigation("push", () => {}, {
      carry: { from: null, to: () => null },
    });
    expect(start.mock.calls[1]?.[0].types).toEqual([navigationTypes.push]);
    card.remove();
  });

  it("commits inside the call when asked to, for a page that needs the tap", () => {
    const start = vi.fn();
    document_.startViewTransition = start;
    const handle = createRef<{ open: () => void }>();
    render(<SearchPage handle={handle} />);
    let field: HTMLElement | null = null;
    act(() => {
      void startNavigation("push", () => handle.current?.open(), {
        immediate: true,
      });
      // Still inside the tap: the field is there to focus.
      field = screen.queryByRole("textbox", { name: "Search runs" });
    });
    expect(field).not.toBeNull();
    expect(start).not.toHaveBeenCalled();
  });
});

describe("useScrollMemory", () => {
  it("returns each key to where it was left", () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    Object.defineProperty(document.documentElement, "scrollHeight", {
      value: 5000,
      configurable: true,
    });
    const { rerender } = render(<MemoryTab name="overview" />);
    expect(scrollTo).not.toHaveBeenCalled();
    Object.defineProperty(window, "scrollY", {
      value: 640,
      configurable: true,
    });
    fireEvent.scroll(window);
    rerender(<MemoryTab name="projects" />);
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
    rerender(<MemoryTab name="overview" />);
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 640 });
    scrollTo.mockRestore();
  });
});

describe("PullStretch", () => {
  it("grows its artwork from its bottom edge by the pull past the top", () => {
    render(
      <PullStretch>
        <img alt="" />
      </PullStretch>,
    );
    const box = document.querySelector("img")?.parentElement as HTMLElement;
    Object.defineProperty(box, "offsetHeight", { value: 200 });
    Object.defineProperty(window, "scrollY", {
      value: -50,
      configurable: true,
    });
    fireEvent.scroll(window);
    expect(box.style.transform).toBe("scale(1.25)");
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
    fireEvent.scroll(window);
    expect(box.style.transform).toBe("");
  });
});

describe("installed app", () => {
  it("tells an installed app from a browser tab", () => {
    expect(isInstalledApp()).toBe(false);
    Object.defineProperty(navigator, "standalone", {
      value: true,
      configurable: true,
    });
    expect(isInstalledApp()).toBe(true);
    Object.defineProperty(navigator, "standalone", {
      value: undefined,
      configurable: true,
    });
  });

  it("keeps the theme color the canvas's", async () => {
    render(<ThemedCanvas />);
    await waitFor(() =>
      expect(
        document.head
          .querySelector('meta[name="theme-color"]')
          ?.getAttribute("content"),
        // oxlint-disable-next-line ivy/color-literal -- the test compares the computed color the browser reports
      ).toBe("rgb(14, 17, 22)"),
    );
  });
});

describe("Rail", () => {
  it("is a named list with an item per child", () => {
    render(
      <Rail label="Recently added">
        <div key="a">One</div>
        <div key="b">Two</div>
        <div key="c">Three</div>
      </Rail>,
    );
    const list = screen.getByRole("list", { name: "Recently added" });
    expect(list.querySelectorAll("li").length).toBe(3);
  });

  it("shows no paging buttons when nothing overflows", () => {
    const { container } = render(
      <Rail label="Recently added">
        <div>One</div>
      </Rail>,
    );
    expect(container.querySelectorAll("button").length).toBe(0);
  });
});

/** Makes every element measure `width` wide, as a SplitView reads it. */
function containerWidth(width: number) {
  return vi
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockReturnValue({
      width,
      height: 600,
      top: 0,
      left: 0,
      right: width,
      bottom: 600,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
}

function Inbox({ stacked = false }: { stacked?: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <SplitView
      listLabel="Messages"
      detailLabel="Message"
      collapsible
      detailOpen={open !== null}
      onBack={() => setOpen(null)}
      stackBelow={stacked ? 2000 : 640}
      list={
        <ul>
          {["Quarterly plan", "Offsite agenda"].map((subject) => (
            <li key={subject}>
              <button type="button" onClick={() => setOpen(subject)}>
                {subject}
              </button>
            </li>
          ))}
        </ul>
      }
      detail={<h2>{open ?? "Nothing open"}</h2>}
    />
  );
}

describe("SplitView", () => {
  // A page rendered on a server hydrates with the default width, which is
  // all the server knows, then takes the width the browser stored.
  it("hydrates with the default width, then takes the stored one", async () => {
    containerWidth(1000);
    const node = (
      <SplitView storageKey="test-split" list="Files" detail="Preview" />
    );
    const unstored = renderToString(node);
    window.localStorage.setItem("test-split", JSON.stringify({ size: 400 }));
    onTestFinished(() => window.localStorage.removeItem("test-split"));
    const html = renderToString(node);
    expect(html).toBe(unstored);
    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.append(container);
    const errors = await hydrate(container, node);
    expect(errors).toEqual([]);
    expect(
      within(container).getByRole("separator").getAttribute("aria-valuenow"),
    ).toBe("40");
  });

  // A server cannot measure the view, so it draws the splitter and the back
  // button both, and a container query stacks the view on a phone. Once
  // measured, the view keeps only the parts of the layout that fits.
  it("draws both layouts on a server, then keeps the one that fits", async () => {
    containerWidth(390);
    const node = (
      <SplitView detailOpen onBack={vi.fn()} list="Files" detail="Preview" />
    );
    const container = document.createElement("div");
    container.innerHTML = renderToString(node);
    document.body.append(container);
    const view = within(container);
    expect(view.getByRole("separator")).toBeTruthy();
    expect(view.getByRole("button", { name: "Back" })).toBeTruthy();
    expect(view.getByRole("region", { name: "List" }).hidden).toBe(false);
    const errors = await hydrate(container, node);
    expect(errors).toEqual([]);
    expect(view.queryByRole("separator")).toBeNull();
    expect(view.getByRole("button", { name: "Back" })).toBeTruthy();
    expect(container.querySelector("section")?.hidden).toBe(true);
  });

  it("starts from the stored width when it mounts in the browser", () => {
    containerWidth(1000);
    window.localStorage.setItem(
      "test-split",
      JSON.stringify({ size: 300, collapsed: false }),
    );
    onTestFinished(() => window.localStorage.removeItem("test-split"));
    render(<SplitView storageKey="test-split" list="Files" detail="Preview" />);
    const splitter = screen.getByRole("separator");
    expect(splitter.getAttribute("aria-valuenow")).toBe("30");
    fireEvent.keyDown(splitter, { key: "ArrowRight" });
    expect(window.localStorage.getItem("test-split")).toBe(
      JSON.stringify({ size: 316, collapsed: false }),
    );
  });

  it("lets the list occupy a closed detail without losing focus or the chosen width", () => {
    containerWidth(1000);
    const view = (open: boolean) => (
      <SplitView
        hideDetailWhenClosed
        detailOpen={open}
        list={<Button>Inspect</Button>}
        detail={<Button>Dismiss</Button>}
      />
    );
    const { rerender } = render(view(false));
    expect(screen.queryByRole("separator")).toBeNull();
    expect(screen.queryByRole("region", { name: "Details" })).toBeNull();
    const opener = screen.getByRole("button", { name: "Inspect" });
    opener.focus();
    fireEvent.click(opener);
    rerender(view(true));
    const splitter = screen.getByRole("separator");
    fireEvent.keyDown(splitter, { key: "ArrowRight" });
    const size = splitter.getAttribute("aria-valuenow");
    screen.getByRole("button", { name: "Dismiss" }).focus();
    rerender(view(false));
    expect(document.activeElement).toBe(opener);
    expect(screen.queryByRole("separator")).toBeNull();
    rerender(view(true));
    expect(screen.getByRole("separator").getAttribute("aria-valuenow")).toBe(
      size,
    );
  });
  it("returns focus to the list when a detail opened without a row", () => {
    containerWidth(1000);
    const view = (open: boolean) => (
      <SplitView
        hideDetailWhenClosed
        detailOpen={open}
        list="Files"
        detail={<Button>Dismiss</Button>}
      />
    );
    const { rerender } = render(view(true));
    screen.getByRole("button", { name: "Dismiss" }).focus();
    rerender(view(false));
    expect(document.activeElement).toBe(
      screen.getByRole("region", { name: "List" }),
    );
  });

  it("keeps the list reachable when both a collapsed list and a closed detail were requested", () => {
    containerWidth(1000);
    render(
      <SplitView
        list="Rows"
        detail="Details"
        detailOpen={false}
        hideDetailWhenClosed
        collapsible
        defaultCollapsed
      />,
    );
    expect(screen.getByRole("region", { name: "List" }).textContent).toBe(
      "Rows",
    );
  });

  afterEach(() => vi.restoreAllMocks());

  it("puts a focusable splitter between the panes, sized in percent", () => {
    containerWidth(1000);
    render(<Inbox />);
    const splitter = screen.getByRole("separator", { name: "Resize list" });
    expect(splitter.tabIndex).toBe(0);
    expect(splitter.getAttribute("aria-orientation")).toBe("vertical");
    expect(splitter.getAttribute("aria-valuenow")).toBe("32");
    expect(splitter.getAttribute("aria-valuemin")).toBe("0");
    expect(splitter.getAttribute("aria-valuemax")).toBe("56");
    const list = screen.getByRole("region", { name: "Messages" });
    expect(splitter.getAttribute("aria-controls")).toBe(list.id);
  });

  it("moves with the arrow keys, Home and End, and folds with Enter", () => {
    containerWidth(1000);
    render(<Inbox />);
    const splitter = screen.getByRole("separator");
    fireEvent.keyDown(splitter, { key: "ArrowRight" });
    expect(splitter.getAttribute("aria-valuenow")).toBe("34");
    fireEvent.keyDown(splitter, { key: "ArrowLeft", shiftKey: true });
    expect(splitter.getAttribute("aria-valuenow")).toBe("27");
    fireEvent.keyDown(splitter, { key: "End" });
    expect(splitter.getAttribute("aria-valuenow")).toBe("56");
    fireEvent.keyDown(splitter, { key: "Enter" });
    expect(splitter.getAttribute("aria-valuenow")).toBe("0");
    expect(screen.queryByRole("region", { name: "Messages" })).toBeNull();
    fireEvent.keyDown(splitter, { key: "Enter" });
    expect(screen.getByRole("region", { name: "Messages" })).toBeTruthy();
  });

  it("follows a drag, and folds when dragged past half the minimum", () => {
    containerWidth(1000);
    render(<Inbox />);
    const splitter = screen.getByRole("separator");
    splitter.setPointerCapture = () => {};
    fireEvent.pointerDown(splitter, { button: 0, clientX: 320, pointerId: 1 });
    fireEvent.pointerMove(splitter, { clientX: 400, pointerId: 1 });
    expect(splitter.getAttribute("aria-valuenow")).toBe("40");
    fireEvent.pointerMove(splitter, { clientX: 100, pointerId: 1 });
    expect(splitter.getAttribute("aria-valuenow")).toBe("0");
    fireEvent.pointerUp(splitter, { pointerId: 1 });
  });

  it.each([
    ["B", "C"],
    ["C", "B"],
    ["A", "Items"],
  ])(
    "returns to a surviving row or heading after removing %s",
    async (chosen, expected) => {
      containerWidth(390);
      const list = chosen === "A" ? ["A"] : ["A", "B", "C"];
      const view = (open: boolean, items: Array<string>) => (
        <SplitView
          listLabel="Records"
          detailLabel="Details"
          detailOpen={open}
          list={
            <>
              <h2>Items</h2>
              <ul>
                {items.map((item) => (
                  <li key={item}>
                    <button type="button">{item}</button>
                  </li>
                ))}
              </ul>
            </>
          }
          detail={<p>Detail</p>}
        />
      );
      const { rerender } = render(view(false, list));
      const opener = screen.getByRole("button", { name: chosen });
      opener.focus();
      fireEvent.click(opener);
      rerender(view(true, list));
      await screen.findByRole("region", { name: "Details" });
      rerender(
        view(
          false,
          list.filter((item) => item !== chosen),
        ),
      );
      expect(document.activeElement).toBe(screen.getByText(expected));
    },
  );

  // Chrome stops a scroll at any box with overscroll-behavior set, even one
  // with nothing to scroll, so a pane holds the page still only while it
  // scrolls on its own.
  it("stops a scroll at a pane only while the pane overflows", () => {
    containerWidth(1000);
    const observers: Array<() => void> = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          observers.push(callback);
        }
        observe() {}
        disconnect() {}
      },
    );
    let tall = false;
    const height = vi
      .spyOn(HTMLElement.prototype, "scrollHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        return tall && this.getAttribute("aria-label") === "List" ? 1000 : 0;
      });
    const client = vi
      .spyOn(HTMLElement.prototype, "clientHeight", "get")
      .mockReturnValue(600);
    onTestFinished(() => {
      height.mockRestore();
      client.mockRestore();
      vi.unstubAllGlobals();
    });
    render(<SplitView list="Files" detail="Preview" />);
    const list = screen.getByRole("region", { name: "List" });
    const detail = screen.getByRole("region", { name: "Details" });
    const fits = { list: list.className, detail: detail.className };
    tall = true;
    act(() => observers.forEach((measure) => measure()));
    expect(list.className).not.toBe(fits.list);
    expect(detail.className).toBe(fits.detail);
    tall = false;
    act(() => observers.forEach((measure) => measure()));
    expect(list.className).toBe(fits.list);
  });

  it("keeps the gap out of the detail's room", () => {
    containerWidth(1000);
    const { rerender } = render(
      <SplitView maxSize={900} list="Files" detail="Preview" />,
    );
    const splitter = screen.getByRole("separator");
    expect(splitter.getAttribute("aria-valuemax")).toBe("68");
    rerender(
      <SplitView maxSize={900} gap={24} list="Files" detail="Preview" />,
    );
    expect(splitter.getAttribute("aria-valuemax")).toBe("66");
  });

  it("stacks in a narrow container: the list, then the detail with Back", async () => {
    containerWidth(390);
    render(<Inbox stacked />);
    expect(screen.queryByRole("separator")).toBeNull();
    expect(screen.queryByRole("region", { name: "Message" })).toBeNull();
    const opener = screen.getByRole("button", { name: "Offsite agenda" });
    opener.focus();
    fireEvent.click(opener);
    const detail = await screen.findByRole("region", { name: "Message" });
    expect(screen.queryByRole("region", { name: "Messages" })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(detail));
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    await screen.findByRole("region", { name: "Messages" });
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Offsite agenda" }),
      ),
    );
  });
});

const classesOf = (style: stylex.StyleXStyles) =>
  stylex.props(style).className?.split(" ") ?? [];

// The fade a sideways row draws at an end with more beyond it. StyleX names
// a class for its property and value, so the same declaration here gives the
// same class.
const rowFades = stylex.create({
  right: { maskImage: "linear-gradient(to left, transparent, black 32px)" },
});

/** Hydrates server HTML, collecting what React reports. */
async function hydrate(container: HTMLElement, node: ReactElement) {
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
  return errors;
}
