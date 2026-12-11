import { useEffect } from "react";
import type { RefObject } from "react";

// A mouse drags a sideways scroller as a finger swipes it. Touch and pens
// keep the browser's own scrolling, with its momentum, and nothing here
// touches vertical movement, so a page still scrolls when a swipe starts on
// the row.
//
// - A press becomes a drag once it moves 6px; the release that ends a drag
//   is not a click on whatever it started on.
// - Let go while moving and the row glides to a stop, as a flick does. A
//   snapping row instead settles on the item nearest where the flick would
//   have carried it. With reduced motion it stops where it is let go.
// - Nothing inside drags out as a ghost image: links and images in a row
//   are not lifted by a mouse or by a held finger.

const threshold = 6;
const maxSpeed = 2.5; // px per ms
const friction = 0.94; // per 16 ms frame
const flick = 160; // ms of travel a snapping release projects

const reducedMotion = () =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The scroll distance that brings each child's start to the row's start. */
function snapOffsets(el: HTMLElement): Array<number> {
  const box = el.getBoundingClientRect();
  const style = getComputedStyle(el);
  const rtl = style.direction === "rtl";
  const pad =
    Number.parseFloat(
      rtl ? style.scrollPaddingRight : style.scrollPaddingLeft,
    ) || 0;
  return Array.from(el.children, (child) => {
    const rect = child.getBoundingClientRect();
    return rtl ? rect.right - (box.right - pad) : rect.left - (box.left + pad);
  });
}

/**
 * Lets a mouse drag `ref`, a sideways scroller, as a finger swipes it: Rail
 * and ChipGroup use it, and a scroller of any other shape can too. The
 * release that ends a drag is no click on what it started on. `snap`
 * settles a flick on the nearest item; `enabled: false` turns it off.
 */
export function useDragScroll(
  ref: RefObject<HTMLElement | null>,
  { enabled = true, snap = false }: { enabled?: boolean; snap?: boolean } = {},
) {
  useEffect(() => {
    const el = ref.current;
    if (!enabled || el === null) {
      return;
    }
    let pointer: number | null = null;
    let dragging = false;
    let swallowClick = false;
    let originX = 0;
    let originLeft = 0;
    let last = 0;
    let velocity = 0;
    let frame = 0;
    let unsnap = 0;

    const hold = (held: boolean) => {
      for (const [property, value] of [
        ["cursor", "grabbing"],
        ["user-select", "none"],
        ["-webkit-user-select", "none"],
      ] as const) {
        if (held) {
          el.style.setProperty(property, value);
        } else {
          el.style.removeProperty(property);
        }
      }
    };
    // Snapping fights a scroll set by hand, so it is off from the first
    // move until the row has settled.
    const keepSnapOff = () => {
      window.clearTimeout(unsnap);
      el.removeEventListener("scrollend", releaseSnap);
    };
    const releaseSnap = () => {
      keepSnapOff();
      el.style.removeProperty("scroll-snap-type");
    };

    const down = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || event.button !== 0) {
        return;
      }
      if (el.scrollWidth <= el.clientWidth) {
        return;
      }
      cancelAnimationFrame(frame);
      pointer = event.pointerId;
      dragging = false;
      swallowClick = false;
      originX = event.clientX;
      originLeft = el.scrollLeft;
      last = event.timeStamp;
      velocity = 0;
    };

    const move = (event: PointerEvent) => {
      if (pointer !== event.pointerId) {
        return;
      }
      const distance = event.clientX - originX;
      if (!dragging) {
        if (Math.abs(distance) < threshold) {
          return;
        }
        dragging = true;
        swallowClick = true;
        el.setPointerCapture?.(event.pointerId);
        hold(true);
        if (snap) {
          // A drag that starts while the last one settles cancels that
          // settling: the browser ends a scroll after each move, and the
          // last drag's wait for one would turn snapping on mid-drag.
          keepSnapOff();
          el.style.setProperty("scroll-snap-type", "none");
        }
      }
      event.preventDefault();
      const before = el.scrollLeft;
      el.scrollLeft = originLeft - distance;
      const elapsed = event.timeStamp - last;
      if (elapsed > 0) {
        velocity = Math.max(
          -maxSpeed,
          Math.min(maxSpeed, (el.scrollLeft - before) / elapsed),
        );
      }
      last = event.timeStamp;
    };

    const glide = () => {
      let previous = performance.now();
      const step = (now: number) => {
        const elapsed = now - previous;
        previous = now;
        const before = el.scrollLeft;
        el.scrollLeft += velocity * elapsed;
        velocity *= friction ** (elapsed / 16);
        const stuck = el.scrollLeft === before && elapsed > 0;
        if (Math.abs(velocity) < 0.05 || stuck) {
          return;
        }
        frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };

    const settle = () => {
      const offsets = snapOffsets(el);
      const projected = velocity * flick;
      let target = 0;
      let best = Number.POSITIVE_INFINITY;
      for (const offset of offsets) {
        const miss = Math.abs(offset - projected);
        if (miss < best) {
          best = miss;
          target = offset;
        }
      }
      const still = reducedMotion();
      if (typeof el.scrollBy === "function") {
        el.scrollBy({ left: target, behavior: still ? "auto" : "smooth" });
      }
      if (still) {
        return releaseSnap();
      }
      el.addEventListener("scrollend", releaseSnap, { once: true });
      unsnap = window.setTimeout(releaseSnap, 700);
    };

    const up = (event: PointerEvent) => {
      if (pointer !== event.pointerId) {
        return;
      }
      pointer = null;
      if (!dragging) {
        return;
      }
      dragging = false;
      hold(false);
      // A pause before letting go is a stop, not a flick.
      if (event.timeStamp - last > 80 || reducedMotion()) {
        velocity = 0;
      }
      if (snap) {
        settle();
      } else if (Math.abs(velocity) >= 0.1) {
        glide();
      }
      // The click after this release, if any, arrives in the same task.
      window.setTimeout(() => {
        swallowClick = false;
      });
    };

    const click = (event: MouseEvent) => {
      if (!swallowClick) {
        return;
      }
      swallowClick = false;
      event.preventDefault();
      event.stopPropagation();
    };
    const dragStart = (event: Event) => event.preventDefault();

    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("click", click, true);
    el.addEventListener("dragstart", dragStart);
    return () => {
      cancelAnimationFrame(frame);
      releaseSnap();
      hold(false);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("click", click, true);
      el.removeEventListener("dragstart", dragStart);
    };
  }, [ref, enabled, snap]);
}
