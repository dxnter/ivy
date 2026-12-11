"use client";

import { Popover as BasePopover } from "@base-ui/react/popover";
import * as stylex from "@stylexjs/stylex";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { IconButton } from "./button.tsx";
import { iconX } from "./icon-set.ts";
import { media } from "./media.stylex.ts";
import { offstage, popup } from "./popup.ts";
import { usePortalContainer } from "./theme-scope.tsx";
import { color, radius, shadow, text } from "./tokens.stylex.ts";

type RootProps = ComponentProps<typeof BasePopover.Root>;
type PositionerProps = ComponentProps<typeof BasePopover.Positioner>;
type PopupProps = ComponentProps<typeof BasePopover.Popup>;

export interface PopoverProps
  extends Pick<
    RootProps,
    "open" | "defaultOpen" | "onOpenChange" | "onOpenChangeComplete" | "modal"
  > {
  /** The element that opens the popover, usually a Button. */
  trigger: ReactElement;
  /** A heading that names the popover for assistive tech. */
  title?: ReactNode;
  description?: ReactNode;
  side?: PositionerProps["side"];
  align?: PositionerProps["align"];
  /** Opens while the trigger is hovered, as well as on click. */
  openOnHover?: boolean;
  /** Shows a close button in the corner. */
  closeButton?: boolean;
  initialFocus?: PopupProps["initialFocus"];
  xstyle?: stylex.StyleXStyles;
  children?: ReactNode;
}

/**
 * Content anchored to a trigger: a short form, details, or options that do
 * not fit a menu. It closes on Escape or a click outside, and focus returns
 * to the trigger.
 */
export function Popover({
  trigger,
  title,
  description,
  side = "bottom",
  align = "center",
  openOnHover = false,
  closeButton = false,
  initialFocus,
  xstyle,
  children,
  ...root
}: PopoverProps) {
  const container = usePortalContainer();
  const look = (state: BasePopover.Popup.State) =>
    stylex.props(
      popup.surface,
      s.surface,
      offstage(state.transitionStatus) && popup.hidden,
      xstyle,
    );
  return (
    <BasePopover.Root {...root}>
      <BasePopover.Trigger render={trigger} openOnHover={openOnHover} />
      <BasePopover.Portal {...(container ? { container } : {})}>
        <BasePopover.Positioner
          side={side}
          align={align}
          sideOffset={6}
          collisionPadding={8}
          positionMethod={container ? "fixed" : "absolute"}
          {...stylex.props(popup.positioner)}
        >
          <BasePopover.Popup
            {...(initialFocus === undefined ? {} : { initialFocus })}
            className={(state) => look(state).className}
            style={(state) => look(state).style}
          >
            {(title != null || closeButton) && (
              <div {...stylex.props(s.header)}>
                {title != null && (
                  <BasePopover.Title {...stylex.props(s.title)}>
                    {title}
                  </BasePopover.Title>
                )}
                {closeButton && (
                  <BasePopover.Close
                    render={
                      <IconButton
                        label="Close"
                        size="sm"
                        xstyle={s.close}
                        icon={iconX}
                      />
                    }
                  />
                )}
              </div>
            )}
            {description != null && (
              <BasePopover.Description {...stylex.props(s.description)}>
                {description}
              </BasePopover.Description>
            )}
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}

const s = stylex.create({
  surface: {
    gap: 8,
    minWidth: 0,
    width: "max-content",
    maxWidth: "min(320px, var(--available-width))",
    maxHeight: "var(--available-height)",
    padding: 14,
    overflowY: "auto",
  },
  header: { display: "flex", alignItems: "flex-start", gap: 8 },
  title: {
    flexGrow: 1,
    margin: 0,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    fontWeight: 600,
  },
  close: { marginBlock: -4, marginInlineEnd: -6, marginInlineStart: "auto" },
  description: { margin: 0, color: color.textSecondary },
});

// Exported for Tooltip, which draws a smaller version of the same surface.
export const tip = stylex.create({
  surface: {
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    gap: 8,
    maxWidth: "min(240px, var(--available-width))",
    paddingBlock: 4,
    paddingInline: 8,
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceOverlay,
    color: color.textPrimary,
    boxShadow: shadow.overlay,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    transformOrigin: "var(--transform-origin)",
    transitionProperty: "opacity, transform",
    transitionDuration: {
      default: "100ms",
      [media.reducedMotion]: "0s",
    },
  },
});
