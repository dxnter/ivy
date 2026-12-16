"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type {
  Announcements,
  DragCancelEvent,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  Modifier,
  UniqueIdentifier,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import * as stylex from "@stylexjs/stylex";
import { useId, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

import { IconButton } from "./button.tsx";
import { iconGripVertical } from "./icon-set.ts";
import { List, RowDragContext } from "./list.tsx";
import type { RowDrag } from "./list.tsx";
import { media } from "./media.stylex.ts";
import { haptic } from "./press.ts";
import { color, motion, shadow } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

/** Where an item moved: its place before and after, counted from 0. */
export interface SortableMove<T> {
  item: T;
  from: number;
  to: number;
}

/** What `renderItem` gets beside the item. */
export interface SortableRow {
  /**
   * The grip that moves the row, named "Reorder" and the item's label. Put
   * it in the ListRow's `actions`, after any other control.
   */
  handle: ReactNode;
}

export interface SortableListProps<T> {
  /** The items, in the order they are shown. */
  items: ReadonlyArray<T>;
  /** A key that names one item and never changes, such as its id. */
  getKey: (item: T) => string | number;
  /**
   * The item's name, as a person reads it in the row. The grip is named
   * "Reorder" and this, and each announcement speaks it.
   */
  getLabel: (item: T) => string;
  /**
   * Called when a row is dropped in a new place, with every item in the new
   * order and the move that made it. Set `items` to `next`: the list shows
   * the order it is given.
   */
  onReorder: (next: Array<T>, move: SortableMove<T>) => void;
  /** Draws one item as a `ListRow`, with `handle` among its `actions`. */
  renderItem: (item: T, row: SortableRow) => ReactNode;
  /** Names the list, such as "Project stages". */
  label: string;
  /** Turns off every grip while the order cannot change, such as during a save. */
  disabled?: boolean;
  xstyle?: stylex.StyleXStyles;
}

// A press on a finger waits this long before it lifts the row, and gives way
// to a scroll if the finger moves further first.
const touchDelay = 250;
const touchTolerance = 10;

// The row moves only up and down, whatever way the pointer strays.
const vertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

// The list speaks through its own polite live region, so the library's
// assertive one stays empty.
const silent: Announcements = {
  onDragStart: () => undefined,
  onDragOver: () => undefined,
  onDragEnd: () => undefined,
  onDragCancel: () => undefined,
};

const reducedMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const instructions = {
  draggable:
    "To reorder, press Space to pick up the row, the Up and Down Arrow keys to move it, and Space again to drop it. Press Escape to put it back.",
};

/**
 * A `List` a person puts in their own order, such as the stages of a
 * project. Each row has a grip: drag it with a mouse, hold it and drag on a
 * touch screen, or press Space on it, move with the arrow keys and press
 * Space again. Every pick-up, move and drop is announced. The list does not
 * keep the order: `onReorder` hands back the new one to set as `items`.
 */
export function SortableList<T>({
  items,
  getKey,
  getLabel,
  onReorder,
  renderItem,
  label,
  disabled = false,
  xstyle,
}: SortableListProps<T>) {
  const id = useId();
  const [announcement, setAnnouncement] = useState("");
  // The key last announced as the landing place, so the first report of
  // the row over itself is not read as a move.
  const lastOver = useRef<UniqueIdentifier | null>(null);
  const keys = useMemo(() => items.map(getKey), [items, getKey]);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: touchDelay, tolerance: touchTolerance },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      // A row moved past the edge scrolls into view, at once under reduced
      // motion.
      scrollBehavior: reducedMotion() ? "auto" : "smooth",
    }),
  );
  const locked = disabled || items.length < 2;

  const place = (key: UniqueIdentifier | undefined) =>
    key === undefined ? -1 : keys.indexOf(key);
  const name = (index: number) => {
    const item = items[index];
    return item === undefined ? "" : getLabel(item);
  };
  const of = (index: number) => `position ${index + 1} of ${items.length}`;

  const onDragStart = ({ active, activatorEvent }: DragStartEvent) => {
    lastOver.current = active.id;
    const from = place(active.id);
    // A finger held long enough to lift the row feels it land.
    if ("touches" in activatorEvent) {
      haptic();
    }
    setAnnouncement(`Picked up ${name(from)} at ${of(from)}.`);
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (over == null || over.id === lastOver.current) {
      return;
    }
    lastOver.current = over.id;
    setAnnouncement(
      `Moved ${name(place(active.id))} to ${of(place(over.id))}.`,
    );
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    lastOver.current = null;
    const from = place(active.id);
    const to = over == null ? -1 : place(over.id);
    if (to === -1) {
      setAnnouncement(`Returned ${name(from)} to ${of(from)}.`);
      return;
    }
    setAnnouncement(`Dropped ${name(from)} at ${of(to)}.`);
    const item = items[from];
    if (from !== to && item !== undefined) {
      onReorder(arrayMove([...items], from, to), { item, from, to });
    }
  };

  const onDragCancel = ({ active }: DragCancelEvent) => {
    lastOver.current = null;
    const from = place(active.id);
    setAnnouncement(`Returned ${name(from)} to ${of(from)}.`);
  };

  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[vertical]}
      autoScroll={{ threshold: { x: 0, y: 0.2 } }}
      accessibility={{
        announcements: silent,
        screenReaderInstructions: instructions,
      }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
    >
      <SortableContext
        id={`${id}-items`}
        items={keys}
        strategy={verticalListSortingStrategy}
        disabled={locked}
      >
        <List aria-label={label} xstyle={xstyle}>
          {items.map((item, index) => (
            <Row
              key={keys[index]}
              id={keys[index] ?? index}
              label={getLabel(item)}
              disabled={locked}
            >
              {(row) => renderItem(item, row)}
            </Row>
          ))}
        </List>
      </SortableContext>
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        {...stylex.props(visuallyHidden.text)}
      >
        {announcement}
      </div>
    </DndContext>
  );
}

