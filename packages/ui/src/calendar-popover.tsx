"use client";

import { Popover as BasePopover } from "@base-ui/react/popover";
import * as stylex from "@stylexjs/stylex";
import {
  type ReactElement,
  type ReactNode,
  useRef,
  useSyncExternalStore,
} from "react";
import { CalendarFill } from "./calendar.tsx";
import { offstage, popup } from "./popup.ts";
import { Sheet } from "./sheet.tsx";
import { usePortalContainer } from "./theme-scope.tsx";

// Where the date pickers and MonthPicker open their calendar. On a phone a
// popover under the control is cramped and easy to miss, so by default it is
// a sheet from the bottom of the screen, with the calendar filling its width.
// Elsewhere it is a popover on the overlay surface of Select's list, opening
// with focus on the calendar's focused date rather than its first button.
// Popover itself takes no name for the dialog or focus target, so the
// pickers share this one instead.

/**
 * How a picker opens its calendar: `popover` below the control, `sheet` from
 * the bottom of the screen, or `auto`, a sheet on phones and a popover
 * elsewhere.
 */
export type PickerPresentation = "auto" | "popover" | "sheet";

// A phone: a touch screen too narrow for a popover beside the control.
const phoneQuery = "(pointer: coarse) and (max-width: 639px)";

function usePhone(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(phoneQuery);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(phoneQuery).matches,
    () => false,
  );
}

export function CalendarPopover({
  open,
  onOpenChange,
  trigger,
  label,
  presentation = "auto",
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The element that opens it. */
  trigger: ReactElement;
  /** Names the dialog, and titles the sheet. */
  label: string;
  presentation?: PickerPresentation | undefined;
  children: ReactNode;
}) {
  const container = usePortalContainer();
  const surface = useRef<HTMLDivElement>(null);
  const phone = usePhone();
  if (presentation === "sheet" || (presentation === "auto" && phone)) {
    return (
      <Sheet
        side="bottom"
        title={label}
        open={open}
        onOpenChange={onOpenChange}
        trigger={trigger}
      >
        <CalendarFill value>{children}</CalendarFill>
      </Sheet>
    );
  }
  const look = (state: BasePopover.Popup.State) =>
    stylex.props(
      popup.surface,
      s.surface,
      offstage(state.transitionStatus) && popup.hidden,
    );
  return (
    <BasePopover.Root open={open} onOpenChange={onOpenChange}>
      <BasePopover.Trigger render={trigger} />
      <BasePopover.Portal {...(container ? { container } : {})}>
        <BasePopover.Positioner
          side="bottom"
          align="start"
          sideOffset={4}
          collisionPadding={8}
          positionMethod={container ? "fixed" : "absolute"}
          {...stylex.props(popup.positioner)}
        >
          <BasePopover.Popup
            ref={surface}
            aria-label={label}
            initialFocus={() =>
              surface.current?.querySelector<HTMLElement>(
                '[data-day][tabindex="0"], [data-month][tabindex="0"]',
              ) ?? true
            }
            className={(state) => look(state).className}
            style={(state) => look(state).style}
          >
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}

const s = stylex.create({
  surface: {
    width: "max-content",
    minWidth: 0,
    maxHeight: "var(--available-height)",
    padding: 12,
    overflowY: "auto",
  },
});
