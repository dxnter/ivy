"use client";

import { Tabs as BaseTabs } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  ComponentProps,
  KeyboardEvent,
  ReactElement,
  ReactNode,
} from "react";
import { flushSync } from "react-dom";

import { Badge } from "./badge.tsx";
import { focus } from "./focus.ts";
import { iconChevronDown } from "./icon-set.ts";
import { Icon, renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { onDemand, useStandIn } from "./on-demand.ts";
import { reveal as revealItem } from "./scroll-row.ts";
import { segmented, segmentedSize } from "./segmented.ts";
import { motion, color, radius, text } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

type Variant = "underline" | "segmented";
type Size = "sm" | "md";
type Overflow = "scroll" | "menu";

interface Look {
  variant: Variant;
  size: Size;
  stretch: boolean;
  vertical: boolean;
  overflow: Overflow;
  /** The open tab's value, mirrored so the More menu can mark it. */
  selected: unknown;
}

const LookContext = createContext<Look>({
  variant: "underline",
  size: "md",
  stretch: false,
  vertical: false,
  overflow: "scroll",
  selected: undefined,
});

// Whether a tab has been folded into the More menu for want of room.
const FoldedContext = createContext(false);

export interface TabsProps extends Omit<
  ComponentProps<typeof BaseTabs.Root>,
  "className" | "style" | "render"
> {
  /**
   * `underline` switches between views of a page or card. `segmented` is a
   * compact switch between a few views, such as list and grid, each with its
   * panel. To choose a value with no panels, such as a filter, use
   * `SegmentedControl` (decision 0012).
   * @default "underline"
   */
  variant?: Variant;
  /** @default "md" */
  size?: Size;
  /** Tabs share the list's width equally. */
  stretch?: boolean;
  /**
   * What a horizontal list does when its tabs do not fit. `scroll` scrolls
   * it sideways. `menu` keeps the tabs that fit and moves the rest, from the
   * end, into a More menu at the end of the row.
   * @default "scroll"
   */
  overflow?: Overflow;
  xstyle?: stylex.StyleXStyles;
}

/**
 * Views of one place, one visible at a time. Arrow keys move between tabs;
 * Enter or Space opens one, or set `activateOnFocus` on the list.
 */
export function Tabs({
  variant = "underline",
  size = "md",
  stretch = false,
  overflow = "scroll",
  orientation = "horizontal",
  value,
  defaultValue,
  onValueChange,
  xstyle,
  ...props
}: TabsProps) {
  const vertical = orientation === "vertical";
  // Base UI opens the first tab when there is no default, and reports it.
  // Base UI types tab values as any; they are only compared here.
  const initial: unknown = defaultValue;
  const controlled: unknown = value;
  const [own, setOwn] = useState<unknown>(initial ?? 0);
  const selected = controlled === undefined ? own : controlled;
  const look = useMemo(
    () => ({ variant, size, stretch, vertical, overflow, selected }),
    [variant, size, stretch, vertical, overflow, selected],
  );
  return (
    <LookContext.Provider value={look}>
      <BaseTabs.Root
        {...props}
        {...(value === undefined ? {} : { value })}
        {...(defaultValue === undefined ? {} : { defaultValue })}
        onValueChange={(next: unknown, details) => {
          onValueChange?.(next, details);
          if (!details.isCanceled) {
            setOwn(next);
          }
        }}
        orientation={orientation}
        {...stylex.props(s.root, vertical && s.rootVertical, xstyle)}
      />
    </LookContext.Provider>
  );
}

export interface TabListProps extends Omit<
  ComponentProps<typeof BaseTabs.List>,
  "className" | "style" | "render"
> {
  xstyle?: stylex.StyleXStyles;
}

/**
 * The row of tabs. When it is wider than its space it scrolls sideways, or
 * with `overflow="menu"` on Tabs, folds the tabs that do not fit into a More
 * menu.
 */
export function TabList(props: TabListProps) {
  const { overflow, vertical } = useContext(LookContext);
  return overflow === "menu" && !vertical ? (
    <FoldingTabList {...props} />
  ) : (
    <ScrollingTabList {...props} />
  );
}

function ScrollingTabList({ children, xstyle, ...props }: TabListProps) {
  const { variant, size, stretch, vertical } = useContext(LookContext);
  const underline = variant === "underline";
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = scroller.current;
    if (!box || vertical || typeof ResizeObserver === "undefined") {
      return;
    }
    const reveal = () => {
      const tab = box.querySelector<HTMLElement>(
        '[role="tab"][aria-selected="true"]',
      );
      if (!tab) {
        return;
      }
      revealItem(box, tab, false);
    };
    const observer = new ResizeObserver(reveal);
    observer.observe(box);
    for (const tab of box.querySelectorAll('[role="tab"]')) {
      observer.observe(tab);
    }
    const selection = new MutationObserver(reveal);
    selection.observe(box, {
      attributes: true,
      subtree: true,
      attributeFilter: ["aria-selected"],
    });
    return () => {
      observer.disconnect();
      selection.disconnect();
    };
  }, [vertical, children]);
  return (
    <div
      ref={scroller}
      {...stylex.props(s.scroller, vertical && s.scrollerVertical)}
    >
      <BaseTabs.List
        {...props}
        {...stylex.props(
          s.list,
          vertical && s.listVertical,
          underline
            ? vertical
              ? s.underlineListVertical
              : s.underlineList
            : [segmented.track, s.segmentedList],
          underline && !vertical && listGap[size],
          stretch && (vertical ? s.listStretch : s.listStretchRow),
          xstyle,
        )}
      >
        {children}
        <BaseTabs.Indicator
          {...stylex.props(
            s.indicator,
            underline
              ? vertical
                ? s.underlineIndicatorVertical
                : s.underlineIndicator
              : [segmented.thumb, s.segmentedIndicator],
          )}
        />
      </BaseTabs.List>
    </div>
  );
}

