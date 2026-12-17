"use client";

import * as stylex from "@stylexjs/stylex";
import { Fragment } from "react";
import type { ReactElement } from "react";

import { AppMark, appMarkSizes } from "./app-mark.tsx";
import type { AppSwitcherGroup } from "./app-switcher.tsx";
import { iconCheck } from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import type { RenderLink } from "./link.tsx";
import { Menu, MenuGroup, MenuLinkItem, MenuSeparator } from "./menu.tsx";
import { Skeleton } from "./skeleton.tsx";
import { color } from "./tokens.stylex.ts";

export interface AppSwitcherMenuProps {
  /** The switcher's button, which becomes the menu's trigger. */
  trigger: ReactElement;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: ReadonlyArray<AppSwitcherGroup>;
  loading: boolean;
  renderLink: RenderLink | undefined;
  xstyle: stylex.StyleXStyles | undefined;
}

/** A row's tile: the launcher's, at a menu row's size. */
const rowMark = "md" as const;

/**
 * AppSwitcher's menu. AppSwitcher loads this module on demand, so Base UI's
 * menu reaches an app's bundle in a chunk of its own, loaded once the page
 * is idle or on the switcher's first press, focus or key.
 */
export function AppSwitcherMenu({
  trigger,
  open,
  onOpenChange,
  groups,
  loading,
  renderLink,
  xstyle,
}: AppSwitcherMenuProps) {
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
      onOpenChange={onOpenChange}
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

const s = stylex.create({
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
