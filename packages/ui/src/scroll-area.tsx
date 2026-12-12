"use client";

import { ScrollArea as BaseScrollArea } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode, Ref } from "react";

import { focus } from "./focus.ts";
import { media } from "./media.stylex.ts";
import { motion, color, radius } from "./tokens.stylex.ts";

export interface ScrollAreaProps {
  children: ReactNode;
  /**
   * The directions the content scrolls in.
   * @default "vertical"
   */
  orientation?: "vertical" | "horizontal" | "both";
  /** Styles the outer box, which sets the area's size. */
  xstyle?: stylex.StyleXStyles;
  /** Styles the box that scrolls, such as its padding. */
  viewportXstyle?: stylex.StyleXStyles;
  /** The box that scrolls, to read or set its scroll position. */
  viewportRef?: Ref<HTMLDivElement>;
}

/**
 * A region that scrolls with a thin scrollbar of Ivy's own in place of the
 * browser's: it sits over the content's edge, takes no width, and shows only
 * while the pointer is over the region or it is scrolling. Give it a height,
 * or a parent that bounds one, as any scrolling box needs.
 */
export function ScrollArea({
  children,
  orientation = "vertical",
  xstyle,
  viewportXstyle,
  viewportRef,
}: ScrollAreaProps) {
  const bars =
    orientation === "both"
      ? (["vertical", "horizontal"] as const)
      : [orientation];
  return (
    <BaseScrollArea.Root {...stylex.props(s.root, xstyle)}>
      <BaseScrollArea.Viewport
        ref={viewportRef}
        {...stylex.props(s.viewport, focus.ring, s.ringInside, viewportXstyle)}
      >
        {children}
      </BaseScrollArea.Viewport>
      {bars.map((bar) => (
        <BaseScrollArea.Scrollbar
          key={bar}
          orientation={bar}
          className={(state) =>
            stylex.props(
              s.scrollbar,
              bar === "vertical" ? s.vertical : s.horizontal,
              (state.hovering || state.scrolling) && s.shown,
            ).className ?? ""
          }
        >
          <BaseScrollArea.Thumb
            {...stylex.props(
              s.thumb,
              bar === "vertical" ? s.thumbVertical : s.thumbHorizontal,
            )}
          />
        </BaseScrollArea.Scrollbar>
      ))}
    </BaseScrollArea.Root>
  );
}

const s = stylex.create({
  root: {
    position: "relative",
    minWidth: 0,
    minHeight: 0,
    overflow: "hidden",
  },
  viewport: {
    width: "100%",
    height: "100%",
    maxHeight: "inherit",
    overscrollBehavior: "contain",
  },
  // The viewport takes focus when it can scroll, so a keyboard can scroll
  // it; the root clips what is outside it, so the ring is drawn inside.
  ringInside: { outlineOffset: -2 },
  // The bar fades in at once and out after a pause, so it does not flicker
  // while the pointer crosses the region.
  scrollbar: {
    display: "flex",
    padding: 2,
    opacity: 0,
    transitionProperty: "opacity",
    transitionDuration: { default: "200ms", [media.reducedMotion]: "0s" },
    transitionDelay: { default: "600ms", [media.reducedMotion]: "0s" },
    touchAction: "none",
    userSelect: "none",
  },
  vertical: { width: 10, justifyContent: "center" },
  horizontal: { height: 10, alignItems: "center", flexDirection: "column" },
  shown: {
    opacity: 1,
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
    transitionDelay: "0s",
  },
  thumbVertical: {
    width: { default: 4, ":hover": { default: null, [media.hover]: 6 } },
    minHeight: 24,
  },
  thumbHorizontal: {
    height: { default: 4, ":hover": { default: null, [media.hover]: 6 } },
    minWidth: 24,
  },
  thumb: {
    borderRadius: radius.pill,
    backgroundColor: {
      default: color.strokeDefault,
      ":hover": { default: null, [media.hover]: color.strokeStrong },
      ":active": color.strokeStrong,
    },
    transitionProperty: "width, height, background-color",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
  },
});
