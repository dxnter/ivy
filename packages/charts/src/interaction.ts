import { useRef, useState } from "react";
import type { FocusEvent, KeyboardEvent, PointerEvent } from "react";

// How a reader points at a chart's marks. A chart has one readout, and it
// belongs to what is under the pointer or holds the keyboard's focus,
// nothing else. A mouse reads what it hovers and lets go as it leaves; a
// touch reads where it lands and keeps it, since a finger has no hover; the
// keyboard moves through the marks with the arrow keys from one tab stop.

/** Whether focus came from the keyboard: only it shows the focus ring. */
function focusVisible(element: Element): boolean {
  try {
    return element.matches(":focus-visible");
  } catch {
    // An environment without the selector: assume the keyboard.
    return true;
  }
}

export interface MarksOptions {
  /** Every mark's key, in reading order. */
  keys: ReadonlyArray<string>;
  /**
   * Where a key press moves focus from `current`, or undefined to leave
   * the key alone. Defaults to the previous and next mark in reading order
   * on the arrow keys, and the first and last on Home and End.
   */
  move?: (current: string, key: string) => string | undefined;
  /** The mark that takes the tab stop before any is chosen. */
  initial?: string | undefined;
}

export interface Marks {
  /** The mark the readout reports: hovered, tapped or focused. */
  active: string | null;
  /** The mark that shows the focus ring: focused from the keyboard. */
  ring: string | null;
  /**
   * Spread on the element around the marks. A finger reads the mark it
   * lands on and scrubs across marks as it drags sideways; give the element
   * `touch-action: pan-y` so a vertical drag still scrolls the page.
   */
  container: {
    onPointerDown: (event: PointerEvent<Element>) => void;
    onPointerMove: (event: PointerEvent<Element>) => void;
    onPointerLeave: (event: PointerEvent<Element>) => void;
  };
  /** Spread on each mark: its tab stop, pointer and keyboard handling. */
  mark: (key: string) => {
    tabIndex: number;
    "data-mark": string;
    ref: (node: HTMLElement | SVGElement | null) => void;
    onPointerEnter: (event: PointerEvent<Element>) => void;
    onFocus: (event: FocusEvent<Element>) => void;
    onBlur: () => void;
    onKeyDown: (event: KeyboardEvent<Element>) => void;
  };
}

/** Steps through keys in order: the default for `MarksOptions.move`. */
export function linearMove(
  keys: ReadonlyArray<string>,
): (current: string, key: string) => string | undefined {
  return (current, key) => {
    const at = keys.indexOf(current);
    switch (key) {
      case "ArrowRight":
      case "ArrowDown":
        return keys[Math.min(keys.length - 1, at + 1)];
      case "ArrowLeft":
      case "ArrowUp":
        return keys[Math.max(0, at - 1)];
      case "Home":
        return keys[0];
      case "End":
        return keys.at(-1);
      default:
        return undefined;
    }
  };
}

/**
 * Discrete marks, such as dots, cells and tiles, that a reader inspects one
 * at a time. One mark holds the tab stop (a roving tab index), so a chart
 * of hundreds of marks is one stop in the page's tab order.
 */
export function useMarks({ keys, move, initial }: MarksOptions): Marks {
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [ring, setRing] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const nodes = useRef(new Map<string, HTMLElement | SVGElement>());
  const first = keys[0] ?? "";
  const stop =
    chosen !== null && keys.includes(chosen)
      ? chosen
      : initial !== undefined && keys.includes(initial)
        ? initial
        : first;
  const step = move ?? linearMove(keys);
  const scrub = (event: PointerEvent<Element>) => {
    const under = document
      .elementFromPoint?.(event.clientX, event.clientY)
      ?.closest("[data-mark]")
      ?.getAttribute("data-mark");
    if (under != null && keys.includes(under)) {
      setHovered(under);
    }
  };
  return {
    active: hovered ?? focused,
    ring,
    container: {
      onPointerDown: (event) => {
        if (event.pointerType !== "mouse") {
          scrub(event);
        }
      },
      onPointerMove: (event) => {
        // A touch pointer is captured by where it landed, so the mark under
        // the finger is found by position.
        if (event.pointerType !== "mouse" && event.buttons > 0) {
          scrub(event);
        }
      },
      onPointerLeave: (event) => {
        // A finger has no hover: what it tapped stays read until the next tap.
        if (event.pointerType === "mouse") {
          setHovered(null);
        }
      },
    },
    mark: (key) => ({
      tabIndex: key === stop ? 0 : -1,
      "data-mark": key,
      ref: (node) => {
        if (node) {
          nodes.current.set(key, node);
        } else {
          nodes.current.delete(key);
        }
      },
      onPointerEnter: (event) => {
        if (event.pointerType === "mouse") {
          setHovered(key);
        }
      },
      onFocus: (event) => {
        setFocused(key);
        setChosen(key);
        setRing(focusVisible(event.currentTarget) ? key : null);
      },
      onBlur: () => {
        setFocused(null);
        setRing(null);
      },
      onKeyDown: (event) => {
        const next = step(key, event.key);
        if (next === undefined) {
          return;
        }
        event.preventDefault();
        // Moving by key is the keyboard's reading, so the pointer's lets go.
        setHovered(null);
        nodes.current.get(next)?.focus();
      },
    }),
  };
}

