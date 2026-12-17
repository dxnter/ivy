"use client";

import * as stylex from "@stylexjs/stylex";
import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { KeyboardEvent, MouseEvent, ReactElement, ReactNode } from "react";

import { Button } from "./button.tsx";
import type { ButtonAsButtonProps } from "./button.tsx";
import { useToastClearance } from "./clearance.ts";
import { iconEllipsis } from "./icon-set.ts";
import { media } from "./media.stylex.ts";
import { Menu, MenuItem } from "./menu.tsx";
import { useNarrow } from "./narrow.ts";
import { Spinner } from "./spinner.tsx";
import { color, motion, radius, shadow, text } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

// A bar that floats at the bottom of the screen while items are selected,
// holding what can be done to all of them at once. It sits above a phone's
// tab bar, which AppShell measures out as `--ivy-tab-bar-top`, and reports
// itself to the toast stack so a toast rises above it or steps beside it
// (decision 0014). It enters and leaves with the motion tokens of decision
// 0026, and stays mounted while hidden, so its live region is in place
// before the first count is announced.

export interface SelectionBarProps {
  /** How many items are selected. The bar shows while this is above zero. */
  count: number;
  /**
   * How many items there are in all, including those on other pages. With
   * `onSelectAll`, the bar offers to select them while this is more than
   * `count`.
   */
  total?: number;
  /** Selects every item. Offered as "Select all 312" while `total` is more than `count`. */
  onSelectAll?: () => void;
  /** Clears the selection. The Clear button and Escape inside the bar call it. */
  onClear: () => void;
  /**
   * The actions for the selected items, as Buttons. On a phone, those past
   * the second move into a More menu.
   */
  children?: ReactNode;
  /**
   * Names the bar for assistive technology.
   * @default "Selection"
   */
  label?: string;
}

/**
 * A bar of bulk actions that floats at the bottom of the screen once items
 * are selected: how many, a way to select all of them, the actions, and
 * Clear. Escape inside it clears the selection. It covers the page rather
 * than pushing it, so nothing moves when it appears.
 */
export function SelectionBar({
  count,
  total,
  onSelectAll,
  onClear,
  children,
  label = "Selection",
}: SelectionBarProps) {
  const open = count > 0;
  // The count the bar last showed, kept while it leaves so it fades out
  // with its words rather than "0 selected".
  const [shown, setShown] = useState(count);
  if (open && count !== shown) {
    setShown(count);
  }
  const narrow = useNarrow();
  const keepClear = useToastClearance();
  const bar = useRef<HTMLDivElement | null>(null);
  const ref = useCallback(
    (element: HTMLDivElement | null) => {
      bar.current = element;
      keepClear(element);
    },
    [keepClear],
  );
  // Where focus was before it entered the bar, to return it there when the
  // selection is cleared from inside: the bar's buttons go with it.
  const returnTo = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (open || !bar.current?.contains(document.activeElement)) {
      return;
    }
    if (returnTo.current?.isConnected) {
      returnTo.current.focus();
    }
  }, [open]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // A menu opened from the bar renders elsewhere; its Escape closes it.
    if (
      event.key !== "Escape" ||
      event.defaultPrevented ||
      !(event.target instanceof Node) ||
      !event.currentTarget.contains(event.target)
    ) {
      return;
    }
    event.preventDefault();
    onClear();
  };

  // On a phone, Buttons past the second fold into the More menu; anything
  // else, such as a link or a Menu of its own, stays in the bar.
  const actions = flatten(children);
  const folds = (action: ReactNode, index: number) =>
    narrow && index >= 2 && isButton(action);
  const inBar = actions.filter((action, index) => !folds(action, index));
  const folded = actions.filter(
    (action, index): action is ReactElement<FoldedProps> =>
      folds(action, index) && isButton(action),
  );
  const canSelectAll =
    onSelectAll !== undefined && total !== undefined && total > shown;

  return (
    <>
      <div role="status" {...stylex.props(visuallyHidden.text)}>
        {open ? `${count.toLocaleString()} selected` : ""}
      </div>
      <div
        ref={ref}
        role="region"
        aria-label={label}
        inert={!open}
        {...(open ? {} : { "data-closed": "" })}
        onKeyDown={onKeyDown}
        onFocus={(event) => {
          const from = event.relatedTarget;
          if (
            from instanceof HTMLElement &&
            !event.currentTarget.contains(from) &&
            from.closest('[role="menu"]') === null
          ) {
            returnTo.current = from;
          }
        }}
        {...stylex.props(s.bar, !open && s.closed)}
      >
        <div {...stylex.props(s.summary)}>
          <span {...stylex.props(s.count)}>
            {shown.toLocaleString()} selected
          </span>
          {canSelectAll && (
            <Button variant="ghost" onClick={onSelectAll}>
              Select all {total.toLocaleString()}
            </Button>
          )}
        </div>
        {actions.length > 0 && (
          <div {...stylex.props(s.actions)}>
            {inBar}
            {folded.length > 0 && (
              <Menu
                side="top"
                align="end"
                trigger={<Button icon={iconEllipsis}>More</Button>}
              >
                {folded.map((action, index) => (
                  <FoldedAction key={action.key ?? index} {...action.props} />
                ))}
              </Menu>
            )}
          </div>
        )}
        <div {...stylex.props(s.end)}>
          <span aria-hidden="true" {...stylex.props(s.divider)} />
          <Button variant="ghost" onClick={onClear}>
            Clear
          </Button>
        </div>
      </div>
    </>
  );
}

