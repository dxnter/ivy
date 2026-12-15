"use client";

import { PreviewCard as BasePreviewCard } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import { panel } from "./popover.tsx";
import { offstage, popup } from "./popup.ts";
import { usePortalContainer } from "./theme-scope.tsx";

type RootProps = ComponentProps<typeof BasePreviewCard.Root>;
type PositionerProps = ComponentProps<typeof BasePreviewCard.Positioner>;

export interface PreviewCardProps extends Pick<
  RootProps,
  "open" | "defaultOpen" | "onOpenChange"
> {
  /**
   * The link whose target the card shows, usually a Link. It must take a
   * ref and props.
   */
  trigger: ReactElement;
  /** The preview: a person, a record or a page, in a few lines. */
  children: ReactNode;
  /**
   * Milliseconds the pointer rests on the link, or keyboard focus stays on
   * it, before the card opens. Longer than a Tooltip's 500, so a pointer
   * crossing a paragraph of links opens nothing.
   * @default 600
   */
  delay?: number;
  /**
   * Milliseconds before the card closes once the pointer leaves, time
   * enough to move onto the card.
   * @default 300
   */
  closeDelay?: number;
  /**
   * The side of the link it opens on. It moves to stay on screen.
   * @default "bottom"
   */
  side?: PositionerProps["side"];
  /**
   * How it lines up with the link along that side.
   * @default "center"
   */
  align?: PositionerProps["align"];
  /** Styles for the card's surface, such as its width. */
  xstyle?: stylex.StyleXStyles;
}

/**
 * A preview of where a link goes, such as a person, a record or a page,
 * shown while the link is hovered or has keyboard focus. A touch opens
 * nothing and follows the link.
 */
export function PreviewCard({
  trigger,
  children,
  delay = 600,
  closeDelay = 300,
  side = "bottom",
  align = "center",
  xstyle,
  ...root
}: PreviewCardProps) {
  const container = usePortalContainer();
  const look = (state: BasePreviewCard.Popup.State) =>
    stylex.props(
      popup.surface,
      panel.surface,
      offstage(state.transitionStatus) && popup.hidden,
      xstyle,
    );
  return (
    <BasePreviewCard.Root {...root}>
      <BasePreviewCard.Trigger
        render={trigger}
        delay={delay}
        closeDelay={closeDelay}
      />
      <BasePreviewCard.Portal {...(container ? { container } : {})}>
        <BasePreviewCard.Positioner
          side={side}
          align={align}
          sideOffset={6}
          collisionPadding={8}
          positionMethod={container ? "fixed" : "absolute"}
          {...stylex.props(popup.positioner)}
        >
          <BasePreviewCard.Popup
            className={(state) => look(state).className}
            style={(state) => look(state).style}
          >
            {children}
          </BasePreviewCard.Popup>
        </BasePreviewCard.Positioner>
      </BasePreviewCard.Portal>
    </BasePreviewCard.Root>
  );
}
