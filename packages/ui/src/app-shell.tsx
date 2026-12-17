"use client";

import * as stylex from "@stylexjs/stylex";
import {
  cloneElement,
  Fragment,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type {
  HTMLAttributes,
  ReactElement,
  ReactNode,
  Ref,
  RefObject,
} from "react";

import { Badge } from "./badge.tsx";
import { IconButton } from "./button.tsx";
import { focus } from "./focus.ts";
import { iconMenu, iconPanelLeft } from "./icon-set.ts";
import { renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { useInstalledZoomLock, useThemeColor } from "./installed.ts";
import { useRenderLink } from "./link.tsx";
import type { RenderLink } from "./link.tsx";
import { media } from "./media.stylex.ts";
import { onDemand, useHintStandIn, useOnDemand } from "./on-demand.ts";
import { ScrollArea } from "./scroll-area.tsx";
import { useScrollRow } from "./scroll-row.ts";
import { createLayerStack, LayerStackContext } from "./stack-page.tsx";
import { TabBar } from "./tab-bar.tsx";
import { color, radius, size, text } from "./tokens.stylex.ts";
import { useControlled } from "./use-controlled.ts";
import { visuallyHidden } from "./visually-hidden.ts";

// The frame around every screen: the brand, the navigation, the app's own
// actions such as search, the app switcher and the account menu, and the
// page. Navigation runs across the top
// or down a sidebar. Below a breakpoint of the shell's own width, not the
// window's, it moves into a sheet behind a menu button, or into a tab bar
// floating at the bottom, so a shell embedded in a narrow panel behaves like
// one on a phone. A shell that fills the screen also owns the document's
// phone behavior: the strip under the status bar, the theme color, zoom in
// the installed app, and pages pushed over it. See decision 0017.

export interface NavItem {
  label: string;
  href: string;
  /**
   * A 16px icon: an icon from the set, or an element. In the sidebar's
   * icon rail an item without one shows the first letter of its label.
   */
  icon?: IconSlot | undefined;
  /** A number after the label, such as unread items. */
  count?: ReactNode;
  /** The page being shown. Sets `aria-current="page"`. */
  current?: boolean;
  /**
   * In the phone tab bar, set apart from the others as its own round
   * button, for the destination reached for most, such as Search. Its
   * label is then spoken but not shown. Elsewhere it is an item like any
   * other.
   */
  apart?: boolean;
}

/**
 * A group of destinations under an optional heading. The sidebar and the
 * phone's sheet set each section apart under its heading; the header's bar
 * and the tab bar run the sections together in one row. The sidebar's icon
 * rail sets sections apart with a rule.
 */
export interface NavSection {
  /**
   * A heading above the section, in the sidebar only. In the icon rail it
   * is read but not shown.
   */
  label?: string;
  items: ReadonlyArray<NavItem>;
}

export type Navigation = ReadonlyArray<NavItem> | ReadonlyArray<NavSection>;

const isSectioned = (nav: Navigation): nav is ReadonlyArray<NavSection> => {
  const first = nav[0];
  return first !== undefined && "items" in first;
};

const sectionsOf = (nav: Navigation): ReadonlyArray<NavSection> =>
  isSectioned(nav) ? nav : [{ items: nav }];

/**
 * An app's own mark and name, which the shell draws as one link home: the
 * mark and the name in a bar, the mark alone in a phone's plain header, the
 * name still the link's name there. Pass it as AppShell's `brand` to let the
 * shell lay the brand out.
 */
export interface ShellBrand {
  /**
   * The app's mark: its own artwork, such as an `<img>` or an `<svg>`, at
   * the size it is drawn, 24 to 32px.
   */
  mark: ReactNode;
  /** The app's name, beside the mark. */
  name: string;
  /**
   * Where the brand leads.
   * @default "/"
   */
  href?: string;
}

const isShellBrand = (brand: ReactNode | ShellBrand): brand is ShellBrand =>
  typeof brand === "object" &&
  brand !== null &&
  !isValidElement(brand) &&
  "mark" in brand &&
  "name" in brand;

export type { RenderLink };

export interface AppShellProps {
  /**
   * The app's mark and name, as a link home: a `ShellBrand`, which the
   * shell lays out (the mark alone in a phone's plain header), or any
   * element the app lays out itself.
   */
  brand: ReactNode | ShellBrand;
  nav: Navigation;
  /**
   * The app's top-level areas, with a sidebar: links in the top bar, each
   * to an area whose own pages `nav` lists in the sidebar, as a manual's
   * guides stand apart from its reference. Mark the area holding the page
   * being shown `current`. On a narrow shell they head the sheet, above the
   * area's pages.
   */
  areas?: ReadonlyArray<NavItem>;
  /**
   * Names the areas' navigation landmark.
   * @default "Sections"
   */
  areasLabel?: string;
  /**
   * A named arrangement of the navigation, which sets the defaults of
   * `layout`, `phoneNav` and `phoneHeader`. `app` is for an app used mostly
   * on a phone with a few destinations: navigation in the top bar on a wide
   * shell, a tab bar floating at the bottom on a phone, and the plain phone
   * header. `workspace` is for an app with many destinations and dense
   * data: a sidebar on a wide shell, a sheet behind a menu button on a
   * phone, and the bar phone header. Any of the three props given as well
   * wins over the presentation. Without it the shell takes `header`,
   * `sheet` and `bar`.
   */
  presentation?: "app" | "workspace";
  /**
   * `header` puts navigation in the top bar; `sidebar` in a column.
   * @default "header", or "sidebar" with the `workspace` presentation
   */
  layout?: "header" | "sidebar";
  /**
   * The app's own tools at the end of the top bar, such as search,
   * notifications or downloads. The shell draws `switcher` and `account`
   * after them.
   */
  actions?: ReactNode;
  /**
   * The menu for moving between sibling apps, an AppSwitcher. The shell
   * draws it at the end of the top bar, after `actions` and before
   * `account`, in every layout and in a phone's plain header too.
   */
  switcher?: ReactNode;
  /**
   * The signed-in person's menu, an AccountMenu. The shell draws it last in
   * the top bar, after `actions` and `switcher`, in every layout and in a
   * phone's plain header too.
   */
  account?: ReactNode;
  /**
   * The bottom of the sidebar, such as the account or a plan notice. The
   * icon rail leaves it out.
   */
  sidebarFooter?: ReactNode;
  /**
   * Puts a button at the foot of the sidebar that folds it into a rail of
   * icons and back. The rail names each item in a tooltip, and its labels
   * stay with screen readers. A narrow shell keeps its sheet or tab bar.
   * @default false
   */
  collapsible?: boolean;
  /**
   * Whether the sidebar is folded into its icon rail, for an app that
   * keeps the choice, such as in local storage. With `collapsible` off the
   * app folds it with its own control.
   */
  collapsed?: boolean;
  /** @default false */
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /**
   * Names the navigation landmark.
   * @default "Main"
   */
  navLabel?: string;
  /**
   * Draws the shell's links. Defaults to the nearest LinkProvider's, else a
   * plain `<a>`.
   */
  renderLink?: RenderLink;
  /**
   * Where navigation goes on a narrow shell: `sheet` behind a menu button,
   * or `tabs` in a glass bar floating at the bottom, for an app used mostly
   * on a phone with three to five destinations. With `tabs` the header
   * scrolls away on a phone, as the tab bar holds the navigation.
   * @default "sheet", or "tabs" with the `app` presentation
   */
  phoneNav?: "sheet" | "tabs";
  /**
   * The header on a narrow shell. `bar` is the same bar as on a wide one.
   * `plain` has no bar: the brand's mark at the start and the actions at the
   * end, on the canvas under the status bar, scrolling away with the page above
   * its own large title, as an app's own home screen does on a phone. A wide
   * shell keeps its bar either way.
   * @default "bar", or "plain" with the `app` presentation
   */
  phoneHeader?: "bar" | "plain";
  /**
   * Fills the viewport's height and owns the document: the blurred strip
   * under an installed app's status bar, the `theme-color`, no zoom in the
   * installed app, and StackPages pushed over it. Off for a shell inside a
   * page, which leaves all of that to the page.
   * @default true
   */
  fullHeight?: boolean;
  xstyle?: stylex.StyleXStyles;
  children: ReactNode;
}

/**
 * The narrow shell's navigation sheet, loaded once the page is idle or on
 * the menu button's first press or focus: most visits never open it, and it
 * holds Base UI's drawer.
 */
const shellSheet = onDemand(() => import("./shell-sheet.tsx"));

/**
 * The tooltips that name the rail's items and its fold toggle, loaded once
 * the page is idle or on the first hover or focus of one: they hold Base
 * UI's tooltip, which most visits never show.
 */
const railTooltip = onDemand(() => import("./rail-tooltip.tsx"));

/** The props RailTip sets on the element it names. */
type RailTriggerProps = HTMLAttributes<HTMLElement> & {
  ref?: Ref<HTMLElement>;
  "data-base-ui-tooltip-trigger"?: string;
};

/**
 * A tooltip at the inline end of `children`, a rail item or the fold toggle.
 * Until its module has loaded, `children` stands in for the tooltip's
 * trigger with the trigger's markup, and a hover or keyboard focus on it is
 * handed to the trigger once it is in place.
 */
function RailTip({
  content,
  children,
}: {
  content: ReactNode;
  children: ReactElement<RailTriggerProps>;
}) {
  const id = useId();
  const tip = useHintStandIn(railTooltip);
  if (tip.module === undefined) {
    return cloneElement(children, {
      id,
      "data-base-ui-tooltip-trigger": "",
      ...tip.standIn,
    });
  }
  const { RailTooltip } = tip.module;
  return (
    <RailTooltip content={content}>
      {cloneElement(children, { ref: tip.trigger })}
    </RailTooltip>
  );
}

type Presentation = Required<
  Pick<AppShellProps, "layout" | "phoneNav" | "phoneHeader">
>;

// What each presentation sets, and the shell's defaults without one.
const presentations: Readonly<
  Record<NonNullable<AppShellProps["presentation"]> | "default", Presentation>
> = {
  default: { layout: "header", phoneNav: "sheet", phoneHeader: "bar" },
  app: { layout: "header", phoneNav: "tabs", phoneHeader: "plain" },
  workspace: { layout: "sidebar", phoneNav: "sheet", phoneHeader: "bar" },
};

export function AppShell({
  brand,
  nav,
  areas,
  areasLabel = "Sections",
  presentation,
  layout = presentations[presentation ?? "default"].layout,
  actions,
  switcher,
  account,
  sidebarFooter,
  collapsible = false,
  collapsed: ownCollapsed,
  defaultCollapsed = false,
  onCollapsedChange,
  navLabel = "Main",
  renderLink: ownRenderLink,
  phoneNav = presentations[presentation ?? "default"].phoneNav,
  phoneHeader = presentations[presentation ?? "default"].phoneHeader,
  fullHeight = true,
  xstyle,
  children,
}: AppShellProps) {
  const renderLink = useRenderLink(ownRenderLink);
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useControlled(
    ownCollapsed,
    defaultCollapsed,
  );
  const sidebar = layout === "sidebar";
  const rail = sidebar && collapsed;
  const tabs = phoneNav === "tabs";
  const plain = phoneHeader === "plain";
  const topped = sidebar && areas !== undefined;
  const inBar = sidebar
    ? areas
    : sectionsOf(nav).flatMap((section) => section.items);
  const drawBrand = (where: "bar" | "aside" | "rail") =>
    isShellBrand(brand) ? (
      renderLink({
        href: brand.href ?? "/",
        ...stylex.props(s.brandLink, focus.ring),
        children: (
          <>
            <span aria-hidden="true" {...stylex.props(s.brandMark)}>
              {brand.mark}
            </span>
            <span
              {...stylex.props(
                where === "bar" &&
                  plain &&
                  (sidebar ? s.brandNamePlainSidebar : s.brandNamePlain),
                where === "rail" && visuallyHidden.text,
              )}
            >
              {brand.name}
            </span>
          </>
        ),
      })
    ) : where === "rail" ? (
      // An element the app lays out itself is cut to the rail's width.
      <div {...stylex.props(s.railBrandClip)}>{brand}</div>
    ) : (
      brand
    );
  const toggleRail = () => {
    setCollapsed(!collapsed);
    onCollapsedChange?.(!collapsed);
  };
  const railLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";
  const frame = useRef<HTMLDivElement>(null);
  // How many pages are pushed over the shell. While one is, the shell is
  // pinned beneath it and its tab bar leaves with it.
  const [depth, setDepth] = useState(0);
  // oxlint-disable-next-line react/preserve-manual-memoization -- the stack is made once, and only its getter touches the ref
  const stack = useMemo(
    // oxlint-disable-next-line react/refs -- the getter reads the frame when a page is pushed, after commit, never during render
    () => createLayerStack(() => frame.current, setDepth),
    [],
  );
  // A page pushed in the same commit as the shell's first frame ran its
  // effects before the shell's element was attached.
  useLayoutEffect(() => stack.settle());
  useInstalledZoomLock(fullHeight);
  useThemeColor(frame, fullHeight);
  const statusBar = useFreshStatusBar(fullHeight);
  // The bar's navigation scrolls sideways where it does not fit beside the
  // actions, as a row of chips does: a mouse drags it as a finger swipes it,
  // each end fades while there is more beyond it, and the current
  // destination is kept in view.
  const barNav = useScrollRow<HTMLElement>(
    inBar !== undefined,
    inBar?.find((item) => item.current)?.href ?? "",
  );
  const sidebarViewport = useCurrentInView(nav);
  const top = useTopHeight(frame, topped);

  // The menu button is drawn here, with the attributes a sheet's trigger
  // has, and the sheet beside it once its module has loaded, so the button
  // is the same element throughout. A press before then opens the sheet as
  // soon as it arrives.
  const sheet = useOnDemand(shellSheet, !tabs);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const menuTriggerId = useId();
  const [sheetId, setSheetId] = useState<string>();
  // The sheet's navigation, as it opens: its current page brought into
  // view, and the sheet named as what the button controls.
  const sheetNav = useCallback((nav: HTMLElement | null) => {
    if (nav !== null) {
      revealCurrent(nav);
      setSheetId(nav.closest('[role="dialog"]')?.id || undefined);
    }
  }, []);
  const SheetModule = sheet.module;
  const menuButton = (
    <>
      <IconButton
        ref={menuTrigger}
        data-base-ui-click-trigger=""
        id={menuTriggerId}
        aria-haspopup="dialog"
        aria-expanded={open}
        {...(open ? { "aria-controls": sheetId, "data-popup-open": "" } : {})}
        label="Open navigation"
        xstyle={[s.menuButton, sidebar && s.menuButtonSidebar]}
        icon={iconMenu}
        onPointerDown={sheet.prepare}
        onFocus={sheet.prepare}
        onClick={() => {
          sheet.prepare();
          setOpen(true);
        }}
      />
      {SheetModule !== undefined && (
        <SheetModule.ShellSheet
          trigger={menuTrigger}
          open={open}
          onOpenChange={setOpen}
          title={navLabel}
        >
          <div {...stylex.props(s.sheetBrand)}>{drawBrand("aside")}</div>
          {sidebar && areas !== undefined && (
            <nav aria-label={areasLabel} {...stylex.props(s.sheetAreas)}>
              <NavList
                nav={areas}
                vertical
                area
                renderLink={renderLink}
                onNavigate={() => setOpen(false)}
              />
            </nav>
          )}
          <nav aria-label={navLabel} ref={sheetNav}>
            <NavList
              nav={nav}
              vertical
              renderLink={renderLink}
              onNavigate={() => setOpen(false)}
            />
          </nav>
          {sidebarFooter != null && (
            <div {...stylex.props(s.sheetFooter)}>{sidebarFooter}</div>
          )}
        </SheetModule.ShellSheet>
      )}
    </>
  );

  // With areas, the bar spans the shell above the sidebar: the brand and
  // the actions in one row, the areas as tabs in a row beneath, so the
  // sidebar's rule meets the bar's and crosses nothing.
  const bar = (
    <header
      ref={topped ? top : undefined}
      {...stylex.props(
        s.bar,
        sidebar && s.barWithSidebar,
        topped && s.barTopped,
        tabs && (sidebar ? s.barScrollsSidebar : s.barScrolls),
        plain && (sidebar ? s.barPlainSidebar : s.barPlain),
      )}
    >
      {!tabs && menuButton}
      <div
        {...stylex.props(s.barBrand, sidebar && !topped && s.barBrandSidebar)}
      >
        {drawBrand("bar")}
      </div>
      {!sidebar && (
        <nav
          ref={barNav.ref}
          aria-label={navLabel}
          {...barNav.handlers}
          {...stylex.props(s.barNav, barNav.fade)}
        >
          <NavList nav={nav} renderLink={renderLink} />
        </nav>
      )}
      {(actions != null || switcher != null || account != null) && (
        // The app's own tools, then where to go, then who is signed in: the
        // same order in every app.
        <div {...stylex.props(s.actions)}>
          {actions}
          {switcher}
          {account}
        </div>
      )}
      {topped && (
        <nav
          ref={barNav.ref}
          aria-label={areasLabel}
          {...barNav.handlers}
          {...stylex.props(s.barNav, s.barAreas, barNav.fade)}
        >
          <NavList nav={areas} area renderLink={renderLink} />
        </nav>
      )}
    </header>
  );

  return (
    <LayerStackContext value={fullHeight ? stack : null}>
      <div
        ref={frame}
        {...stylex.props(s.container, fullHeight && s.fullHeight, xstyle)}
      >
        {fullHeight && (
          <div
            ref={statusBar}
            aria-hidden="true"
            {...stylex.props(s.statusBar)}
          />
        )}
        {topped && bar}
        <div
          {...stylex.props(
            s.shell,
            sidebar && s.withSidebar,
            rail && s.withRail,
          )}
        >
          {sidebar && (
            // The sidebar is the navigation landmark, brand and footer
            // included, so everything in it sits in a landmark. An <aside>
            // around a <nav> would add a second, unnamed landmark around the
            // same links. The brand and the footer stay put; the links
            // scroll between them.
            <nav
              aria-label={navLabel}
              {...stylex.props(s.sidebar, topped && s.sidebarUnderTop)}
            >
              {!topped && (
                <div
                  {...stylex.props(s.sidebarBrand, rail && s.sidebarBrandRail)}
                >
                  {drawBrand(rail ? "rail" : "aside")}
                </div>
              )}
              <ScrollArea
                xstyle={s.sidebarScroll}
                viewportRef={sidebarViewport}
              >
                <div {...stylex.props(s.sidebarNav)}>
                  <NavList
                    nav={nav}
                    vertical
                    rail={rail}
                    renderLink={renderLink}
                  />
                </div>
              </ScrollArea>
              <RevealBeforeHydration />
              {collapsible && (
                // At the same place in the sidebar and the rail, so it stays
                // under the pointer as the sidebar folds.
                <div {...stylex.props(s.railToggle)}>
                  <RailTip content={railLabel}>
                    <IconButton
                      label={railLabel}
                      icon={iconPanelLeft}
                      onClick={toggleRail}
                    />
                  </RailTip>
                </div>
              )}
              {sidebarFooter != null && !rail && (
                <div {...stylex.props(s.sidebarFooter)}>{sidebarFooter}</div>
              )}
            </nav>
          )}
          <div {...stylex.props(s.column)}>
            {!topped && bar}
            <main
              {...stylex.props(
                s.main,
                tabs &&
                  fullHeight &&
                  (sidebar ? s.mainOverTabsSidebar : s.mainOverTabs),
              )}
            >
              {children}
            </main>
            {tabs && (
              <TabBar
                items={sectionsOf(nav).flatMap((section) => section.items)}
                label={navLabel}
                renderLink={renderLink}
                fixed={fullHeight}
                named={fullHeight && depth === 0}
                xstyle={sidebar ? s.tabsSidebar : s.tabs}
              />
            )}
          </div>
        </div>
      </div>
    </LayerStackContext>
  );
}

/**
 * After a step through history, iOS's swipe back above all, WebKit can leave
 * a fixed element's backdrop blur stale, or drop it, until the next scroll
 * repaints it: the page that covered it went away. Setting the blur a hair
 * different for a frame, then back, makes WebKit draw it again from what is
 * behind it now. It runs once the step has drawn, and again once iOS has
 * handed its swipe's snapshot over to the page.
 */
function useFreshStatusBar(enabled: boolean) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = strip.current;
    if (!enabled || !element) {
      return;
    }
    let frame = 0;
    let later: ReturnType<typeof setTimeout> | undefined;
    const redraw = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        element.style.setProperty(
          "backdrop-filter",
          "blur(19.5px) saturate(180%)",
        );
        element.style.setProperty(
          "-webkit-backdrop-filter",
          "blur(19.5px) saturate(180%)",
        );
        frame = requestAnimationFrame(() => {
          element.style.removeProperty("backdrop-filter");
          element.style.removeProperty("-webkit-backdrop-filter");
        });
      });
    };
    const stepped = () => {
      redraw();
      clearTimeout(later);
      later = setTimeout(redraw, 350);
    };
    addEventListener("popstate", stepped);
    addEventListener("pageshow", stepped);
    return () => {
      removeEventListener("popstate", stepped);
      removeEventListener("pageshow", stepped);
      cancelAnimationFrame(frame);
      clearTimeout(later);
    };
  }, [enabled]);
  return strip;
}

