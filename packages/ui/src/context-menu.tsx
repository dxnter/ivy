"use client";

import { Menu as BaseMenu } from "@base-ui/react/menu";
import * as stylex from "@stylexjs/stylex";
import {
  type ComponentProps,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { MenuPopup } from "./menu.tsx";
import { useLongPress } from "./press.ts";
import { useControlled } from "./use-controlled.ts";

// The actions for one thing on the screen, such as a card in a list, opened
// by holding it on a touch screen, by a right click, or by a button drawn on
// it for a mouse and the keyboard. The same items either way. See decision
// 0017.

type PositionerProps = ComponentProps<typeof BaseMenu.Positioner>;
type PopupProps = ComponentProps<typeof BaseMenu.Popup>;
type Anchor = NonNullable<PositionerProps["anchor"]>;

export interface ContextMenuProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** What is held or right clicked: a card, a row, a tile. */
  children: ReactNode;
  /** The menu's items: MenuItem, MenuLinkItem, MenuSeparator and the rest. */
  items: ReactNode;
  /**
   * A button that opens the same menu for a mouse and the keyboard, usually
   * an IconButton placed over the content. A long press opens the menu
   * beside it. Without one, the menu opens beside the content, and only a
   * long press, a right click or the keyboard's menu key reach it.
   */
  trigger?: ReactElement;
  side?: PositionerProps["side"];
  align?: PositionerProps["align"];
  /** How long a finger is held, in milliseconds. Defaults to 500. */
  delay?: number;
  /** Turns the long press and right click off; the trigger still opens. */
  disabled?: boolean;
  /**
   * Where focus goes on close. Defaults to the trigger, or to the content.
   * Give it somewhere else when an item removes the thing the menu is for,
   * as deleting a card: a list's heading, or the card that takes its place.
   */
  finalFocus?: PopupProps["finalFocus"];
  /** Styles for the box around the content, such as its grid placement. */
  xstyle?: stylex.StyleXStyles;
}

/**
 * Opens a menu of actions for the content it wraps: a long press on a touch
 * screen, a right click, the keyboard's menu key, or its `trigger` button.
 * A long press feels like iOS's own: a short vibration where the device has
 * one, the menu beside the thing held, and the tap the finger leaves behind
 * neither opens the content underneath nor lands on an item. The next tap,
 * on an item or anywhere else, works as usual.
 *
 * The wrapper is a StyleX default marker, so the content can show its
 * trigger on hover with `stylex.when.ancestor(":hover")`.
 */
export function ContextMenu({
  children,
  items,
  trigger,
  side = "bottom",
  align = "end",
  delay = 500,
  disabled = false,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  finalFocus,
  xstyle,
}: ContextMenuProps) {
  const [open, setOpenState] = useControlled(openProp, defaultOpen);
  const region = useRef<HTMLDivElement>(null);
  // What the menu opens beside: the trigger (no anchor), the content, or
  // the point a right click landed on.
  const [anchor, setAnchor] = useState<Anchor | undefined>(undefined);
  const [atPointer, setAtPointer] = useState(false);
  // The finger that opened the menu is still down: the menu takes no touch
  // until it lifts, so the release cannot choose the item beneath it.
  const [held, setHeld] = useState(false);

  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };
  const openBeside = (at: Anchor | undefined, pointer = false) => {
    setAnchor(at);
    setAtPointer(pointer);
    setOpen(true);
  };

  const longPress = useLongPress<HTMLDivElement>({
    delay,
    disabled,
    onLongPress: () => {
      setHeld(true);
      openBeside(
        trigger === undefined ? (region.current ?? undefined) : undefined,
      );
    },
  });

  useEffect(() => {
    if (!held) return;
    const lift = () => setHeld(false);
    addEventListener("pointerup", lift, true);
    addEventListener("pointercancel", lift, true);
    return () => {
      removeEventListener("pointerup", lift, true);
      removeEventListener("pointercancel", lift, true);
    };
  }, [held]);

  const onContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    longPress.onContextMenu(event);
    if (event.defaultPrevented || disabled) return;
    if (!(event.target instanceof Node)) return;
    if (!event.currentTarget.contains(event.target)) return;
    event.preventDefault();
    // A right click opens at the pointer, hanging from it as a desktop's
    // context menu does; the keyboard's menu key opens beside the trigger
    // or the content.
    const { clientX: x, clientY: y } = event;
    if (event.button === 2 && (x !== 0 || y !== 0))
      openBeside(
        { getBoundingClientRect: () => DOMRect.fromRect({ x, y }) },
        true,
      );
    else
      openBeside(
        trigger === undefined ? (region.current ?? undefined) : undefined,
      );
  };

  return (
    <BaseMenu.Root
      open={open}
      onOpenChange={(next, details) => {
        if (!next) setHeld(false);
        // The trigger's own press opens beside the trigger.
        if (next && details.reason === "trigger-press") {
          setAnchor(undefined);
          setAtPointer(false);
        }
        setOpen(next);
      }}
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a long press and a right click are shortcuts; the trigger and the menu key are the keyboard's way in. */}
      <div
        ref={region}
        {...longPress}
        onContextMenu={onContextMenu}
        {...stylex.props(s.region, stylex.defaultMarker(), xstyle)}
      >
        {children}
        {trigger !== undefined && <BaseMenu.Trigger render={trigger} />}
      </div>
      <MenuPopup
        side={atPointer ? "bottom" : side}
        align={atPointer ? "start" : align}
        sideOffset={atPointer ? 2 : 4}
        anchor={anchor}
        finalFocus={finalFocus}
        xstyle={held && s.held}
      >
        {/* With its items in a list, a menu opened by a long press or a
            right click focuses the list, not its first item: nothing looks
            chosen under the finger. A key press still highlights an item,
            which draws the focus ring; the list itself draws none. */}
        <BaseMenu.List {...stylex.props(s.list)}>{items}</BaseMenu.List>
      </MenuPopup>
    </BaseMenu.Root>
  );
}

const s = stylex.create({
  region: {
    position: "relative",
    // No link preview or image menu from iOS under a held finger.
    WebkitTouchCallout: "none",
  },
  held: { pointerEvents: "none" },
  list: { outline: "none" },
});
