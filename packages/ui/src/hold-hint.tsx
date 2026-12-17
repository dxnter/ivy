"use client";

import { Tooltip as BaseTooltip } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import type { RefObject } from "react";

import { offstage, popup, tip } from "./popup.ts";
import { usePortalContainer } from "./theme-scope.tsx";

export interface HoldHintProps {
  /** The held button, which the hint is placed against. */
  anchor: RefObject<HTMLButtonElement | null>;
  /** "Hold to delete" for a button labeled Delete. */
  content: string;
  open: boolean;
}

const look = (state: BaseTooltip.Popup.State) =>
  stylex.props(tip.surface, offstage(state.transitionStatus) && popup.hidden);

/**
 * The hint a held Button shows after a tap: a tooltip above the button,
 * where a finger does not cover it, that opens only when told to. Button
 * loads this module on demand, so Base UI's tooltip reaches an app's bundle
 * only through a held button, and then in a chunk of its own.
 *
 * It is drawn as Tooltip draws its popup, but placed against the button
 * rather than wrapping it, so the button renders the same before the module
 * has loaded and after.
 */
export function HoldHint({ anchor, content, open }: HoldHintProps) {
  const container = usePortalContainer();
  return (
    <BaseTooltip.Root open={open}>
      <BaseTooltip.Portal {...(container ? { container } : {})}>
        <BaseTooltip.Positioner
          anchor={anchor}
          side="top"
          align="center"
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
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}
