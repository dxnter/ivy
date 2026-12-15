"use client";

import { Toolbar as BaseToolbar } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { createContext, useContext, useMemo } from "react";
import type { ReactNode } from "react";

import { useScrollRow } from "./scroll-row.ts";
import { Separator } from "./separator.tsx";

// A row of controls that is one tab stop: Tab reaches the toolbar, and the
// arrow keys move between its items. Button, IconButton, Toggle and
// ToggleGroup join it on their own through ToolbarContext, so the same
// components work inside a toolbar and out of it, as a Menu's trigger or a
// Tooltip's too.

type Orientation = "horizontal" | "vertical";

interface ToolbarContextValue {
  orientation: Orientation;
}

/** Set inside a Toolbar; its controls read it to become the toolbar's items. */
export const ToolbarContext = createContext<ToolbarContextValue | null>(null);

/**
 * Ends a toolbar's reach at a popup opened from it. React context passes
 * into a portal, so without this the buttons in a popover or dialog whose
 * trigger sits in a toolbar would join the toolbar's arrow keys and leave
 * the popup's tab order.
 */
export function OutsideToolbar({ children }: { children: ReactNode }) {
  return <ToolbarContext value={null}>{children}</ToolbarContext>;
}

export interface ToolbarProps {
  /** Names the toolbar for assistive technology, such as "Formatting". */
  label: string;
  /**
   * Which arrow keys move between items, and which way the items run. A
   * horizontal toolbar that does not fit its width scrolls sideways in one
   * line, fading at an end while there is more beyond it.
   * @default "horizontal"
   */
  orientation?: Orientation;
  /**
   * Buttons, IconButtons, Toggles, ToggleGroups, a Menu with a button as its
   * trigger, and ToolbarSeparators between groups.
   */
  children: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

/**
 * A row of controls that act on one thing, such as the formatting of a text,
 * reached with one Tab and moved through with the arrow keys.
 */
export function Toolbar({
  label,
  orientation = "horizontal",
  children,
  xstyle,
}: ToolbarProps) {
  const horizontal = orientation === "horizontal";
  const row = useScrollRow<HTMLDivElement>(horizontal, "");
  const context = useMemo(() => ({ orientation }), [orientation]);
  return (
    <ToolbarContext value={context}>
      <BaseToolbar.Root
        ref={row.ref}
        aria-label={label}
        orientation={orientation}
        {...row.handlers}
        {...stylex.props(
          s.root,
          horizontal ? s.horizontal : s.vertical,
          row.fade,
          xstyle,
        )}
      >
        {children}
      </BaseToolbar.Root>
    </ToolbarContext>
  );
}

/**
 * A line between groups of a toolbar's items, across the way they run. It is
 * announced as a separator and the arrow keys pass over it.
 */
export function ToolbarSeparator() {
  const vertical = useContext(ToolbarContext)?.orientation === "vertical";
  return (
    <Separator
      orientation={vertical ? "horizontal" : "vertical"}
      spacing="none"
      xstyle={vertical ? s.lineAcross : s.lineDown}
    />
  );
}

const s = stylex.create({
  root: {
    display: "flex",
    alignItems: "center",
    gap: 2,
    minWidth: 0,
    maxWidth: "100%",
  },
  // One line that scrolls when it does not fit, as a scrolling row of chips
  // does. The padding keeps each item's focus ring inside the scroller.
  horizontal: {
    width: "fit-content",
    overflowX: "auto",
    overscrollBehaviorX: "contain",
    scrollbarWidth: "none",
    margin: -4,
    padding: 4,
  },
  vertical: {
    flexDirection: "column",
    alignItems: "stretch",
    width: "fit-content",
  },
  // A short line, centered on the items it sits between.
  lineDown: { alignSelf: "center", marginInline: 4 },
  lineAcross: { marginBlock: 4 },
});