const tabsIn = (list: HTMLElement) =>
  Array.from(list.querySelectorAll<HTMLElement>(':scope > [role="tab"]'));

const px = (value: string) => Number.parseFloat(value) || 0;

// The keys that step along a row, in its reading direction.
const rowKeys = (event: KeyboardEvent<HTMLElement>) => {
  const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
  return {
    forward: rtl ? "ArrowLeft" : "ArrowRight",
    backward: rtl ? "ArrowRight" : "ArrowLeft",
    plain: !(event.altKey || event.ctrlKey || event.metaKey || event.shiftKey),
  };
};

/** The More menu, loaded once the page is idle or on its first press. */
const foldedTabsMenu = onDemand(() => import("./folded-tabs-menu.tsx"));

/**
 * A row that keeps the tabs that fit and folds the rest, from the end, into
 * a More menu. Every tab stays mounted, so Base UI keeps its panel and its
 * keys; a folded tab is hidden over the More trigger, so when it is open
 * the indicator slides to the trigger as it would to a tab. Widths are
 * measured before paint and again on every resize, so the row never shows
 * a tab that is about to fold.
 */
function FoldingTabList({
  children,
  xstyle,
  loopFocus = true,
  onKeyDown,
  ...props
}: TabListProps) {
  const { variant, size, stretch, selected } = useContext(LookContext);
  const underline = variant === "underline";
  const frame = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(Number.POSITIVE_INFINITY);
  // Bumped after the folded tabs move, so the indicator reads them again
  // before paint.
  const [, setPlaced] = useState(0);
  const settle = useRef(false);
  const placed = useRef("");
  const restore = useRef<HTMLElement | null>(null);

  const items = Children.toArray(children).filter(
    (child): child is ReactElement<TabProps> => isValidElement(child),
  );
  const visible = Math.min(shown, items.length);
  const folded = items.slice(visible);
  const openIndex = items.findIndex((item) => item.props.value === selected);
  const openFolded = openIndex >= visible;
  const openItem = openFolded ? items[openIndex] : undefined;
  const menu = useStandIn(foldedTabsMenu, folded.length > 0);
  const triggerId = useId();

  useLayoutEffect(() => {
    restore.current?.focus({ preventScroll: true });
    restore.current = null;
    const box = frame.current;
    const track = row.current;
    const tabList = list.current;
    const slot = more.current;
    if (!box || !track || !tabList || !slot) {
      return;
    }
    const measure = (sync: boolean) => {
      const commit = (update: () => void) =>
        sync ? flushSync(update) : update();
      const tabs = tabsIn(tabList);
      const boxStyle = getComputedStyle(box);
      const rowStyle = getComputedStyle(track);
      const available =
        box.clientWidth -
        px(boxStyle.paddingLeft) -
        px(boxStyle.paddingRight) -
        px(rowStyle.paddingLeft) -
        px(rowStyle.paddingRight);
      const gap = px(rowStyle.columnGap);
      // Each tab at its own width, whether it is stretched or folded.
      for (const tab of tabs) {
        tab.style.width = "max-content";
      }
      const widths = tabs.map((tab) => tab.getBoundingClientRect().width);
      for (const tab of tabs) {
        tab.style.removeProperty("width");
      }
      const span = (count: number) => {
        const part = widths.slice(0, count);
        if (part.length === 0) {
          return 0;
        }
        const sum = stretch
          ? part.length * Math.max(...part)
          : part.reduce((total, width) => total + width, 0);
        return sum + gap * (part.length - 1);
      };
      let next = tabs.length;
      if (span(next) > available) {
        const trigger = slot.getBoundingClientRect().width + gap;
        while (next > 0 && span(next) + trigger > available) {
          next -= 1;
        }
      }
      if (next !== Math.min(shown, tabs.length)) {
        const active = document.activeElement;
        if (tabs.slice(next).some((tab) => tab === active)) {
          restore.current = slot.querySelector("button");
        } else if (next === tabs.length && slot.contains(active)) {
          restore.current =
            tabs.find((tab) => tab.getAttribute("aria-selected") === "true") ??
            tabs[0] ??
            null;
        }
        settle.current = true;
        commit(() =>
          setShown(next === tabs.length ? Number.POSITIVE_INFINITY : next),
        );
        return;
      }
      if (next === tabs.length) {
        return;
      }
      const button = slot.querySelector("button");
      if (!button) {
        return;
      }
      const from = tabList.getBoundingClientRect();
      const to = button.getBoundingClientRect();
      const start =
        getComputedStyle(tabList).direction === "rtl"
          ? from.right - to.right
          : to.left - from.left;
      const key = `${start} ${to.width}`;
      if (key !== placed.current || settle.current) {
        placed.current = key;
        settle.current = false;
        tabList.style.setProperty("--ivy-more-start", `${start}px`);
        tabList.style.setProperty("--ivy-more-width", `${to.width}px`);
        commit(() => setPlaced((count) => count + 1));
      }
    };
    measure(false);
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(() => measure(true));
    for (const element of [box, slot, ...tabsIn(tabList)]) {
      observer.observe(element);
    }
    return () => observer.disconnect();
  }, [shown, children, stretch, size, variant]);

  // The arrow keys run from the last tab that fits to the More trigger, and
  // from the trigger back, as if it were one more tab.
  const visibleTabs = () =>
    (list.current ? tabsIn(list.current) : []).slice(0, visible);
  const fromList = (
    event: Parameters<NonNullable<TabListProps["onKeyDown"]>>[0],
  ) => {
    onKeyDown?.(event);
    const trigger = more.current?.querySelector("button");
    const { forward, backward, plain } = rowKeys(event);
    if (folded.length === 0 || !trigger || !plain || event.defaultPrevented) {
      return;
    }
    const tabs = visibleTabs();
    if (
      event.key === "End" ||
      (event.key === forward && event.target === tabs.at(-1)) ||
      // Looping back from the first tab lands on the trigger, the row's
      // last stop, rather than skipping it for the last tab.
      (event.key === backward && loopFocus && event.target === tabs[0])
    ) {
      event.preventDefault();
      event.preventBaseUIHandler();
      trigger.focus();
    }
  };
  const fromTrigger = (event: KeyboardEvent<HTMLButtonElement>) => {
    const { forward, backward, plain } = rowKeys(event);
    const tabs = visibleTabs();
    const target =
      event.key === backward
        ? tabs.at(-1)
        : event.key === "Home" || (event.key === forward && loopFocus)
          ? tabs[0]
          : undefined;
    if (target && plain) {
      event.preventDefault();
      target.focus();
    }
  };

  // The More button's own props, the same on its stand-in and on the menu's
  // trigger.
  const trigger = {
    // One stop for the row: the trigger takes it only while the open tab is
    // folded into its menu.
    tabIndex: openFolded ? 0 : -1,
    onKeyDown: fromTrigger,
    ...stylex.props(
      s.tab,
      underline ? underlineTab[size] : segmentedSize[size],
      openFolded && s.active,
      focus.ring,
    ),
    children: (
      <>
        {openItem ? (
          // Named for the folded tab that is open, while its label stays
          // "More", so the trigger keeps its width.
          <>
            <span aria-hidden="true">More</span>
            <span {...stylex.props(visuallyHidden.text)}>
              More, {openItem.props.children}
            </span>
          </>
        ) : (
          "More"
        )}
        <Icon icon={iconChevronDown} size="sm" />
      </>
    ),
  };

  return (
    <div ref={frame} {...stylex.props(s.foldFrame)}>
      <div
        ref={row}
        {...stylex.props(
          s.foldRow,
          underline
            ? [s.underlineList, listGap[size]]
            : [segmented.track, s.segmentedList],
          stretch && s.foldRowStretch,
        )}
      >
        <BaseTabs.List
          {...props}
          ref={list}
          loopFocus={loopFocus}
          onKeyDown={fromList}
          {...stylex.props(
            s.list,
            s.foldList,
            underline ? listGap[size] : s.foldSegmentedList,
            stretch && [s.listStretchRow, s.foldListStretch],
            xstyle,
          )}
        >
          {items.map((item, index) => (
            <FoldedContext.Provider key={item.key} value={index >= visible}>
              {item}
            </FoldedContext.Provider>
          ))}
          <BaseTabs.Indicator
            {...stylex.props(
              s.indicator,
              underline
                ? s.underlineIndicator
                : [segmented.thumb, s.segmentedIndicator],
            )}
          />
        </BaseTabs.List>
        <div
          ref={more}
          inert={folded.length === 0}
          {...stylex.props(s.moreSlot, folded.length === 0 && s.moreIdle)}
        >
          {menu.module === undefined ? (
            // Until the menu's module loads, a button with its trigger's
            // markup stands in for the trigger.
            <button
              type="button"
              {...trigger}
              {...menu.standIn}
              onKeyDown={(event) => {
                fromTrigger(event);
                menu.standIn.onKeyDown(event);
              }}
              aria-haspopup="menu"
              aria-expanded={false}
              id={triggerId}
            />
          ) : (
            <menu.module.FoldedTabsMenu
              trigger={
                <button
                  type="button"
                  {...trigger}
                  ref={menu.trigger}
                  id={triggerId}
                />
              }
              tabs={folded.map((item, offset) => ({
                key: item.key,
                index: visible + offset,
                label: item.props.children,
                count: item.props.count,
                disabled: item.props.disabled ?? false,
              }))}
              value={openFolded ? openIndex : null}
              onChoose={(chosen) => {
                // The folded tab opens itself, through Base UI, as a click on
                // it would.
                if (list.current) {
                  tabsIn(list.current)[chosen]?.click();
                }
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export interface TabProps extends Omit<
  ComponentProps<typeof BaseTabs.Tab>,
  "className" | "style" | "render" | "nativeButton"
> {
  /** A 16px icon before the label: an icon from the set, or an element. */
  icon?: IconSlot | undefined;
  /** A number after the label, such as how many items the view holds. */
  count?: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

export function Tab({ icon, count, children, xstyle, ...props }: TabProps) {
  const { variant, size, stretch, vertical } = useContext(LookContext);
  const folded = useContext(FoldedContext);
  const look = (state: BaseTabs.Tab.State) =>
    stylex.props(
      s.tab,
      variant === "underline" ? underlineTab[size] : segmentedSize[size],
      stretch && s.tabStretch,
      vertical && variant === "underline" && s.tabVertical,
      state.active && s.active,
      state.disabled && s.disabled,
      focus.ring,
      xstyle,
      folded && s.folded,
    );
  return (
    <BaseTabs.Tab
      {...props}
      className={(state) => look(state).className}
      style={(state) => look(state).style}
    >
      {icon != null && (
        <span {...stylex.props(s.icon)}>{renderIcon(icon, "md")}</span>
      )}
      {children}
      {count != null && (
        <Badge size="sm" xstyle={s.count}>
          {count}
        </Badge>
      )}
    </BaseTabs.Tab>
  );
}

export interface TabPanelProps extends Omit<
  ComponentProps<typeof BaseTabs.Panel>,
  "className" | "style" | "render"
> {
  xstyle?: stylex.StyleXStyles;
}

/** The view a tab opens. Hidden panels unmount unless `keepMounted`. */
export function TabPanel({ xstyle, ...props }: TabPanelProps) {
  return (
    <BaseTabs.Panel {...props} {...stylex.props(s.panel, focus.ring, xstyle)} />
  );
}

const slide = {
  transitionProperty: "translate, width, height",
  transitionDuration: {
    default: "200ms",
    [media.reducedMotion]: "0s",
  },
  transitionTimingFunction: motion.ease,
} as const;

const s = stylex.create({
  root: { display: "flex", flexDirection: "column", minWidth: 0 },
  rootVertical: { flexDirection: "row", gap: 16 },
  // Room on every side for the focus ring, which a scrolling box would clip.
  scroller: {
    minWidth: 0,
    margin: -4,
    padding: 4,
    overflowX: "auto",
    scrollbarWidth: "none",
  },
  scrollerVertical: { overflowX: "visible", flexShrink: 0 },
  list: {
    position: "relative",
    display: "flex",
    alignItems: "stretch",
    width: "max-content",
    minWidth: "100%",
  },
  listVertical: { flexDirection: "column", width: "auto", minWidth: 0 },
  listStretch: { width: "100%" },
  // Equal columns, each at least as wide as the widest label: a flex row
  // with a zero basis shares out only the container's width, so inside a
  // parent sized to its content the longest label was cut short.
  listStretchRow: {
    display: "grid",
    gridAutoFlow: "column",
    gridAutoColumns: "1fr",
    width: "100%",
  },
  underlineList: {
    boxShadow: `inset 0 -1px 0 ${color.strokeSubtle}`,
  },
  underlineListVertical: {
    gap: 0,
    boxShadow: `inset 1px 0 0 ${color.strokeSubtle}`,
  },
  segmentedList: { width: "fit-content", minWidth: 0 },
  indicator: {
    position: "absolute",
    top: 0,
    left: 0,
    pointerEvents: "none",
    ...slide,
  },
  underlineIndicator: {
    top: "auto",
    bottom: 0,
    height: 2,
    width: "var(--active-tab-width)",
    translate: "var(--active-tab-left) 0",
    borderRadius: 1,
    backgroundColor: color.accentSolid,
  },
  underlineIndicatorVertical: {
    width: 2,
    height: "var(--active-tab-height)",
    translate: "0 var(--active-tab-top)",
    borderRadius: 1,
    backgroundColor: color.accentSolid,
  },
  segmentedIndicator: {
    zIndex: 0,
    width: "var(--active-tab-width)",
    height: "var(--active-tab-height)",
    translate: "var(--active-tab-left) var(--active-tab-top)",
  },
  tab: {
    position: "relative",
    zIndex: 1,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    flexShrink: 0,
    margin: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    color: {
      default: color.textSecondary,
      ":hover": { default: null, [media.hover]: color.textPrimary },
      ":active": color.textPrimary,
    },
    fontFamily: "inherit",
    fontWeight: 500,
    whiteSpace: "nowrap",
    cursor: "pointer",
    userSelect: "none",
    WebkitTapHighlightColor: "transparent",
    transitionProperty: "color",
    transitionDuration: {
      default: motion.fast,
      [media.reducedMotion]: "0s",
    },
  },
  tabStretch: { flexGrow: 1, flexBasis: 0 },
  tabVertical: { justifyContent: "flex-start", paddingInline: 12 },
  active: {
    color: { default: color.textPrimary, ":hover": color.textPrimary },
  },
  disabled: {
    color: { default: color.textDisabled, ":hover": color.textDisabled },
    cursor: "not-allowed",
  },
  icon: { display: "grid", placeItems: "center", width: 16, height: 16 },
  count: { marginInlineStart: 2 },
  panel: { minWidth: 0, flexGrow: 1, borderRadius: radius.control },
  // overflow="menu": the row clips what has not folded yet, with room kept
  // on every side for the focus ring.
  foldFrame: { minWidth: 0, margin: -4, padding: 4, overflow: "hidden" },
  foldRow: {
    position: "relative",
    display: "flex",
    alignItems: "stretch",
    minWidth: 0,
  },
  foldRowStretch: { width: "100%" },
  foldList: { width: "auto", minWidth: 0, flexShrink: 0, boxShadow: "none" },
  foldSegmentedList: { gap: 2 },
  foldListStretch: { width: "auto", flexGrow: 1 },
  // A folded tab keeps its place in Base UI's list, hidden over the More
  // trigger, so the indicator finds the trigger when the open tab is folded.
  folded: {
    position: "absolute",
    top: 0,
    insetInlineStart: "var(--ivy-more-start, 0px)",
    width: "var(--ivy-more-width, auto)",
    visibility: "hidden",
    pointerEvents: "none",
  },
  moreSlot: { display: "flex", flexShrink: 0 },
  // Measured, not shown, while every tab fits.
  moreIdle: {
    position: "absolute",
    top: 0,
    insetInlineEnd: 0,
    visibility: "hidden",
    pointerEvents: "none",
  },
});

// Underline tabs sit apart with no fill, so their gap is the spacing.
const listGap = stylex.create({
  sm: { gap: 12 },
  md: { gap: 20 },
});

const underlineTab = stylex.create({
  sm: {
    minHeight: { default: 32, [media.coarse]: 44 },
    paddingInline: 2,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    borderRadius: radius.control,
  },
  md: {
    minHeight: { default: 40, [media.coarse]: 44 },
    paddingInline: 2,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    borderRadius: radius.control,
  },
});
