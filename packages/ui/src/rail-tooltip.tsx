"use client";

import type { ReactElement, ReactNode } from "react";

import { Tooltip } from "./tooltip.tsx";

export interface RailTooltipProps {
  /** The name of the rail item or the fold toggle. */
  content: ReactNode;
  /** The trigger: a rail item's link or the fold toggle's button. */
  children: ReactElement;
}

/**
 * The tooltip at the inline end of an item in AppShell's icon rail, or of
 * the button that folds the sidebar, which names it. AppShell loads this
 * module on demand, so Base UI's tooltip reaches an app's bundle in a chunk
 * of its own, loaded once the page is idle or on the first hover or focus
 * of a rail item.
 */
export function RailTooltip({ content, children }: RailTooltipProps) {
  return (
    <Tooltip content={content} side="inline-end">
      {children}
    </Tooltip>
  );
}
