import * as stylex from "@stylexjs/stylex";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { FocusEvent } from "react";

import { useDragScroll } from "./drag-scroll.ts";

// A row of items in one line that scrolls sideways, shared by Chips and the
// AppShell's bar: the chosen item kept in view, and a fade at each end with
// more beyond it.

// How wide each end's fade is.
const fadeWidth = 32;

interface Hidden {
  left: boolean;
  right: boolean;
}

/** Which physical sides of a scroller have content out of view. */
export function hiddenSides(el: HTMLElement): Hidden {
  const range = el.scrollWidth - el.clientWidth;
  if (range <= 1) {
    return { left: false, right: false };
  }
  // Right to left, scrollLeft runs from 0 down to -range.
  const rtl = getComputedStyle(el).direction === "rtl";
  const fromLeft = rtl ? el.scrollLeft + range : el.scrollLeft;
  return { left: fromLeft > 1, right: fromLeft < range - 1 };
}

const reducedMotion = () =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Scrolls `item` to the middle of the row when any of it is out of view or
 * under a fade. Scrolling the row alone, never the page around it.
 */
export function reveal(el: HTMLElement, item: HTMLElement, smooth: boolean) {
  const box = el.getBoundingClientRect();
  const rect = item.getBoundingClientRect();
  const hidden = hiddenSides(el);
  const from = box.left + (hidden.left ? fadeWidth : 0);
  const to = box.right - (hidden.right ? fadeWidth : 0);
  if (rect.left >= from && rect.right <= to) {
    return;
  }
  const offset = rect.left + rect.width / 2 - (box.left + box.width / 2);
  if (typeof el.scrollBy !== "function") {
    return;
  }
  el.scrollBy({
    left: offset,
    behavior: smooth && !reducedMotion() ? "smooth" : "auto",
  });
}

/** The row's own child that holds `node`: a chip, a list item or a link. */
export function itemOf(el: HTMLElement, node: Element): HTMLElement | null {
  let current: Element | null = node;
  while (current !== null && current.parentElement !== el) {
    current = current.parentElement;
  }
  return current instanceof HTMLElement ? current : null;
}

const chosenSelector =
  '[aria-pressed="true"], [aria-current="page"], [aria-current="true"]';

/** Where the chosen item starts along the row's content, however scrolled. */
function chosenAt(el: HTMLElement): number | null {
  const target = el.querySelector<HTMLElement>(chosenSelector);
  const item = target === null ? null : itemOf(el, target);
  if (item === null) {
    return null;
  }
  return (
    item.getBoundingClientRect().left -
    el.getBoundingClientRect().left +
    el.scrollLeft
  );
}

/**
 * A row in one line that scrolls sideways, such as a row of chips or a
 * bar's navigation. Each end fades while there is more beyond it; the fade
 * is a mask, so it never stands in the way of a tap. A mouse drags the row
 * (see drag-scroll.ts); touch keeps native scrolling with its momentum, and
 * no snapping, so a swipe stops where it stops. The chosen item, pressed or
 * the current page, is kept in view when the row mounts, whenever `chosen`
 * changes, and when the items change around it so that it moves, and an
 * item that takes keyboard focus is brought out from under a fade.
 *
 * Put `ref` and `handlers` on the element whose children are the items,
 * and `fade` in its styles. The row styles its own scrolling: one line,
 * `overflow-x: auto`, and no scrollbar.
 */