/** The actions, with those grouped in a fragment counted one by one. */
function flatten(children: ReactNode): Array<ReactNode> {
  return Children.toArray(children).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? flatten(child.props.children)
      : [child],
  );
}

/**
 * A Button's props as its menu item uses them: its click handler is called
 * with the menu item's click, so it is read as taking any element's.
 */
type FoldedProps = Omit<ButtonAsButtonProps, "onClick"> & {
  onClick?: ((event: MouseEvent<HTMLElement>) => void) | undefined;
};

/** A Button that acts in place; a Button drawn as a link stays in the bar. */
function isButton(node: ReactNode): node is ReactElement<FoldedProps> {
  return (
    isValidElement<{ href?: unknown }>(node) &&
    node.type === Button &&
    node.props.href === undefined
  );
}

/** A Button from the bar, drawn as an item of the More menu. */
function FoldedAction({
  icon,
  loading = false,
  disabled = false,
  variant,
  onClick,
  children,
}: FoldedProps) {
  return (
    <MenuItem
      icon={loading ? <Spinner /> : icon}
      disabled={disabled || loading}
      tone={
        variant === "danger" || variant === "danger-subtle"
          ? "danger"
          : "default"
      }
      {...(onClick === undefined ? {} : { onClick })}
    >
      {children}
    </MenuItem>
  );
}

// Under 640px, where Dialog becomes a sheet, the bar spans the screen and
// its actions take a row of their own.
const phone = "@media (max-width: 639px)";
const wide = "@media (min-width: 560px)";

const s = stylex.create({
  bar: {
    boxSizing: "border-box",
    position: "fixed",
    zIndex: 10,
    left: "max(16px, env(safe-area-inset-left, 0px))",
    right: "max(16px, env(safe-area-inset-right, 0px))",
    // Over a phone's tab bar when AppShell has one, else as far from the
    // bottom as the toast stack sits.
    bottom: {
      default:
        "calc(var(--ivy-tab-bar-top, calc(4px + env(safe-area-inset-bottom, 0px))) + 12px)",
      [wide]:
        "calc(var(--ivy-tab-bar-top, calc(12px + env(safe-area-inset-bottom, 0px))) + 12px)",
    },
    width: { default: "fit-content", [phone]: "auto" },
    marginInline: "auto",
    display: "grid",
    gridTemplateAreas: {
      default: '"summary actions end"',
      [phone]: '"summary end" "actions actions"',
    },
    gridTemplateColumns: {
      default: "auto auto auto",
      [phone]: "minmax(0, 1fr) auto",
    },
    alignItems: "center",
    columnGap: 12,
    rowGap: 6,
    padding: 6,
    paddingInlineStart: 14,
    // The control radius plus the padding, so the buttons' corners nest.
    borderRadius: radius.frame,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceOverlay,
    color: color.textPrimary,
    boxShadow: shadow.overlay,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    transitionProperty: "opacity, translate, visibility",
    transitionDuration: {
      default: motion.enter,
      [media.reducedMotion]: "0s",
    },
    transitionTimingFunction: motion.ease,
  },
  // Leaving: a shorter fade, then hidden from the tab order and from
  // assistive technology once it has faded.
  closed: {
    opacity: 0,
    translate: "0 8px",
    visibility: "hidden",
    pointerEvents: "none",
    transitionDuration: {
      default: motion.fast,
      [media.reducedMotion]: "0s",
    },
    transitionDelay: {
      default: `0s, 0s, ${motion.fast}`,
      [media.reducedMotion]: "0s",
    },
  },
  summary: {
    gridArea: "summary",
    display: "flex",
    alignItems: "center",
    gap: 4,
    minWidth: 0,
  },
  count: {
    fontWeight: 500,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
    marginInlineEnd: 4,
  },
  actions: {
    gridArea: "actions",
    display: { default: "flex", [phone]: "grid" },
    gridAutoFlow: "column",
    gridAutoColumns: "minmax(0, 1fr)",
    alignItems: "center",
    gap: 6,
  },
  end: {
    gridArea: "end",
    display: "flex",
    alignItems: "center",
    gap: 6,
  },
  divider: {
    display: { default: "block", [phone]: "none" },
    width: 1,
    height: 20,
    marginInlineEnd: 6,
    backgroundColor: color.strokeSubtle,
  },
});
