"use client";

import * as stylex from "@stylexjs/stylex";
import { Fragment, useState } from "react";

import { AppMark, appMarkSizes } from "./app-mark.tsx";
import type { AppMarkArt } from "./app-mark.tsx";
import { Button } from "./button.tsx";
import { iconCheck, iconLayoutGrid } from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import type { RenderLink } from "./link.tsx";
import { Menu, MenuGroup, MenuLinkItem, MenuSeparator } from "./menu.tsx";
import { Skeleton } from "./skeleton.tsx";
import { color } from "./tokens.stylex.ts";

// The header's menu of sibling apps: where to go. Rows rather than a grid,
// so a name of any length stays readable and the arrow keys move as the
// rows look. It belongs in AppShell's `switcher`, before the account menu.

/** One app the switcher lists. */
export interface AppSwitcherItem {
  /** The app's name, the row's label. */
  name: string;
  /** Where the app opens. */
  href: string;
  /** The app's mark, drawn on its tile. See AppMark. */
  mark?: AppMarkArt | undefined;
  /** The app being used. Checked in the accent and set `aria-current`. */
  current?: boolean;
}

/** Apps under an optional heading, such as "Admin". */
export interface AppSwitcherGroup {
  /** A heading above the group's apps. */
  label?: string;
  apps: ReadonlyArray<AppSwitcherItem>;
}

export interface AppSwitcherProps {
  /** The apps, as one list or in groups set apart by a line. */
  apps: ReadonlyArray<AppSwitcherItem> | ReadonlyArray<AppSwitcherGroup>;
  /**
   * The trigger's label, shown beside its grid icon on a wide screen and
   * spoken alone on a phone, where the icon stands for it.
   * @default "Apps"
   */
  label?: string;
  /**
   * Draws skeleton rows after the apps given so far and marks the list
   * busy, while the app reads which apps to list.
   */
  loading?: boolean;
  /**
   * Called as the menu opens and closes, so an app can read its list only
   * while the menu is open.
   */
  onOpenChange?: (open: boolean) => void;
  /**
   * Draws the rows' links. Defaults to the nearest LinkProvider's. Pass a
   * plain `<a>` to make every row a full page load, as a move to another
   * app usually is.
   */
  renderLink?: RenderLink;
  xstyle?: stylex.StyleXStyles;
}

const isGrouped = (
  apps: AppSwitcherProps["apps"],
): apps is ReadonlyArray<AppSwitcherGroup> => {
  const first = apps[0];
  return first !== undefined && "apps" in first;
};

/** A row's tile: the launcher's, at a menu row's size. */
const rowMark = "md" as const;

/**
 * A menu of the apps a person can move between, behind a grid icon and
 * "Apps" in the header: each app's mark and name, as a link, and a check on
 * the one in use.
 */
export function AppSwitcher({
  apps,
  label = "Apps",
  loading = false,
  onOpenChange,
  renderLink,
  xstyle,
}: AppSwitcherProps) {
  const [open, setOpen] = useState(false);
  const groups: ReadonlyArray<AppSwitcherGroup> = isGrouped(apps)
    ? apps
    : [{ apps }];
  const trigger = (
    <Button variant="ghost" icon={iconLayoutGrid} xstyle={s.trigger}>
      <span {...stylex.props(s.triggerLabel)}>{label}</span>
    </Button>
  );
  // One placeholder row after the apps already listed, or three for a list
  // that has none yet.
  const listed = groups.some((group) => group.apps.length > 0);
  const pending = Array.from({ length: listed ? 1 : 3 }, (_, index) => (
    <span key={index} aria-hidden="true" {...stylex.props(s.pending)}>
      <Skeleton
        shape="block"
        width={appMarkSizes[rowMark]}
        height={appMarkSizes[rowMark]}
      />
      <Skeleton shape="text" width={index % 2 === 0 ? 96 : 72} />
    </span>
  ));
  return (
    <Menu
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        onOpenChange?.(next);
      }}
      trigger={trigger}
      align="end"
      xstyle={[s.menu, xstyle]}
    >
      {groups.map((group, index) => (
        // oxlint-disable-next-line react/no-array-index-key -- groups are given in order
        <Fragment key={index}>
          {index > 0 && <MenuSeparator />}
          <MenuGroup
            label={group.label}
            {...(loading && index === groups.length - 1
              ? { "aria-busy": true }
              : {})}
          >
            {group.apps.map((app) => (
              <MenuLinkItem
                key={app.href}
                href={app.href}
                icon={
                  <AppMark name={app.name} mark={app.mark} size={rowMark} />
                }
                {...(renderLink === undefined ? {} : { renderLink })}
                {...(app.current
                  ? {
                      "aria-current": "page" as const,
                      shortcut: (
                        <Icon icon={iconCheck} size="md" xstyle={s.check} />
                      ),
                    }
                  : {})}
              >
                {app.name}
              </MenuLinkItem>
            ))}
            {loading && index === groups.length - 1 && pending}
          </MenuGroup>
        </Fragment>
      ))}
    </Menu>
  );
}

// The phone width, at which the trigger keeps only its icon: the window's,
// or the AppShell's it sits in.
const narrowWindow = "@media (max-width: 639px)";
const narrowShell = "@container ivy-shell (max-width: 639px)";

const s = stylex.create({
  // On a phone the trigger is a square around its icon. Merged after the
  // Button's own styles, this sets every value it changes: a null default
  // would drop the Button's padding instead of keeping it.
  trigger: {
    paddingInline: { default: 12, [narrowWindow]: 0, [narrowShell]: 0 },
    aspectRatio: { default: "auto", [narrowWindow]: "1", [narrowShell]: "1" },
  },
  // The label is spoken on a phone, where it is not drawn.
  triggerLabel: {
    position: {
      default: null,
      [narrowWindow]: "absolute",
      [narrowShell]: "absolute",
    },
    width: { default: null, [narrowWindow]: 1, [narrowShell]: 1 },
    height: { default: null, [narrowWindow]: 1, [narrowShell]: 1 },
    overflow: {
      default: null,
      [narrowWindow]: "hidden",
      [narrowShell]: "hidden",
    },
    clipPath: {
      default: null,
      [narrowWindow]: "inset(50%)",
      [narrowShell]: "inset(50%)",
    },
    whiteSpace: "nowrap",
  },
  menu: { minWidth: 220, maxWidth: "min(320px, calc(100vw - 32px))" },
  check: { color: color.accentText },
  pending: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    paddingBlock: 4,
    paddingInline: 8,
  },
});
