"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { DragEvent, MouseEvent, PointerEvent } from "react";

// A long press: a finger held still on an element for a moment. On a phone
// it stands in for a right click, opening a menu of what can be done with
// the thing held. See decision 0017.

/** The kinds of pointer a press can come from. */
export type PointerKind = "touch" | "pen" | "mouse";

/** Where and how a long press landed. */
export interface LongPress {
  x: number;
  y: number;
  pointerType: PointerKind;
}

export interface LongPressOptions {
  /** Runs once the pointer has been held still for `delay`. */
  onLongPress: (press: LongPress) => void;
  /**
   * How long the pointer is held, in milliseconds.
   * @default 500
   */
  delay?: number;
  /**
   * How far the pointer may wander, in CSS pixels, before the press is a drag
   * or a scroll instead.
   * @default 10
   */
  tolerance?: number;
  /**
   * The pointers a long press answers. Defaults to touch alone: a mouse has
   * a right click, and a held mouse button is the start of a selection or a
   * drag.
   */
  pointerTypes?: ReadonlyArray<PointerKind>;
  /** A short vibration when the press lands, where the device has one. */
  haptic?: boolean;
  disabled?: boolean;
}

/** Handlers to spread on the element that takes the long press. */
export interface LongPressHandlers<T extends Element> {
  onPointerDown: (event: PointerEvent<T>) => void;
  onPointerMove: (event: PointerEvent<T>) => void;
  onPointerUp: (event: PointerEvent<T>) => void;
  onPointerCancel: (event: PointerEvent<T>) => void;
  onContextMenu: (event: MouseEvent<T>) => void;
  onDragStart: (event: DragEvent<T>) => void;
}

/**
 * How long after a long press is released its own click may still arrive.
 * Past it, a click is someone's next tap or a key press, and is let through.
 */
const clickWindow = 600;

/**
 * Whether `event` happened in the element's own DOM. React bubbles events
 * from a portal through the component tree, so a press in a menu opened from
 * the element reaches the element's handlers too; only its own count.
 */
const ownEvent = (event: { currentTarget: Element; target: EventTarget }) =>
  event.target instanceof Node && event.currentTarget.contains(event.target);

/** Where a long press stands, kept across renders. */
interface PressState {
  timer: ReturnType<typeof setTimeout> | undefined;
  pointer: number | undefined;
  kind: PointerKind;
  x: number;
  y: number;
  /** The long press has fired and its click has not arrived yet. */
  fired: boolean;
  released: ReturnType<typeof setTimeout> | undefined;
  /** Stops waiting for that click. */
  disarm: (() => void) | undefined;
}

/** Keeps an event from its default action and from every other listener. */
function swallowEvent(event: Event) {
  event.preventDefault();
  event.stopPropagation();
}

/**
 * Makes an element answer a long press. Spread the result on it.
 *
 * - A press held still for `delay` runs `onLongPress`, with a short
 *   vibration where the device has one (`navigator.vibrate`; iOS has none,
 *   so it is silent there).
 * - Moving the pointer past `tolerance`, a second finger, or the browser
 *   taking the touch for a scroll cancels it.
 * - The click a long press leaves behind when the finger lifts is
 *   swallowed wherever it lands: on the held link or card, which then does
 *   not open, or on the backdrop of a menu the press opened, which then does
 *   not close. Only that one click: the next press, including one on an
 *   item of that menu, goes through.
 * - The system's own long-press menu, and a drag of a held link, are held
 *   off while a press is under way.
 */
