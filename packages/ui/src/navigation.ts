"use client";

import { useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";

// Moving between pages as a phone's own apps do: a page pushed over another
// slides in from the trailing edge while the one beneath drifts back and
// dims, and going back reverses it. The animation is the View Transitions
// API's, drawn by `base.css`; Ivy has no router, so an app wraps its own
// navigation in `startNavigation`. See decision 0017.

/** A step deeper into the stack of pages, or back out of it. */
export type NavigationDirection = "push" | "pop";

/**
 * The view transition types `base.css` animates. A router that starts its
 * own view transitions can pass them, as can React's `addTransitionType`.
 */
export const navigationTypes = {
  push: "ivy-push",
  pop: "ivy-pop",
} as const satisfies Record<NavigationDirection, string>;

/**
 * The type a step takes when it carries an element: the pages cross-fade
 * while the element flies, instead of sliding under it.
 */
export const carryType = "ivy-carry";

/** The name an element carried into the next page takes while it moves. */
const carryName = "ivy-carry";

export interface StartNavigationOptions {
  /**
   * The `popstate` that started a step through history. When the browser has
   * already drawn the step itself, as iOS's swipe back from the screen's edge
   * does, the page changes at once instead of sliding a second time.
   */
  event?: Event;
  /**
   * An element carried from one page into the next, such as a card's image
   * growing into the page's header. `from` is on the page now; `to` finds
   * its place on the next page once it has drawn. While it flies the pages
   * cross-fade rather than slide, as a phone's zoom from a card does: a
   * page sliding under a carried element tears from anything named to
   * draw above it. Without `from`, the step slides as usual.
   */
  carry?: {
    from: Element | null | undefined;
    to: () => Element | null | undefined;
  };
  /**
   * Commits `update` synchronously, inside the call, and changes the page
   * without a slide. Ask for it when the next page must act within the tap
   * that opened it: focus a field so iOS raises the keyboard, or start media
   * with sound. A slide cannot keep the tap, as the browser runs a view
   * transition's update only after it has pictured the current page, a
   * frame later. `carry` does nothing here.
   */
  immediate?: boolean;
}

type Transition = {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition: () => void;
};

let running: Transition | undefined;

/** Whether page changes can animate here and now. */
export function canAnimateNavigation(): boolean {
  return (
    typeof document !== "undefined" &&
    typeof (document as { startViewTransition?: unknown })
      .startViewTransition === "function" &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Changes the page by `update`, animated as a step through a stack of pages:
 * `push` slides the new page in over the old, `pop` slides the old page
 * away to show the one beneath. Elements with their own
 * `view-transition-name` stay where they are, as the phone tab bar does
 * when both pages show it; a tab bar the new page covers goes with its page.
 *
 * The browser calls `update` once it has pictured the current page, a frame
 * after the call and so outside the tap that started it, then React commits
 * it synchronously (`flushSync`) so the new page is pictured as drawn. Focus
 * the new page moves no longer raises iOS's keyboard, and media it starts
 * may not play sound: pass `immediate` when the next page needs the tap.
 * `update` may return a promise, such as one that resolves on the
 * `popstate` a `history.back()` brings; the new page is pictured once it
 * resolves.
 *
 * Without the View Transitions API, under reduced motion, or for a history
 * step the browser has already drawn, the page simply changes: `update`
 * runs inside the call.
 */
export function startNavigation(
  direction: NavigationDirection,
  update: () => void | Promise<void>,
  options: StartNavigationOptions = {},
): Promise<void> {
  const event = options.event;
  const drawn =
    event !== undefined &&
    "hasUAVisualTransition" in event &&
    event.hasUAVisualTransition === true;
  if (options.immediate) {
    running?.skipTransition();
    return Promise.resolve(flushSync(update));
  }
  if (!canAnimateNavigation() || drawn) {
    return Promise.resolve(update());
  }
  running?.skipTransition();
  const root = document.documentElement;
  const from = options.carry?.from;
  let to: Element | null | undefined;
  nameCarried(from, true);
  const step = async () => {
    nameCarried(from, false);
    await flushSync(update);
    if (options.carry) {
      to = await drawnWithin(options.carry.to);
      nameCarried(to, true);
    }
  };
  const start = document.startViewTransition.bind(document);
  // The direction is also kept on the root, for browsers that take a
  // transition's update but not its types.
  root.dataset.ivyNavigation = direction;
  const types: Array<string> = [navigationTypes[direction]];
  if (from) {
    root.dataset.ivyCarry = "";
    types.push(carryType);
  }
  let transition: Transition;
  try {
    transition = start({ update: step, types });
  } catch {
    transition = start(step);
  }
  // Skipping the animation rejects ready even when the page update succeeds.
  void transition.ready.catch(() => {});
  running = transition;
  return transition.finished
    .catch(() => {})
    .finally(() => {
      if (running === transition) {
        running = undefined;
        delete root.dataset.ivyNavigation;
        delete root.dataset.ivyCarry;
      }
      nameCarried(from, false);
      nameCarried(to, false);
    });
}

/** Names an element carried between pages, or clears its name. */
function nameCarried(element: Element | null | undefined, named: boolean) {
  if (element instanceof HTMLElement || element instanceof SVGElement) {
    element.style.viewTransitionName = named ? carryName : "";
  }
}

/** Waits up to six frames for `find`, as a portal can draw a frame late. */
async function drawnWithin<T>(find: () => T): Promise<T> {
  for (let frame = 0; frame < 6 && !find(); frame++) {
    await new Promise((resolve) => {
      requestAnimationFrame(resolve);
    });
  }
  return find();
}

/**
 * Keeps the window's scroll position for each value of `key` and returns to
 * it when `key` comes back, as each tab of a phone's tab bar opens where it
 * was left. Pass the current tab. A page still growing as its content
 * arrives is scrolled once it is tall enough, or as far as it reaches after
 * half a second. The first render keeps the browser's own position.
 */
export function useScrollMemory(key: string): void {
  const positions = useRef(new Map<string, number>());
  const shown = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    const memory = positions.current;
    const returning = shown.current !== undefined && shown.current !== key;
    shown.current = key;
    let frame = 0;
    if (returning) {
      const top = memory.get(key) ?? 0;
      const reach = (frames: number) => {
        const room =
          document.documentElement.scrollHeight - window.innerHeight >= top;
        if (room || frames === 0) {
          window.scrollTo({ top });
        } else {
          frame = requestAnimationFrame(() => reach(frames - 1));
        }
      };
      reach(30);
    }
    const record = () => {
      memory.set(key, window.scrollY);
    };
    addEventListener("scroll", record, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", record);
    };
  }, [key]);
}

/**
 * Scrolls the window back to its top, smoothly unless reduced motion is
 * asked for, as pressing the current tab again does.
 */
export function scrollToTop(): void {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: still ? "instant" : "smooth" });
}
