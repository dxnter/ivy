"use client";

import * as stylex from "@stylexjs/stylex";
import { useId, useState } from "react";
import type { ReactNode } from "react";

import { Avatar } from "./avatar.tsx";
import type { IconSlot } from "./icon.tsx";
import type { RenderLink } from "./link.tsx";
import { onDemand, useStandIn } from "./on-demand.ts";
import { Pressable } from "./pressable.tsx";
import { radius, size } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

// The signed-in person's menu, last in the header: who they are, their own
// pages and settings, and a way out. A dropdown from the avatar on a wide
// screen; on a phone, a sheet from the bottom with rows a thumb can hit. It
// belongs in AppShell's `account`.

/**
 * One row of the menu: a link with `href`, or an action that runs
 * `onSelect`.
 */
export interface AccountMenuItem {
  /** The item's name, a page or an action: "Profile", "Settings". */
  label: string;
  /** Before the label: an icon from the set, or an element. */
  icon?: IconSlot | undefined;
  /** Makes the item a link to this address. */
  href?: string;
  /**
   * Opens the link in a new tab, marked with an outward arrow. For a page
   * outside the app, such as its help center.
   */
  external?: boolean;
  /**
   * Runs when the item is chosen: an action's work, or anything a link does
   * besides navigating.
   */
  onSelect?: () => void;
  /**
   * The keys for the same action, shown at the end on a wide screen, such
   * as `<Kbd>P</Kbd>`. The menu shows them but does not bind them.
   */
  shortcut?: ReactNode;
  /**
   * Makes an action a toggle, on or off, such as a display setting. It is
   * checked while on, and choosing it keeps the menu open.
   */
  pressed?: boolean;
}

/** Items under an optional heading, set apart from the next by a line. */
export interface AccountMenuGroup {
  /** A heading above the group's items. */
  label?: string;
  items: ReadonlyArray<AccountMenuItem>;
}

/** The menu's last action, such as Sign out. */
export interface AccountMenuAction {
  /** The action's name, such as "Sign out". */
  label: string;
  /** Before the label: an icon from the set, or an element. */
  icon?: IconSlot | undefined;
  /** Runs when the action is chosen, as the menu closes. */
  onSelect: () => void;
}

export interface AccountMenuProps {
  /** The person's full name: the trigger's name, and the menu's heading. */
  name: string;
  /** A line under the name in the menu, such as a role or an email. */
  detail?: ReactNode;
  /** The person's pages and settings, in groups. */
  groups?: ReadonlyArray<AccountMenuGroup>;
  /**
   * The one action that ends the menu, such as Sign out, set apart below
   * the groups in the danger tone.
   */
  finalAction?: AccountMenuAction;
  /**
   * Names the phone's sheet.
   * @default "Account"
   */
  label?: string;
  /** Called as the menu opens and closes. */
  onOpenChange?: (open: boolean) => void;
  /**
   * Draws the links. Defaults to the nearest LinkProvider's, else a plain
   * `<a>`.
   */
  renderLink?: RenderLink;
  /**
   * Read after an external link's label.
   * @default "opens in new tab"
   */
  newTabLabel?: string;
  xstyle?: stylex.StyleXStyles;
}

/** The menu, loaded once the page is idle or on its first press. */
const accountMenuPopup = onDemand(() => import("./account-menu-popup.tsx"));

/**
 * The signed-in person's menu: their avatar and first name in the header,
 * opening their name, their pages and settings in groups, and one final
 * action such as Sign out. A dropdown on a wide screen and a bottom sheet
 * on a phone.
 */
export function AccountMenu({
  name,
  detail,
  groups = [],
  finalAction,
  label = "Account",
  onOpenChange,
  renderLink,
  newTabLabel = "opens in new tab",
  xstyle,
}: AccountMenuProps) {
  const [open, setOpenState] = useState(false);
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };
  const shown = groups.filter((group) => group.items.length > 0);
  const first = name.trim().split(/\s+/)[0] ?? "";
  const menu = useStandIn(accountMenuPopup);
  const triggerId = useId();
  // Named by the full name, in its content rather than a label the avatar's
  // initials would contradict; the first name beside it repeats it for
  // sight alone.
  const face = (
    <>
      <Avatar name={name} size="md" decorative />
      <span aria-hidden="true" {...stylex.props(s.first)}>
        {first}
      </span>
      <span {...stylex.props(visuallyHidden.text)}>{name}</span>
    </>
  );
  if (menu.module === undefined) {
    // Until the menu's module loads, a button with its trigger's markup
    // stands in for the trigger. On a phone the loaded module draws a
    // sheet's trigger in its place, as the menu's own did once the page had
    // hydrated.
    return (
      <Pressable
        xstyle={[s.trigger, xstyle]}
        {...menu.standIn}
        aria-haspopup="menu"
        aria-expanded={false}
        id={triggerId}
      >
        {face}
      </Pressable>
    );
  }
  return (
    <menu.module.AccountMenuPopup
      trigger={
        <Pressable
          ref={menu.trigger}
          xstyle={[s.trigger, xstyle]}
          id={triggerId}
        >
          {face}
        </Pressable>
      }
      open={open}
      setOpen={setOpen}
      name={name}
      detail={detail}
      shown={shown}
      finalAction={finalAction}
      label={label}
      renderLink={renderLink}
      newTabLabel={newTabLabel}
    />
  );
}

// The phone width, at which the trigger keeps only the avatar: the
// window's, or the AppShell's it sits in.
const narrowWindow = "@media (max-width: 639px)";
const narrowShell = "@container ivy-shell (max-width: 639px)";

const s = stylex.create({
  trigger: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    minHeight: size.controlLg,
    paddingBlock: 0,
    paddingInlineStart: 2,
    paddingInlineEnd: { default: 10, [narrowWindow]: 2, [narrowShell]: 2 },
    // On a phone the avatar alone is narrower than a touch target, so the
    // trigger keeps the large control's width (44px on a touch screen).
    // Pressable's own minimum is 0.
    minWidth: {
      default: 0,
      [narrowWindow]: size.controlLg,
      [narrowShell]: size.controlLg,
    },
    justifyContent: "center",
    borderRadius: radius.pill,
    fontWeight: 500,
    whiteSpace: "nowrap",
  },
  first: {
    display: {
      default: "inline",
      [narrowWindow]: "none",
      [narrowShell]: "none",
    },
  },
});