/**
 * Measures the bar that spans the shell, so the sidebar beneath it sticks
 * below it and fills the rest of the screen: `--ivy-shell-top` on the frame.
 */
function useTopHeight(
  frame: RefObject<HTMLDivElement | null>,
  enabled: boolean,
) {
  const top = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const bar = top.current;
    const box = frame.current;
    if (!enabled || bar === null || box === null) {
      return;
    }
    const measure = () =>
      box.style.setProperty(
        "--ivy-shell-top",
        `${bar.getBoundingClientRect().height}px`,
      );
    measure();
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      box.style.removeProperty("--ivy-shell-top");
    };
  }, [frame, enabled]);
  return top;
}

/**
 * Keeps the sidebar's current page in view: when the page changes, or the
 * sidebar first draws, a current link outside the sidebar's view is
 * scrolled to its middle. A link already in view stays where it is, so
 * choosing one never moves the list under the pointer.
 */
function useCurrentInView(nav: Navigation) {
  const viewport = useRef<HTMLDivElement>(null);
  const current = sectionsOf(nav)
    .flatMap((section) => section.items)
    .find((item) => item.current)?.href;
  useLayoutEffect(() => {
    const box = viewport.current;
    if (box !== null) {
      revealCurrent(box, box);
    }
  }, [current]);
  return viewport;
}