/** A key that moves an inspection along a plot. */
export type InspectionKey = "ArrowLeft" | "ArrowRight" | "Home" | "End";

// Up and down move along a plot whose categories run down the page.
const inspectionKeys = new Map<string, InspectionKey>([
  ["ArrowLeft", "ArrowLeft"],
  ["ArrowRight", "ArrowRight"],
  ["Home", "Home"],
  ["End", "End"],
]);
const verticalKeys = new Map<string, InspectionKey>([
  ...inspectionKeys,
  ["ArrowUp", "ArrowLeft"],
  ["ArrowDown", "ArrowRight"],
]);

/**
 * A continuous plot, such as a line over time, inspected at any point along
 * it: a mouse reads where it hovers and lets go as it leaves; a touch reads
 * where it lands and follows a horizontal drag, giving a vertical one back
 * to the page's scroll; the arrow keys, Home and End move along the plot
 * while it has focus, and Escape lets go. `pick` names what is under the
 * pointer and `step` where a key moves the selection.
 */
export function useInspection<T>({
  pick,
  step,
  vertical = false,
}: {
  pick: (event: PointerEvent<Element>) => T | null;
  step: (selected: T | null, key: InspectionKey) => T | null;
  /** Whether the plot runs down the page, so up and down move along it. */
  vertical?: boolean;
}) {
  const gesture = useRef<{
    x: number;
    y: number;
    previous: T | null;
    direction: "pending" | "horizontal" | "vertical";
  } | null>(null);
  const [keyboard, setKeyboard] = useState(false);
  const [ring, setRing] = useState(false);
  const [selected, setSelected] = useState<T | null>(null);
  const inspect = (event: PointerEvent<Element>) => {
    const picked = pick(event);
    if (picked !== null) {
      setSelected(picked);
    }
  };
  return {
    selected,
    /** Whether the keyboard chose the selection: only then is it announced. */
    keyboard,
    /** Whether the plot has keyboard focus and shows the ring. */
    ring,
    handlers: {
      onPointerDown: (event: PointerEvent<Element>) => {
        setKeyboard(false);
        gesture.current = {
          x: event.clientX,
          y: event.clientY,
          previous: selected,
          direction: "pending",
        };
        inspect(event);
      },
      onPointerMove: (event: PointerEvent<Element>) => {
        if (event.pointerType === "mouse" && !gesture.current) {
          setKeyboard(false);
          inspect(event);
          return;
        }
        const active = gesture.current;
        if (!active) {
          return;
        }
        const dx = Math.abs(event.clientX - active.x);
        const dy = Math.abs(event.clientY - active.y);
        if (active.direction === "pending" && Math.max(dx, dy) > 8) {
          active.direction = dx > dy ? "horizontal" : "vertical";
          if (active.direction === "horizontal") {
            event.currentTarget.setPointerCapture?.(event.pointerId);
          } else {
            setSelected(active.previous);
          }
        }
        if (active.direction === "horizontal") {
          inspect(event);
        }
      },
      onPointerUp: (event: PointerEvent<Element>) => {
        gesture.current = null;
        if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      },
      onPointerCancel: () => {
        if (gesture.current) {
          setSelected(gesture.current.previous);
        }
        gesture.current = null;
      },
      onPointerLeave: (event: PointerEvent<Element>) => {
        if (event.pointerType === "mouse" && !gesture.current) {
          setSelected(null);
        }
      },
      onFocus: (event: FocusEvent<Element>) =>
        setRing(focusVisible(event.currentTarget)),
      onBlur: () => {
        setRing(false);
        setSelected(null);
      },
      onKeyDown: (event: KeyboardEvent<Element>) => {
        if (event.key === "Escape") {
          setSelected(null);
          return;
        }
        const key = (vertical ? verticalKeys : inspectionKeys).get(event.key);
        if (key === undefined) {
          return;
        }
        event.preventDefault();
        setKeyboard(true);
        setSelected(step(selected, key));
      },
    },
  };
}
