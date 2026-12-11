"use client";

import * as stylex from "@stylexjs/stylex";
import {
  Children,
  isValidElement,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";

import { IconButton } from "./button.tsx";
import { useDragScroll } from "./drag-scroll.ts";
import { focus } from "./focus.ts";
import { iconChevronLeft, iconChevronRight } from "./icon-set.ts";
import { media } from "./media.stylex.ts";
import { radius, shadow } from "./tokens.stylex.ts";

// A row of items that scrolls sideways: posters, cards, tiles. Items snap to
// its start. On touch the row is swiped, with the browser's own momentum and
// snapping, and a vertical swipe still scrolls the page. A mouse drags it,
// settling on the nearest item, and the release is not a click; previous and
// next buttons page through it for a fine pointer only. Keyboard users tab
// through the items, and each scrolls into view as it takes focus, so the
// buttons stay out of the tab order. They are named after the rail ("Next in
// Recently added"), so a page of rails never has two controls with the same
// name, and voice control can tell them apart. Where no item takes focus and
// the row overflows, the row itself does, and the arrow keys scroll it.

export interface RailProps {
  /** Names the list for assistive technology. */
  label: string;
  /** Each child is one item. */
  children: ReactNode;
  /**
   * The space between items: sm 8, md 12, lg 16.
   * @default "md"
   */
  gap?: "sm" | "md" | "lg";
  /**
   * How far the rail reaches past its container on both sides, usually the
   * page's gutter. The first item stays in line with the content above while
   * the row scrolls out to the screen's edge.
   * @default 0
   */
  bleed?: number | string;
  /**
   * Snaps each item to the start.
   * @default true
   */
  snap?: boolean;
  /**
   * Previous and next buttons for a fine pointer.
   * @default true
   */
  controls?: boolean;
  /**
   * Raises the buttons by this many pixels from the middle, to center them on
   * artwork with a caption below it.
   * @default 0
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

// What takes keyboard focus inside an item.
const focusable =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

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
  // The row overflows and holds nothing a keyboard can focus.
  const [unreachable, setUnreachable] = useState(false);
  useDragScroll(scroller, { snap });

  const measure = useCallback(() => {
    const el = scroller.current;
    if (el === null) {
      return;
    }
    // Right to left, scrollLeft runs from 0 down to negative values.
    const traveled = Math.abs(el.scrollLeft);
    setEdges({
      start: traveled <= 1,
      end: traveled + el.clientWidth >= el.scrollWidth - 1,
    });
    setUnreachable(
      el.scrollWidth > el.clientWidth + 1 &&
        el.querySelector(focusable) === null,
    );
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (el === null) {
      return;
    }
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(measure);
    observer?.observe(el);
    for (const item of el.children) {
      observer?.observe(item);
    }
    return () => {
      el.removeEventListener("scroll", measure);
      observer?.disconnect();
    };
  }, [measure]);

  // A page turns without cutting an item at the start: forward, the first
  // item cut off at the far edge leads the next page; back, the items
  // before the first one shown fill the row. Where nothing can be measured,
  // it turns most of the row's width.
  const page = (direction: 1 | -1) => {
    const el = scroller.current;
    if (el === null) {
      return;
    }
    const style = getComputedStyle(el);
    const rtl = style.direction === "rtl";
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const padStart =
      Number.parseFloat(
        rtl ? style.scrollPaddingRight : style.scrollPaddingLeft,
      ) || 0;
    const padEnd =
      Number.parseFloat(
        rtl ? style.scrollPaddingLeft : style.scrollPaddingRight,
      ) || 0;
    const shown = el.clientWidth - padStart - padEnd;
    const box = el.getBoundingClientRect();
    const start = rtl ? box.right - padStart : box.left + padStart;
    // Each item's extent along the row, from the start of its shown part.
    const spans = Array.from(el.children, (child) => {
      const rect = child.getBoundingClientRect();
      return rtl
        ? { from: start - rect.right, to: start - rect.left }
        : { from: rect.left - start, to: rect.right - start };
    }).filter(({ from, to }) => to > from);
    const target =
      direction === 1
        ? spans.find(({ from, to }) => from > 1 && to > shown + 1)
        : spans.find(({ from }) => from < -1 && from >= -shown - 1);
    const distance = target ? target.from : direction * el.clientWidth * 0.85;
    el.scrollBy({
      left: (rtl ? -1 : 1) * distance,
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
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a row that scrolls with nothing focusable in it takes focus itself, so a keyboard can scroll it (WCAG 2.1.1)
        tabIndex={unreachable ? 0 : undefined}
        {...stylex.props(
          s.scroller,
          s.spacing(`${gaps[gap]}px`, inset),
          snap && s.snap,
          focus.ring,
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