const noSubscription = () => () => {};

// The same as revealCurrent, as a script that runs where the server put it,
// right after the sidebar's links: the current link is in view from the
// first frame, before React hydrates, and revealCurrent then finds it there
// and moves nothing.
const revealScript = `(function(){var s=document.currentScript,r=s&&s.previousElementSibling,l=r&&r.querySelector('[aria-current="page"]');for(var b=l&&l.parentElement;b&&b!==r.parentElement;b=b.parentElement){var o=getComputedStyle(b).overflowY;if((o==="auto"||o==="scroll")&&b.scrollHeight>b.clientHeight){var x=b.getBoundingClientRect(),y=l.getBoundingClientRect();if(y.top<x.top||y.bottom>x.bottom)b.scrollTop+=y.top+y.height/2-(x.top+x.height/2);return}}})()`;

/**
 * Renders revealScript in a page rendered on a server, and on the client
 * only while it hydrates, so that its element matches; a script React adds
 * itself never runs.
 */
function RevealBeforeHydration() {
  const hydrating = useSyncExternalStore(
    noSubscription,
    () => false,
    () => true,
  );
  return hydrating ? (
    <script
      dangerouslySetInnerHTML={{ __html: revealScript }}
      suppressHydrationWarning
    />
  ) : null;
}

