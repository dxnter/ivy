"use client";

import * as stylex from "@stylexjs/stylex";
import {
  Children,
  isValidElement,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { IconButton } from "./button.tsx";
import { useDragScroll } from "./drag-scroll.ts";
import { iconChevronLeft, iconChevronRight } from "./icon-set.ts";
import { media } from "./media.stylex.ts";
import { radius, shadow } from "./tokens.stylex.ts";

// A row of items that scrolls sideways: posters, cards, tiles. Items snap to
// its start. On touch the row is swiped, with the browser's own momentum and
// snapping, and a vertical swipe still scrolls the page. A mouse drags it,
// settling on the nearest item, and the release is not a click; previous and
// next buttons page through it for a fine pointer only. Keyboard users tab through the items, and
// each scrolls into view as it takes focus, so the buttons stay out of the
// tab order. They are named after the rail ("Next in Recently added"), so a
// page of rails never has two controls with the same name, and voice control
// can tell them apart.

export interface RailProps {
  /** Names the list for assistive technology. */
  label: string;
  /** Each child is one item. */
  children: ReactNode;
  /** The space between items: sm 8, md 12, lg 16. Defaults to md. */
  gap?: "sm" | "md" | "lg";
  /**
   * How far the rail reaches past its container on both sides, usually the
   * page's gutter. The first item stays in line with the content above while
   * the row scrolls out to the screen's edge.
   */
  bleed?: number | string;
  /** Snaps each item to the start. Defaults to on. */
  snap?: boolean;
  /** Previous and next buttons for a fine pointer. Defaults to on. */
  controls?: boolean;
  /**
   * Raises the buttons by this many pixels from the middle, to center them on
   * artwork with a caption below it.
   */
  controlOffset?: number;
  /** The previous button's name. Defaults to "Previous in {label}". */
  previousLabel?: string;
  /** The next button's name. Defaults to "Next in {label}". */
  nextLabel?: string;
  /**
   * The items are still loading, as while placeholders stand in for them:
   * assistive technology waits for them rather than reading the list.
   */
  busy?: boolean;
  xstyle?: stylex.StyleXStyles;
}

const gaps = { sm: 8, md: 12, lg: 16 } as const;

export function Rail({
  label,
  children,
  gap = "md",
  bleed = 0,
  snap = true,
  controls = true,
  controlOffset = 0,
  previousLabel = `Previous in ${label}`,
  nextLabel = `Next in ${label}`,
  busy = false,
  xstyle,
}: RailProps) {
  const scroller = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  useDragScroll(scroller, { snap });

  const measure = useCallback(() => {
    const el = scroller.current;
    if (el === null) return;
    // Right to left, scrollLeft runs from 0 down to negative values.
    const travelled = Math.abs(el.scrollLeft);
    setEdges({
      start: travelled <= 1,
      end: travelled + el.clientWidth >= el.scrollWidth - 1,
    });
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (el === null) return;
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(measure);
    observer?.observe(el);
    for (const item of el.children) observer?.observe(item);
    return () => {
      el.removeEventListener("scroll", measure);
      observer?.disconnect();
    };
  }, [measure]);

  const page = (direction: 1 | -1) => {
    const el = scroller.current;
    if (el === null) return;
    const rtl = getComputedStyle(el).direction === "rtl";
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({
      left: direction * (rtl ? -1 : 1) * el.clientWidth * 0.85,
      behavior: still ? "auto" : "smooth",
    });
  };

  const inset = typeof bleed === "number" ? `${bleed}px` : bleed;
  return (
    <div {...stylex.props(s.wrap, xstyle)}>
      <ul
        ref={scroller}
        aria-label={label}
        aria-busy={busy || undefined}
        {...stylex.props(
          s.scroller,
          s.spacing(`${gaps[gap]}px`, inset),
          snap && s.snap,
        )}
      >
        {Children.toArray(children).map((child, index) => (
          <li
            key={
              isValidElement(child) && child.key !== null ? child.key : index
            }
            {...stylex.props(s.item, snap && s.snapItem)}
          >
            {child}
          </li>
        ))}
      </ul>
      {controls && (
        <>
          {!edges.start && (
            <Control
              side="start"
              label={previousLabel}
              inset={inset}
              offset={controlOffset}
              onPage={() => page(-1)}
            />
          )}
          {!edges.end && (
            <Control
              side="end"
              label={nextLabel}
              inset={inset}
              offset={controlOffset}
              onPage={() => page(1)}
            />
          )}
        </>
      )}
    </div>
  );
}

// A pointer's shortcut, so it is left out of the tab order: keyboard users
// move item by item. It stays in the accessibility tree, named, for voice
// control and for a screen reader that wants to page.
function Control({
  side,
  label,
  inset,
  offset,
  onPage,
}: {
  side: "start" | "end";
  label: string;
  inset: string;
  offset: number;
  onPage: () => void;
}) {
  return (
    <div {...stylex.props(s.control, s.controlAt(side, inset, `${offset}px`))}>
      <IconButton
        label={label}
        variant="secondary"
        icon={side === "start" ? iconChevronLeft : iconChevronRight}
        tabIndex={-1}
        onClick={onPage}
        xstyle={s.button}
      />
    </div>
  );
}

const s = stylex.create({
  wrap: { position: "relative", minWidth: 0 },
  scroller: {
    display: "flex",
    listStyle: "none",
    overflowX: "auto",
    overscrollBehaviorX: "contain",
    scrollbarWidth: "none",
    // Captions are interface: a held press selects none of them.
    userSelect: "none",
    WebkitUserSelect: "none",
    // Room for focus rings and card shadows, which a scroller would clip.
    paddingBlock: 4,
    marginBlock: -4,
  },
  spacing: (gap: string, inset: string) => ({
    gap,
    marginInline: `calc(-1 * ${inset})`,
    paddingInline: inset,
    scrollPaddingInline: inset,
  }),
  snap: { scrollSnapType: "x mandatory" },
  item: { flexShrink: 0, minWidth: 0 },
  snapItem: { scrollSnapAlign: "start" },
  control: {
    display: { default: "none", [media.hover]: "flex" },
    position: "absolute",
    top: 0,
    bottom: 0,
    alignItems: "center",
    pointerEvents: "none",
  },
  controlAt: (side: "start" | "end", inset: string, offset: string) => ({
    insetInlineStart: side === "start" ? `calc(8px - ${inset})` : null,
    insetInlineEnd: side === "end" ? `calc(8px - ${inset})` : null,
    translate: `0 calc(-1 * ${offset})`,
  }),
  button: {
    pointerEvents: "auto",
    borderRadius: radius.pill,
    boxShadow: shadow.overlay,
  },
});
