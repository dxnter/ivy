"use client";

import { Tooltip as BaseTooltip } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import { Kbd } from "./kbd.tsx";
import { tip } from "./popover.tsx";
import { offstage, popup } from "./popup.ts";
import { usePortalContainer } from "./theme-scope.tsx";

type PositionerProps = ComponentProps<typeof BaseTooltip.Positioner>;

export interface TooltipProps {
  /** The hint. Keep it to a few words; it is not read on touch screens. */
  content: ReactNode;
  /** Keys that do the same thing, shown after the hint: `["⌘", "K"]`. */
  shortcut?: ReadonlyArray<string>;
  /** The element the tooltip describes. It must take a ref and props. */
  children: ReactElement;
  /** @default "top" */
  side?: PositionerProps["side"];
  /** @default "center" */
  align?: PositionerProps["align"];
  /** Milliseconds before it opens. Within a provider, the provider's wins. */
  delay?: number;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
}

const look = (state: BaseTooltip.Popup.State) =>
  stylex.props(tip.surface, offstage(state.transitionStatus) && popup.hidden);

/**
 * A hint shown on hover and keyboard focus, such as the name of an icon
 * button. Never put the only copy of important information in one.
 */
export function Tooltip({
  content,
  shortcut,
  children,
  side = "top",
  align = "center",
  delay,
  open,
  defaultOpen,
  onOpenChange,
  disabled,
}: TooltipProps) {
  const container = usePortalContainer();
  return (
    <BaseTooltip.Root
      {...(open === undefined ? {} : { open })}
      {...(defaultOpen === undefined ? {} : { defaultOpen })}
      {...(onOpenChange === undefined
        ? {}
        : { onOpenChange: (next: boolean) => onOpenChange(next) })}
      {...(disabled === undefined ? {} : { disabled })}
    >
      <BaseTooltip.Trigger
        render={children}
        {...(delay === undefined ? {} : { delay })}
      />
      <BaseTooltip.Portal {...(container ? { container } : {})}>
        <BaseTooltip.Positioner
          side={side}
          align={align}
          sideOffset={6}
          collisionPadding={8}
          positionMethod={container ? "fixed" : "absolute"}
          {...stylex.props(popup.positioner)}
        >
          <BaseTooltip.Popup
            className={(state) => look(state).className}
            style={(state) => look(state).style}
          >
            {content}
            {shortcut !== undefined && shortcut.length > 0 && (
              <span {...stylex.props(s.keys)}>
                {shortcut.map((key) => (
                  <Kbd key={key}>{key}</Kbd>
                ))}
              </span>
            )}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}

export interface TooltipProviderProps {
  /**
   * Milliseconds before the first tooltip opens.
   * @default 500
   */
  delay?: number;
  /**
   * Milliseconds before a tooltip closes once left.
   * @default 0
   */
  closeDelay?: number;
  children: ReactNode;
}

/**
 * Shares one delay across the tooltips inside, so moving from one trigger to
 * the next opens the next at once. Wrap an app or a toolbar in one.
 */
export function TooltipProvider({
  delay = 500,
  closeDelay = 0,
  children,
}: TooltipProviderProps) {
  return (
    <BaseTooltip.Provider delay={delay} closeDelay={closeDelay}>
      {children}
    </BaseTooltip.Provider>
  );
}

const s = stylex.create({
  keys: { display: "inline-flex", gap: 2, marginInlineEnd: -4 },
});
