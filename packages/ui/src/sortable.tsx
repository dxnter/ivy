"use client";

import {
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type {
  Announcements,
  DraggableAttributes,
  DraggableSyntheticListeners,
  KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import type { useSortable } from "@dnd-kit/sortable";
import * as stylex from "@stylexjs/stylex";
import type { Ref } from "react";

import { IconButton } from "./button.tsx";
import { iconGripVertical } from "./icon-set.ts";
import { media } from "./media.stylex.ts";
import { haptic } from "./press.ts";
import { motion } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

// What SortableList and Board share: how a drag starts under a mouse, a
// finger and the keyboard, the grip that starts it, how the things making
// room slide, and the polite live region that reports each step.

// A press on a finger waits this long before it lifts the item, and gives
// way to a scroll if the finger moves further first.
const touchDelay = 250;
const touchTolerance = 10;

/**
 * Each component speaks through its own polite live region, so the
 * library's assertive one stays empty.
 */
export const silent: Announcements = {
  onDragStart: () => undefined,
  onDragOver: () => undefined,
  onDragEnd: () => undefined,
  onDragCancel: () => undefined,
};

/** Whether the person asked for less motion. False while rendering on a server. */
export const reducedMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A mouse that moves 4px, a finger held still for a quarter of a second,
 * or Space on the grip starts a drag. The keyboard moves to where
 * `coordinateGetter` says, and an item moved past the edge scrolls into
 * view, at once under reduced motion.
 */
export function useDragSensors(coordinateGetter: KeyboardCoordinateGetter) {
  return useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: touchDelay, tolerance: touchTolerance },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter,
      // oxlint-disable-next-line dxnter/no-browser-state-in-render -- a sensor option renders no markup, so the server and the first client render still match
      scrollBehavior: reducedMotion() ? "auto" : "smooth",
    }),
  );
}

/** A finger held long enough to lift the item feels it land. */
export function feelLift(activatorEvent: Event) {
  if ("touches" in activatorEvent) {
    haptic();
  }
}

/** The polite live region a drag reports into. */
export function DragStatus({ message }: { message: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      {...stylex.props(visuallyHidden.text)}
    >
      {message}
    </div>
  );
}

export interface GripProps {
  /** The grip's name, such as "Reorder Design". */
  label: string;
  disabled: boolean;
  dragging: boolean;
  /** Left off on a copy of the grip, such as one drawn on a dragged card. */
  activatorRef?: Ref<HTMLButtonElement> | undefined;
  attributes?: DraggableAttributes | undefined;
  listeners?: DraggableSyntheticListeners | undefined;
}

/** The button that picks an item up, described by the keys that move it. */
export function Grip({
  label,
  disabled,
  dragging,
  activatorRef,
  attributes,
  listeners,
}: GripProps) {
  return (
    <IconButton
      ref={activatorRef}
      label={label}
      icon={iconGripVertical}
      disabled={disabled}
      aria-describedby={attributes?.["aria-describedby"]}
      {...listeners}
      xstyle={!disabled && (dragging ? s.grabbing : s.grab)}
    />
  );
}

/**
 * How an item making room is drawn: moved by the library's transform, and
 * sliding there unless the library asks to set it in place without motion,
 * which it does with a zero-length transition.
 */
export function slide(
  transform: ReturnType<typeof useSortable>["transform"],
  transition: string | undefined,
): stylex.StyleXStyles {
  const sliding = transition != null && !/ 0ms /.test(transition);
  const shift =
    transform == null || (transform.x === 0 && transform.y === 0)
      ? null
      : `translate3d(${transform.x}px, ${transform.y}px, 0)`;
  return [shift != null && s.shift(shift), sliding && s.sliding];
}

const s = stylex.create({
  shift: (transform: string) => ({ transform }),
  // Items making room slide aside; the held item follows the pointer at
  // once and settles into its place on the same curve when dropped.
  sliding: {
    transitionProperty: "transform",
    transitionDuration: { default: motion.enter, [media.reducedMotion]: "0s" },
    transitionTimingFunction: motion.ease,
  },
  grab: { cursor: "grab" },
  grabbing: { cursor: "grabbing" },
});
