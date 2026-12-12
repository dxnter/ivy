"use client";

import { Tabs as BaseTabs } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { createContext, useContext, useRef, useLayoutEffect } from "react";
import type { ComponentProps, ReactNode } from "react";

import { Badge } from "./badge.tsx";
import { focus } from "./focus.ts";
import { renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { reveal as revealItem } from "./scroll-row.ts";
import { segmented, segmentedSize } from "./segmented.ts";
import { motion, color, radius, text } from "./tokens.stylex.ts";

type Variant = "underline" | "segmented";
type Size = "sm" | "md";

interface Look {
  variant: Variant;
  size: Size;
  stretch: boolean;
  vertical: boolean;
}

const LookContext = createContext<Look>({
  variant: "underline",
  size: "md",
  stretch: false,
  vertical: false,
});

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
  orientation = "horizontal",
  xstyle,
  ...props
}: TabsProps) {
  const vertical = orientation === "vertical";
  return (
    <LookContext.Provider value={{ variant, size, stretch, vertical }}>
      <BaseTabs.Root
        {...props}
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

/** The row of tabs. It scrolls sideways when it is wider than its space. */
export function TabList({ children, xstyle, ...props }: TabListProps) {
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
