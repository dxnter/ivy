"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

// Toasts keep clear of an open dialog's or sheet's footer, and of a bar
// fixed to the bottom of the screen, so a notice never covers the buttons
// someone is about to press. While open, each Ivy dialog and sheet with a
// footer reports where its popup and footer sit, and a bar reports itself
// while on screen; the toast stack reads the one on top and moves beside it
// when there is room, or above it when there is not. A bottom sheet on a
// phone is kept clear of whole: the stack rises above its top edge, or docks
// at the top of the screen when the sheet leaves no room. See decision 0014.

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** An open overlay as the toast stack sees it: its popup and its footer. */
export interface Obstacle {
  popup: Box;
  footer: Box;
  /**
   * Keep clear of the whole popup, not only its footer: a bottom sheet on a
   * phone, whose body a toast would otherwise cover.
   */
  whole?: boolean;
}

let open: ReadonlyArray<{ id: symbol; obstacle: Obstacle }> = [];
const listeners = new Set<() => void>();

// Keeps the order overlays opened in, so the last is the one on top.
function publish(id: symbol, obstacle: Obstacle | null) {
  const index = open.findIndex((entry) => entry.id === id);
  if (obstacle === null) {
    if (index === -1) {
      return;
    }
    open = open.filter((entry) => entry.id !== id);
  } else if (index === -1) {
    open = [...open, { id, obstacle }];
  } else {
    open = open.map((entry) => (entry.id === id ? { id, obstacle } : entry));
  }
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The open overlay on top, or undefined when none is open. */
export function useTopObstacle(): Obstacle | undefined {
  return useSyncExternalStore(
    subscribe,
    () => open.at(-1)?.obstacle,
    () => undefined,
  );
}

type Layout = "centered" | "edge" | "box";

/** Where a bar sits, or null while it is hidden. */
function measureBox(element: HTMLElement): Obstacle | null {
  const { left, top, right, bottom, width, height } =
    element.getBoundingClientRect();
  if (width === 0 && height === 0) {
    return null;
  }
  const box = { left, top, right, bottom };
  return { popup: box, footer: box };
}

/**
 * Where a popup sits once it has finished entering. It is measured from
 * layout, not from its bounding box, so the transform it slides or scales in
 * with does not count: toasts move to their place as the overlay opens rather
 * than after.
 */
function measure(
  popup: HTMLElement,
  footer: HTMLElement | null,
  layout: "centered" | "edge",
): Obstacle {
  const root = document.documentElement;
  const frame = popup.offsetParent?.getBoundingClientRect() ?? {
    left: 0,
    top: 0,
    width: root.clientWidth,
    height: root.clientHeight,
  };
  const width = popup.offsetWidth;
  const height = popup.offsetHeight;
  // A dialog is centered in its frame with a translate; a sheet is laid out
  // in a viewport that covers its frame.
  const left =
    layout === "centered"
      ? frame.left + (frame.width - width) / 2
      : frame.left + popup.offsetLeft;
  const top =
    layout === "centered"
      ? frame.top + (frame.height - height) / 2
      : frame.top + popup.offsetTop;
  const box = { left, top, right: left + width, bottom: top + height };
  if (footer === null) {
    return { popup: box, footer: box };
  }
  const footerTop = top + footer.offsetTop;
  return {
    popup: box,
    footer: {
      left,
      top: footerTop,
      right: left + width,
      bottom: footerTop + footer.offsetHeight,
    },
  };
}

/**
 * Reports an overlay's popup and footer to the toast stack while it is open.
 * Returns refs for the two elements. An overlay without a footer has nothing
 * a toast could cover, so it reports nothing, unless it is kept clear of
 * `whole`, as a phone's bottom sheet is.
 */
export function useKeepClear(layout: Layout, whole = false) {
  const [popup, setPopup] = useState<HTMLElement | null>(null);
  const [footer, setFooter] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (popup === null || (footer === null && !whole)) {
      return;
    }
    const id = Symbol("overlay");
    // A closing overlay stops counting as it starts to leave, so toasts
    // return alongside it.
    const update = () => {
      const obstacle = popup.hasAttribute("data-closed")
        ? null
        : layout === "box"
          ? measureBox(popup)
          : measure(popup, footer, layout);
      publish(id, obstacle && whole ? { ...obstacle, whole } : obstacle);
    };
    update();
    const resized =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(update);
    resized?.observe(popup);
    if (footer) {
      resized?.observe(footer);
    }
    const closed = new MutationObserver(update);
    closed.observe(popup, {
      attributes: true,
      attributeFilter: ["data-closed"],
    });
    window.addEventListener("resize", update);
    return () => {
      resized?.disconnect();
      closed.disconnect();
      window.removeEventListener("resize", update);
      publish(id, null);
    };
  }, [popup, footer, layout, whole]);
  return { popupRef: setPopup, footerRef: setFooter };
}

/**
 * Keeps the toast stack clear of an element while it is on screen: a
 * floating tab bar, or a toolbar fixed to the bottom of the screen. Toasts
 * rise above it, or move beside it where there is room. Open dialogs and
 * sheets do this for their footers already. Returns a ref for the element.
 */
export function useToastClearance(): (element: HTMLElement | null) => void {
  const { popupRef, footerRef } = useKeepClear("box");
  return useCallback(
    (element: HTMLElement | null) => {
      popupRef(element);
      footerRef(element);
    },
    [popupRef, footerRef],
  );
}

/**
 * How far to move a toast stack so it clears an overlay's footer: sideways
 * past the popup when the stack fits on screen there, which keeps it at the
 * bottom where it is expected, else up to sit above the footer. The stack
 * keeps its own margin from whatever it moves beside.
 *
 * An overlay kept clear of `whole`, a phone's bottom sheet, is cleared by
 * rising above its top edge, while the stack's height and margin fit there
 * below the top safe area (`safeTop`, the inset under the status bar) and
 * its margin from it. When the sheet stands too tall for that, the stack
 * docks at the top of the screen, its margin below the safe area.
 */
export function clearance(
  stack: Box,
  { popup, footer, whole = false }: Obstacle,
  screenWidth: number,
  safeTop = 0,
) {
  const clear = whole ? popup : footer;
  const covers =
    stack.left < clear.right &&
    stack.right > clear.left &&
    stack.top < clear.bottom &&
    stack.bottom > clear.top;
  if (!covers) {
    return { x: 0, y: 0 };
  }
  const margin = Math.min(stack.left, screenWidth - stack.right);
  if (whole) {
    const height = stack.bottom - stack.top;
    const top = Math.max(popup.top - margin - height, safeTop + margin);
    return { x: 0, y: top - stack.top };
  }
  const fits = (x: number) =>
    stack.left + x >= margin && stack.right + x <= screenWidth - margin;
  const sideways = [
    popup.left - margin - stack.right,
    popup.right + margin - stack.left,
  ]
    .filter(fits)
    .sort((a, b) => Math.abs(a) - Math.abs(b));
  const x = sideways[0];
  if (x !== undefined) {
    return { x, y: 0 };
  }
  return { x: 0, y: footer.top - margin - stack.bottom };
}
