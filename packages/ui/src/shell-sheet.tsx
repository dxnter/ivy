"use client";

import { useEffect, useState } from "react";
import type { ReactNode, RefObject } from "react";

import { Sheet } from "./sheet.tsx";

export interface ShellSheetProps {
  /** The shell's menu button, which opens the sheet and takes focus back. */
  trigger: RefObject<HTMLButtonElement | null>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Names the sheet, as the navigation's landmark is named. */
  title: string;
  children: ReactNode;
}

/**
 * The sheet AppShell opens from its menu button on a narrow shell. AppShell
 * loads this module on demand, so Base UI's drawer reaches an app's bundle
 * in a chunk of its own, loaded once the page is idle or on the menu
 * button's first press, focus or key.
 *
 * It sits beside the menu button rather than around it, so the button is
 * the same element before the module has loaded and after; the button opens
 * the sheet through `open`, and the sheet returns focus to it. It mounts
 * closed and opens a frame later, so a sheet asked for before its module
 * arrived still slides in.
 */
export function ShellSheet({
  trigger,
  open,
  onOpenChange,
  title,
  children,
}: ShellSheetProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <Sheet
      side="left"
      size="sm"
      open={open && mounted}
      onOpenChange={onOpenChange}
      title={title}
      hideTitle
      finalFocus={trigger}
    >
      {children}
    </Sheet>
  );
}