/**
 * Scrolls the current page's link within `within` to the middle of
 * `scroller`, or of the nearest box around it that scrolls, when any of the
 * link is out of view.
 */
function revealCurrent(within: Element, scroller?: HTMLElement) {
  const link = within.querySelector('[aria-current="page"]');
  const box = scroller ?? (link === null ? null : scrollerOf(link));
  if (link === null || box === null) {
    return;
  }
  const outer = box.getBoundingClientRect();
  const inner = link.getBoundingClientRect();
  if (inner.top >= outer.top && inner.bottom <= outer.bottom) {
    return;
  }
  box.scrollTop +=
    inner.top + inner.height / 2 - (outer.top + outer.height / 2);
}

/** The nearest box around `el` that scrolls vertically. */
function scrollerOf(el: Element): HTMLElement | null {
  for (let node = el.parentElement; node !== null; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      node.scrollHeight > node.clientHeight
    ) {
      return node;
    }
  }
  return null;
}

/**
 * The first letter of a label, which stands in the rail for an item with no
 * icon: unlike a dot, it tells the items apart, and as one letter it fits
 * the 16px an icon takes, so the rail's items line up.
 */
const initialOf = (label: string) =>
  (Array.from(label.trim())[0] ?? "").toLocaleUpperCase();

function NavList({
  nav,
  vertical = false,
  area = false,
  rail = false,
  renderLink,
  onNavigate,
}: {
  nav: Navigation;
  vertical?: boolean;
  /** Links to areas: the current one holds the page, rather than is it. */
  area?: boolean;
  /** The sidebar folded to its icons, each named in a tooltip. */
  rail?: boolean;
  renderLink: RenderLink;
  onNavigate?: () => void;
}) {
  const sections = sectionsOf(nav);
  const railLink = (item: NavItem) => {
    const element = renderLink({
      href: item.href,
      ...(item.current ? { "aria-current": "page" as const } : {}),
      ...stylex.props(
        s.item,
        s.itemRail,
        item.current && s.current,
        focus.ring,
      ),
      children: (
        <>
          <span aria-hidden="true" {...stylex.props(s.icon)}>
            {item.icon == null ? (
              <span {...stylex.props(s.initial)}>{initialOf(item.label)}</span>
            ) : (
              renderIcon(item.icon, "md")
            )}
          </span>
          <span {...stylex.props(visuallyHidden.text)}>{item.label}</span>
          {item.count != null && (
            <>
              <span aria-hidden="true" {...stylex.props(s.railDot)} />
              <span {...stylex.props(visuallyHidden.text)}> {item.count}</span>
            </>
          )}
        </>
      ),
    });
    return isValidElement<RailTriggerProps>(element) ? (
      <RailTip
        content={
          item.count == null ? (
            item.label
          ) : (
            <>
              {item.label}{" "}
              <span {...stylex.props(s.tipCount)}>{item.count}</span>
            </>
          )
        }
      >
        {element}
      </RailTip>
    ) : (
      element
    );
  };
  const link = (item: NavItem) =>
    rail
      ? railLink(item)
      : renderLink({
          href: item.href,
          ...(item.current
            ? { "aria-current": area ? ("true" as const) : ("page" as const) }
            : {}),
          ...(onNavigate === undefined ? {} : { onClick: onNavigate }),
          ...stylex.props(
            ...(area && !vertical
              ? [s.areaTab, item.current && s.areaTabCurrent]
              : [
                  s.item,
                  vertical ? s.itemVertical : s.itemHorizontal,
                  item.current && s.current,
                ]),
            focus.ring,
          ),
          children: (
            <>
              {item.icon != null && (
                <span aria-hidden="true" {...stylex.props(s.icon)}>
                  {renderIcon(item.icon, "md")}
                </span>
              )}
              <span {...stylex.props(s.label)}>{item.label}</span>
              {item.count != null && (
                <Badge size="sm" xstyle={s.count}>
                  {item.count}
                </Badge>
              )}
            </>
          ),
        });
  // The bar runs the sections together, each link a child of the row that
  // scrolls, so the row can find the current one and bring it into view.
  if (!vertical) {
    return sections
      .flatMap((section) => section.items)
      .map((item) => <Fragment key={item.href}>{link(item)}</Fragment>);
  }
  return (
    <div {...stylex.props(s.sections, rail && s.sectionsRail)}>
      {sections.map((section, i) => (
        <div
          // oxlint-disable-next-line react/no-array-index-key -- sections are static
          key={i}
          {...stylex.props(s.section, rail && i > 0 && s.sectionRail)}
        >
          {section.label !== undefined && (
            <span
              {...stylex.props(rail ? visuallyHidden.text : s.sectionLabel)}
            >
              {section.label}
            </span>
          )}
          {section.items.map((item) => (
            <span key={item.href} {...stylex.props(s.itemWrap)}>
              {link(item)}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

// The shell's width decides the layout: under 600px (or 860px with a
// sidebar) navigation moves into the sheet.
const wideHeader = "@container ivy-shell (min-width: 600px)";
const wideSidebar = "@container ivy-shell (min-width: 860px)";

// The height of a bar with areas where the sidebar shows: its top padding,
// a row of brand and actions as tall as the brand link or a control, the
// gap, the row of area tabs, and its rule. Actions taller than a control
// make it taller, which useTopHeight then measures.
const toppedBarHeight = `calc(8px + env(safe-area-inset-top) + max(32px, ${size.controlMd}) + 4px + max(40px, ${size.controlMd}) + 1px)`;

const s = stylex.create({
  container: {
    containerType: "inline-size",
    containerName: "ivy-shell",
    minWidth: 0,
    backgroundColor: color.surfaceCanvas,
    color: color.textPrimary,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
  },
  fullHeight: { minHeight: "100dvh" },
  shell: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    minHeight: "inherit",
  },
  withSidebar: {
    gridTemplateColumns: {
      default: "minmax(0, 1fr)",
      [wideSidebar]: "240px minmax(0, 1fr)",
    },
  },
  // The icon rail is as wide as its items and the sidebar's padding.
  withRail: {
    gridTemplateColumns: {
      default: "minmax(0, 1fr)",
      [wideSidebar]: "auto minmax(0, 1fr)",
    },
  },
  sidebar: {
    display: { default: "none", [wideSidebar]: "flex" },
    flexDirection: "column",
    position: "sticky",
    top: 0,
    alignSelf: "start",
    height: "100%",
    maxHeight: "100dvh",
    boxSizing: "border-box",
    borderInlineEndWidth: 1,
    borderInlineEndStyle: "solid",
    borderInlineEndColor: color.strokeSubtle,
    backgroundColor: color.surfaceSunken,
  },
  // Under a bar that spans the shell, the sidebar sticks below it.
  // useTopHeight measures the bar; until it has, the bar is taken to be as
  // tall as Ivy draws it, so the sidebar does not change height as the page
  // hydrates.
  sidebarUnderTop: {
    top: `var(--ivy-shell-top, ${toppedBarHeight})`,
    maxHeight: `calc(100dvh - var(--ivy-shell-top, ${toppedBarHeight}))`,
  },
  // The brand sits level with the top bar.
  sidebarBrand: {
    display: "flex",
    alignItems: "center",
    flexShrink: 0,
    minHeight: "calc(52px + env(safe-area-inset-top))",
    paddingTop: "env(safe-area-inset-top)",
    paddingInline: 20,
    boxSizing: "border-box",
  },
  // The mark alone, centered over the icons.
  sidebarBrandRail: { justifyContent: "center", paddingInline: 12 },
  railBrandClip: {
    maxWidth: { default: 32, [media.coarse]: 44 },
    overflow: "hidden",
  },
  // Lined up with the items above it, so it sits at the same place folded
  // and unfolded.
  railToggle: { flexShrink: 0, display: "flex", padding: 12, paddingTop: 0 },
  // The links scroll with Ivy's thin scrollbar, between brand and footer.
  sidebarScroll: { flexGrow: 1, minHeight: 0 },
  sidebarNav: { padding: 12 },
  sidebarFooter: {
    flexShrink: 0,
    paddingBlock: 12,
    paddingInline: 16,
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.strokeSubtle,
  },
  column: { display: "flex", flexDirection: "column", minWidth: 0 },
  bar: {
    position: "sticky",
    top: 0,
    zIndex: 10,
    display: "flex",
    alignItems: "center",
    gap: 12,
    // Clear of the status bar and the rounded corners when the installed
    // app draws under them; nothing extra in a browser tab.
    minHeight: "calc(52px + env(safe-area-inset-top))",
    paddingTop: "calc(8px + env(safe-area-inset-top))",
    paddingBottom: 8,
    paddingInlineStart: {
      default: "max(12px, env(safe-area-inset-left))",
      [wideHeader]: "max(16px, env(safe-area-inset-left))",
    },
    paddingInlineEnd: {
      default: "max(12px, env(safe-area-inset-right))",
      [wideHeader]: "max(16px, env(safe-area-inset-right))",
    },
    boxSizing: "border-box",
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
    backgroundColor: color.surfaceRaised,
  },
  barWithSidebar: { backgroundColor: color.surfaceCanvas },
  // With the tab bar holding the navigation, a phone's header scrolls away
  // with the page, leaving it the screen.
  barScrolls: { position: { default: "static", [wideHeader]: "sticky" } },
  barScrollsSidebar: {
    position: { default: "static", [wideSidebar]: "sticky" },
  },
  menuButton: {
    display: { default: "inline-grid", [wideHeader]: "none" },
    marginInlineStart: -4,
  },
  menuButtonSidebar: {
    display: { default: "inline-grid", [wideSidebar]: "none" },
  },
  // A narrow shell's plain header: no bar, no rule, on the canvas, and in
  // the page's flow, so it scrolls away. It clears the status bar by the
  // top inset and 24px more, and lines its ends up with a 16px gutter.
  barPlain: {
    position: { default: "static", [wideHeader]: "sticky" },
    minHeight: {
      default: "calc(76px + env(safe-area-inset-top))",
      [wideHeader]: "calc(52px + env(safe-area-inset-top))",
    },
    paddingTop: {
      default: "calc(24px + env(safe-area-inset-top))",
      [wideHeader]: "calc(8px + env(safe-area-inset-top))",
    },
    paddingInlineStart: {
      default: "max(16px, env(safe-area-inset-left))",
      [wideHeader]: "max(16px, env(safe-area-inset-left))",
    },
    paddingInlineEnd: {
      default: "max(16px, env(safe-area-inset-right))",
      [wideHeader]: "max(16px, env(safe-area-inset-right))",
    },
    borderBottomWidth: { default: 0, [wideHeader]: 1 },
    backgroundColor: {
      default: "transparent",
      [wideHeader]: color.surfaceRaised,
    },
  },
  barPlainSidebar: {
    position: { default: "static", [wideSidebar]: "sticky" },
    minHeight: {
      default: "calc(76px + env(safe-area-inset-top))",
      [wideSidebar]: "calc(52px + env(safe-area-inset-top))",
    },
    paddingTop: {
      default: "calc(24px + env(safe-area-inset-top))",
      [wideSidebar]: "calc(8px + env(safe-area-inset-top))",
    },
    paddingInlineStart: "max(16px, env(safe-area-inset-left))",
    paddingInlineEnd: "max(16px, env(safe-area-inset-right))",
    borderBottomWidth: { default: 0, [wideSidebar]: 1 },
    backgroundColor: {
      default: "transparent",
      [wideSidebar]: color.surfaceCanvas,
    },
  },
  barBrand: { display: "flex", alignItems: "center", flexShrink: 0 },
  brandLink: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    minHeight: 32,
    borderRadius: radius.control,
    color: color.textPrimary,
    fontSize: text.titleSize,
    lineHeight: text.titleLeading,
    fontWeight: 650,
    textDecoration: "none",
    whiteSpace: "nowrap",
    WebkitTapHighlightColor: "transparent",
  },
  brandMark: { display: "flex", flexShrink: 0 },
  // In a plain phone header the mark stands alone; the name stays the
  // link's name. It shows again once the shell is wide.
  brandNamePlain: {
    position: { default: "absolute", [wideHeader]: "static" },
    width: { default: 1, [wideHeader]: "auto" },
    height: { default: 1, [wideHeader]: "auto" },
    overflow: { default: "hidden", [wideHeader]: "visible" },
    clipPath: { default: "inset(50%)", [wideHeader]: "none" },
  },
  brandNamePlainSidebar: {
    position: { default: "absolute", [wideSidebar]: "static" },
    width: { default: 1, [wideSidebar]: "auto" },
    height: { default: 1, [wideSidebar]: "auto" },
    overflow: { default: "hidden", [wideSidebar]: "visible" },
    clipPath: { default: "inset(50%)", [wideSidebar]: "none" },
  },
  barBrandSidebar: {
    display: { default: "flex", [wideSidebar]: "none" },
  },
  // Between the breakpoint and the width every item needs, the navigation
  // gives way to the actions: it narrows and scrolls sideways, with no
  // scrollbar, as Tabs and Chips do. The padding keeps focus rings inside
  // the scroller, and the margins take it back.
  barNav: {
    display: { default: "none", [wideHeader]: "flex" },
    alignItems: "center",
    gap: 2,
    minWidth: 0,
    overflowX: "auto",
    overscrollBehaviorX: "contain",
    scrollbarWidth: "none",
    padding: 4,
    marginBlock: -4,
    marginInlineStart: 4,
    marginInlineEnd: -4,
  },
  // A bar that spans the shell wraps its areas onto a row of their own,
  // their underline resting on the bar's rule.
  barTopped: {
    flexWrap: "wrap",
    rowGap: 4,
    paddingBottom: { default: 8, [wideSidebar]: 0 },
  },
  barAreas: {
    display: { default: "none", [wideSidebar]: "flex" },
    order: 1,
    flexBasis: "100%",
    alignItems: "stretch",
    gap: 20,
    // The padding keeps focus rings inside the scroller; the margins take
    // it back, so the first tab lines up with the brand.
    marginBlock: 0,
    marginInlineStart: -4,
    marginInlineEnd: -4,
    paddingBlock: 0,
    paddingInline: 4,
  },
  // An area drawn as an underline tab, in Tabs' look: links, though, in a
  // nav, as each leads to a page rather than a panel.
  areaTab: {
    position: "relative",
    display: "inline-flex",
    alignItems: "center",
    flexShrink: 0,
    minHeight: { default: 40, [media.coarse]: 44 },
    paddingInline: 2,
    borderRadius: radius.control,
    color: {
      default: color.textSecondary,
      ":hover": { default: null, [media.hover]: color.textPrimary },
      ":active": color.textPrimary,
    },
    fontWeight: 500,
    textDecoration: "none",
    whiteSpace: "nowrap",
    WebkitTapHighlightColor: "transparent",
  },
  areaTabCurrent: {
    color: { default: color.textPrimary, ":hover": color.textPrimary },
    "::after": {
      content: '""',
      position: "absolute",
      insetInline: 0,
      bottom: 0,
      height: 2,
      borderRadius: 1,
      backgroundColor: color.accentSolid,
    },
  },
  actions: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    marginInlineStart: "auto",
  },
  main: { flexGrow: 1, minWidth: 0 },
  sheetBrand: {
    display: "flex",
    alignItems: "center",
    minHeight: 32,
    marginBottom: 12,
    paddingInline: 8,
  },
  sheetAreas: {
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
  },
  sheetFooter: { marginTop: 16 },
  sections: { display: "flex", flexDirection: "column", gap: 16 },
  section: { display: "flex", flexDirection: "column", gap: 1 },
  sectionsRail: { gap: 8 },
  // A rule in the rail in place of the section's heading.
  sectionRail: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.strokeSubtle,
  },
  sectionLabel: {
    paddingInline: 8,
    paddingBottom: 4,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
  },
  itemWrap: { display: "contents" },
  item: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    borderRadius: radius.control,
    color: {
      default: color.textSecondary,
      ":hover": { default: null, [media.hover]: color.textPrimary },
      ":active": color.textPrimary,
    },
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
    textDecoration: "none",
    whiteSpace: "nowrap",
    WebkitTapHighlightColor: "transparent",
  },
  // In the bar each link keeps its width, and the row scrolls instead.
  itemHorizontal: { flexShrink: 0, minHeight: 32, paddingInline: 10 },
  itemVertical: {
    minHeight: { default: 32, [media.coarse]: 44 },
    paddingInline: 8,
  },
  current: {
    backgroundColor: {
      default: color.surfaceSelected,
      ":hover": color.surfaceSelected,
      ":active": color.surfaceSelected,
    },
    color: {
      default: color.textPrimary,
      ":hover": color.textPrimary,
      ":active": color.textPrimary,
    },
    fontWeight: 500,
  },
  // A square as wide as an item is tall, the icon at its center.
  itemRail: {
    position: "relative",
    justifyContent: "center",
    width: { default: 32, [media.coarse]: 44 },
    minHeight: { default: 32, [media.coarse]: 44 },
    paddingInline: 0,
  },
  initial: {
    fontSize: text.captionSize,
    lineHeight: 1,
    fontWeight: 600,
  },
  // A count in the rail: a dot at the icon's corner, the number in the
  // tooltip and read after the label.
  railDot: {
    position: "absolute",
    top: { default: 6, [media.coarse]: 12 },
    insetInlineEnd: { default: 6, [media.coarse]: 12 },
    width: 6,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: color.accentSolid,
  },
  tipCount: { fontVariantNumeric: "tabular-nums", color: color.textMuted },
  icon: {
    display: "grid",
    placeItems: "center",
    width: 16,
    height: 16,
    flexShrink: 0,
  },
  label: {
    flexGrow: 1,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  count: { marginInlineStart: "auto" },
  // The phone tab bar shows only while the shell is narrow.
  tabs: { display: { default: "flex", [wideHeader]: "none" } },
  tabsSidebar: { display: { default: "flex", [wideSidebar]: "none" } },
  // Room below the page for the tab bar fixed over its end: the capsule,
  // the space beneath it, and a gap. `--ivy-tab-bar-top`, how far the
  // capsule's top edge sits from the bottom of the screen, lets a bar that
  // floats over the page, such as SelectionBar, sit above it.
  mainOverTabs: {
    paddingBottom: {
      default:
        "calc(74px + max(12px, calc(env(safe-area-inset-bottom) - 4px)))",
      [wideHeader]: 0,
    },
    "--ivy-tab-bar-top": {
      default:
        "calc(62px + max(12px, calc(env(safe-area-inset-bottom) - 4px)))",
      [wideHeader]: "initial",
    },
  },
  mainOverTabsSidebar: {
    paddingBottom: {
      default:
        "calc(74px + max(12px, calc(env(safe-area-inset-bottom) - 4px)))",
      [wideSidebar]: 0,
    },
    "--ivy-tab-bar-top": {
      default:
        "calc(62px + max(12px, calc(env(safe-area-inset-bottom) - 4px)))",
      [wideSidebar]: "initial",
    },
  },
  // An installed app draws beneath iOS's status bar (`black-translucent`),
  // so what scrolls up under the clock is blurred there, as under a native
  // app's bar. As tall as the top inset: nothing in a browser tab.
  statusBar: {
    position: "fixed",
    top: 0,
    insetInline: 0,
    zIndex: 11,
    height: "env(safe-area-inset-top)",
    pointerEvents: "none",
    backgroundColor: {
      default: color.surfaceCanvas,
      "@supports (backdrop-filter: blur(1px))": `color-mix(in oklch, ${color.surfaceCanvas} 78%, transparent)`,
    },
    backdropFilter: "blur(20px) saturate(180%)",
    WebkitBackdropFilter: "blur(20px) saturate(180%)",
  },
});