interface RowProps {
  id: UniqueIdentifier;
  label: string;
  disabled: boolean;
  children: (row: SortableRow) => ReactNode;
}

function Row({ id, label, disabled, children }: RowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
    index,
    activeIndex,
    overIndex,
  } = useSortable({ id, disabled });
  // The hairlines follow the order on screen: the row that rises to the
  // top while the first is held loses the one above it, and the first row
  // gains one when a held row takes its place.
  const rises = index === 1 && activeIndex === 0 && overIndex > 0;
  const sinks = index === 0 && activeIndex > 0 && overIndex === 0;
  // The library reports a zero-length transition for the frame it needs to
  // set a row in place without motion; any other one is a slide.
  const sliding = transition != null && !/ 0ms /.test(transition);
  const shift =
    transform == null || (transform.x === 0 && transform.y === 0)
      ? null
      : `translate3d(${transform.x}px, ${transform.y}px, 0)`;
  const drag: RowDrag = {
    ref: setNodeRef,
    xstyle: [
      shift != null && s.shift(shift),
      sliding && s.sliding,
      isDragging && s.lifted,
      rises && s.top,
      sinks && s.divided,
    ],
  };
  const handle = (
    <IconButton
      ref={setActivatorNodeRef}
      label={`Reorder ${label}`}
      icon={iconGripVertical}
      disabled={disabled}
      aria-describedby={attributes["aria-describedby"]}
      {...listeners}
      xstyle={!disabled && (isDragging ? s.grabbing : s.grab)}
    />
  );
  return <RowDragContext value={drag}>{children({ handle })}</RowDragContext>;
}

const s = stylex.create({
  shift: (transform: string) => ({ transform }),
  // Rows making room slide aside; the held row follows the pointer at once
  // and settles into its place on the same curve when dropped.
  sliding: {
    transitionProperty: "transform",
    transitionDuration: { default: motion.enter, [media.reducedMotion]: "0s" },
    transitionTimingFunction: motion.ease,
  },
  // The held row is picked up off the list (decision 0010): a raised
  // surface whose edge reaches 8px past the text, which stays in line with
  // the rows around it, and no hairline of its own.
  lifted: {
    position: "relative",
    zIndex: 2,
    marginInline: -8,
    paddingInline: 8,
    borderRadius: 8,
    backgroundColor: color.surfaceRaised,
    boxShadow: `${shadow.raised}, inset 0 0 0 1px ${color.strokeSubtle}`,
    cursor: "grabbing",
    "::after": { content: "none" },
  },
  top: { "::after": { content: "none" } },
  divided: { "::after": { content: '""' } },
  grab: { cursor: "grab" },
  grabbing: { cursor: "grabbing" },
});
