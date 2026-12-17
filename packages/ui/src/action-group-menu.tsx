"use client";

import type { ReactElement } from "react";

import { Menu, MenuItem, MenuLinkItem } from "./menu.tsx";
import type { GroupAction } from "./page-header.tsx";

export interface ActionGroupMenuProps {
  /** The More button, which becomes the menu's trigger. */
  trigger: ReactElement;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The actions that did not fit beside the others. */
  actions: ReadonlyArray<GroupAction>;
}

/**
 * The menu ActionGroup moves its actions into as it narrows. ActionGroup
 * loads this module on demand, so Base UI's menu reaches an app's bundle in
 * a chunk of its own, loaded once the page is idle or on the More button's
 * first press, focus or key.
 */
export function ActionGroupMenu({
  trigger,
  open,
  onOpenChange,
  actions,
}: ActionGroupMenuProps) {
  return (
    <Menu align="end" open={open} onOpenChange={onOpenChange} trigger={trigger}>
      {actions.map((action) =>
        action.href !== undefined && !action.disabled ? (
          <MenuLinkItem key={action.id} icon={action.icon} href={action.href}>
            {action.label}
          </MenuLinkItem>
        ) : (
          <MenuItem
            key={action.id}
            icon={action.icon}
            tone={action.danger ? "danger" : "default"}
            disabled={action.disabled ?? false}
            {...(action.onClick ? { onClick: action.onClick } : {})}
          >
            {action.label}
          </MenuItem>
        ),
      )}
    </Menu>
  );
}