export function useLongPress<T extends Element = HTMLElement>(
  options: LongPressOptions,
): LongPressHandlers<T> {
  const latest = useRef(options);
  useLayoutEffect(() => {
    latest.current = options;
  });
  const state = useRef<PressState>({
    timer: undefined,
    pointer: undefined,
    kind: "touch",
    x: 0,
    y: 0,
    fired: false,
    released: undefined,
    disarm: undefined,
  });

  useEffect(() => {
    const current = state.current;
    return () => {
      clearTimeout(current.timer);
      current.disarm?.();
    };
  }, []);

  return useMemo<LongPressHandlers<T>>(() => {
    const press = state.current;
    const cancel = () => {
      clearTimeout(press.timer);
      press.timer = undefined;
      press.pointer = undefined;
    };
    // Waits, on the whole document, for the click the finger leaves behind.
    // Listening on the window, ahead of the page's own listeners, catches it
    // wherever the lift lands: the press may have put a menu's backdrop
    // under the finger, and that backdrop closes its menu on a click. The
    // mouse events a browser makes up for a lifted finger go the same way,
    // or the menu item under it would light up as if hovered.
    const arm = () => {
      press.disarm?.();
      const mimicked =
        press.kind === "mouse" ? [] : ["mousemove", "mousedown", "mouseup"];
      const swallow = (event: Event) => {
        swallowEvent(event);
        disarm();
      };
      const disarm = () => {
        removeEventListener("click", swallow, true);
        removeEventListener("pointerdown", disarm, true);
        for (const type of mimicked) {
          removeEventListener(type, swallowEvent, true);
        }
        clearTimeout(press.released);
        press.released = undefined;
        press.fired = false;
        press.disarm = undefined;
      };
      addEventListener("click", swallow, true);
      // A new press anywhere: whatever this one left behind is spent.
      addEventListener("pointerdown", disarm, true);
      for (const type of mimicked) {
        addEventListener(type, swallowEvent, true);
      }
      press.fired = true;
      press.disarm = disarm;
    };
    const settle = () => {
      cancel();
      if (press.fired && press.released === undefined) {
        press.released = setTimeout(() => press.disarm?.(), clickWindow);
      }
    };
    const fire = () => {
      press.timer = undefined;
      arm();
      const { onLongPress, haptic: buzz = true } = latest.current;
      if (buzz) {
        haptic();
      }
      onLongPress({ x: press.x, y: press.y, pointerType: press.kind });
    };
    return {
      onPointerDown: (event) => {
        if (!ownEvent(event)) {
          return;
        }
        press.disarm?.();
        cancel();
        const {
          disabled = false,
          delay = 500,
          pointerTypes = ["touch"],
        } = latest.current;
        const kind = event.pointerType;
        if (disabled || !event.isPrimary || !pointerTypes.includes(kind)) {
          return;
        }
        if (kind === "mouse" && event.button !== 0) {
          return;
        }
        press.pointer = event.pointerId;
        press.kind = kind;
        press.x = event.clientX;
        press.y = event.clientY;
        press.timer = setTimeout(fire, delay);
      },
      onPointerMove: (event) => {
        if (event.pointerId !== press.pointer || press.timer === undefined) {
          return;
        }
        const { tolerance = 10 } = latest.current;
        const moved = Math.hypot(
          event.clientX - press.x,
          event.clientY - press.y,
        );
        if (moved > tolerance) {
          cancel();
        }
      },
      onPointerUp: (event) => {
        if (event.pointerId === press.pointer || press.fired) {
          settle();
        }
      },
      onPointerCancel: (event) => {
        if (event.pointerId === press.pointer || press.fired) {
          settle();
        }
      },
      onContextMenu: (event) => {
        // Android raises its own menu on a long press, and some browsers do
        // so before the delay is up: the press answers it instead.
        if (!ownEvent(event)) {
          return;
        }
        if (press.timer !== undefined) {
          event.preventDefault();
          clearTimeout(press.timer);
          fire();
        } else if (press.fired) {
          event.preventDefault();
        }
      },
      onDragStart: (event) => {
        // iOS lifts a held link out to drag elsewhere, which ends the press.
        if (press.timer !== undefined || press.fired) {
          event.preventDefault();
        }
      },
    };
  }, []);
}

/**
 * A short vibration, as a press lands. Returns whether the device took it.
 * Phones without `navigator.vibrate`, iPhones among them, stay silent.
 */
export function haptic(pattern: number | ReadonlyArray<number> = 10): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  // Typed as optional: the DOM's types promise it, iOS's Safari lacks it.
  const device = navigator as { vibrate?: Navigator["vibrate"] };
  if (typeof device.vibrate !== "function") {
    return false;
  }
  try {
    return device.vibrate(typeof pattern === "number" ? pattern : [...pattern]);
  } catch {
    return false;
  }
}
