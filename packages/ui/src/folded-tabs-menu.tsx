"use client";

import type { ReactElement, ReactNode } from "react";

import { Menu, MenuRadioGroup, MenuRadioItem } from "./menu.tsx";

/** A tab folded into the More menu, at its index among all the tabs. */
export interface FoldedTab {
  key: string | null;
  index: number;
  label: ReactNode;
  count: ReactNode;
  disabled: boolean;
}

export interface FoldedTabsMenuProps {
  /** The More button, which becomes the menu's trigger. */
  trigger: ReactElement;
  tabs: ReadonlyArray<FoldedTab>;
  /** The index of the open tab while it is folded, else null. */
  value: number | null;
  /** Opens the tab at this index. */
  onChoose: (index: number) => void;
}

/**
 * The More menu a row of tabs folds the tabs that do not fit into. Tabs
 * loads this module on demand, so Base UI's menu reaches an app's bundle in
 * a chunk of its own, loaded once the page is idle or on the More button's
 * first press, focus or key.
 */
export function FoldedTabsMenu({
  trigger,
  tabs,
  value,
  onChoose,
}: FoldedTabsMenuProps) {
  return (
    <Menu align="end" trigger={trigger}>
      <MenuRadioGroup value={value} onValueChange={onChoose}>
        {tabs.map((tab) => (
          <MenuRadioItem
            key={tab.key}
            value={tab.index}
            closeOnClick
            disabled={tab.disabled}
            shortcut={tab.count}
          >
            {tab.label}
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
    </Menu>
  );
}