export function useScrollRow<T extends HTMLElement>(
  enabled: boolean,
  chosen: string,
) {
  const ref = useRef<T>(null);
  const [hidden, setHidden] = useState<Hidden>({ left: false, right: false });
  useDragScroll(ref, { enabled });

  const measure = useCallback(() => {
    const el = ref.current;
    if (el === null) {
      return;
    }
    const next = hiddenSides(el);
    setHidden((prev) =>
      prev.left === next.left && prev.right === next.right ? prev : next,
    );
  }, []);

  // The chosen item, scrolled into view: at once when the row first draws,
  // and again as long as the row's size settles (fonts arriving, a layout
  // finding its width) until the person scrolls it themselves; smoothly
  // when the choice changes afterwards.
  const handled = useRef(false);
  const revealChosen = useCallback((smooth: boolean) => {
    const el = ref.current;
    if (el === null) {
      return;
    }
    const target = el.querySelector<HTMLElement>(chosenSelector);
    const item = target === null ? null : itemOf(el, target);
    if (item !== null) {
      reveal(el, item, smooth);
    }
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!enabled || el === null) {
      return;
    }
    measure();
    const resized = () => {
      if (!handled.current) {
        revealChosen(false);
      }
      measure();
    };
    const handle = () => {
      handled.current = true;
    };
    el.addEventListener("scroll", measure, { passive: true });
    for (const type of ["pointerdown", "wheel", "touchstart", "keydown"]) {
      el.addEventListener(type, handle, { passive: true });
    }
    const resize =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(resized);
    const observe = () => {
      if (resize === undefined) {
        return;
      }
      resize.disconnect();
      resize.observe(el);
      for (const child of el.children) {
        resize.observe(child);
      }
    };
    observe();
    // Items added or removed change how far the row reaches.
    const mutations =
      typeof MutationObserver === "undefined"
        ? undefined
        : new MutationObserver(() => {
            observe();
            measure();
          });
    mutations?.observe(el, { childList: true });
    return () => {
      el.removeEventListener("scroll", measure);
      for (const type of ["pointerdown", "wheel", "touchstart", "keydown"]) {
        el.removeEventListener(type, handle);
      }
      resize?.disconnect();
      mutations?.disconnect();
    };
  }, [enabled, measure, revealChosen]);

  const settled = useRef(false);
  useLayoutEffect(() => {
    if (!enabled || ref.current === null) {
      return;
    }
    revealChosen(settled.current);
    settled.current = true;
    measure();
  }, [enabled, chosen, measure, revealChosen]);

  // The same choice can move when the items change around it, such as a
  // list swapped for another that holds the same value elsewhere. That is a
  // new row, so its item is brought into view at once, as on arrival. A row
  // whose items stay the same is left where the person scrolled it.
  const place = useRef<{
    chosen: string;
    at: number | null;
    items: Array<Element>;
  } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!enabled || el === null) {
      return;
    }
    const items = Array.from(el.children);
    const at = chosenAt(el);
    const last = place.current;
    place.current = { chosen, at, items };
    if (last === null || last.chosen !== chosen || at === null) {
      return;
    }
    const changed =
      items.length !== last.items.length ||
      items.some((item, index) => item !== last.items[index]);
    if (changed && at !== last.at) {
      revealChosen(false);
      measure();
    }
  });

  const handlers = enabled
    ? {
        onFocus: (event: FocusEvent<T>) => {
          const el = ref.current;
          if (el === null || event.target === el) {
            return;
          }
          if (!matchesFocusVisible(event.target)) {
            return;
          }
          const item = itemOf(el, event.target);
          if (item !== null) {
            reveal(el, item, true);
          }
        },
      }
    : {};

  const fade = !enabled
    ? null
    : hidden.left && hidden.right
      ? s.fadeBoth
      : hidden.left
        ? s.fadeLeft
        : hidden.right
          ? s.fadeRight
          : null;

  return { ref, handlers, fade };
}

function matchesFocusVisible(node: Element): boolean {
  try {
    return node.matches(":focus-visible");
  } catch {
    return false;
  }
}

const s = stylex.create({
  fadeLeft: {
    maskImage: `linear-gradient(to right, transparent, black ${fadeWidth}px)`,
  },
  fadeRight: {
    maskImage: `linear-gradient(to left, transparent, black ${fadeWidth}px)`,
  },
  fadeBoth: {
    maskImage: `linear-gradient(to right, transparent, black ${fadeWidth}px, black calc(100% - ${fadeWidth}px), transparent)`,
  },
});
