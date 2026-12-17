"use client";

import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardCode,
  MeasuringStrategy,
  pointerWithin,
  rectIntersection,
  useDroppable,
} from "@dnd-kit/core";
import type {
  Collision,
  CollisionDetection,
  DragCancelEvent,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  DropAnimation,
  KeyboardCoordinateGetter,
  UniqueIdentifier,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import * as stylex from "@stylexjs/stylex";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

import { MenuGroup, MenuItem } from "./menu.tsx";
import { ScrollArea } from "./scroll-area.tsx";
import { Segment, SegmentedControl } from "./segmented-control.tsx";
import {
  DragStatus,
  feelLift,
  Grip,
  silent,
  slide,
  useDragSensors,
} from "./sortable.tsx";
import { usePortalContainer } from "./theme-scope.tsx";
import { color, radius, shadow, text } from "./tokens.stylex.ts";

/** One column of a Board and the cards in it, in the order they are shown. */
export interface BoardColumn<T> {
  /** Names the column in `onMove` and never changes, such as a status. */
  id: string;
  /** The column's name, shown in its header: "In progress". */
  title: string;
  items: ReadonlyArray<T>;
}

/** A card's place on the board: its column, and its place there counted from 0. */
export interface BoardPlace {
  column: string;
  index: number;
}

/** Where a card moved: its place before and after. */
export interface BoardMove<T> {
  item: T;
  from: BoardPlace;
  to: BoardPlace;
}

/** What `renderCard` gets beside the item. */
export interface BoardCardParts {
  /**
   * The grip that moves the card, named "Move" and the item's label. Put it
   * at the end of the card's header, after any other control.
   */
  handle: ReactNode;
  /**
   * A "Move to" group of menu items, one for each other column, that move
   * the card to the end of that column. Put it in the card's Menu: it is
   * how a card changes column on a phone, which shows one column at a time,
   * and without dragging anywhere.
   */
  moves: ReactNode;
}

export interface BoardProps<T> {
  /** The columns, in the order they are shown, each with its cards. */
  columns: ReadonlyArray<BoardColumn<T>>;
  /** A key that names one item and never changes, such as its id. */
  getKey: (item: T) => string | number;
  /**
   * The item's name, as a person reads it on the card. The grip is named
   * "Move" and this, and each announcement speaks it.
   */
  getLabel: (item: T) => string;
  /**
   * Called when a card is dropped in a new place or moved from its menu,
   * with every column and its cards in the new order, and the move that
   * made it. Set `columns` to `next`: the board shows the cards it is given.
   */
  onMove: (next: Array<BoardColumn<T>>, move: BoardMove<T>) => void;
  /** Draws one item as a `Card`, with `handle` and `moves` in its header. */
  renderCard: (item: T, card: BoardCardParts) => ReactNode;
  /** Names the board, such as "Northwind tasks". */
  label: string;
  /**
   * Turns off every grip and move while the cards cannot move, such as
   * during a save or for someone who may only read the board.
   */
  disabled?: boolean;
  /**
   * Styles the board, such as its height. Given one, each column scrolls
   * its own cards; without one, the board is as tall as its longest column.
   */
  xstyle?: stylex.StyleXStyles;
}

type Key = UniqueIdentifier;

interface Lane {
  id: string;
  keys: Array<Key>;
}

interface Drag {
  key: Key;
  /** A keyboard drag moves the card itself; a pointer drags a copy. */
  keyboard: boolean;
  from: BoardPlace;
  lanes: Array<Lane>;
}

const arrows: ReadonlySet<string> = new Set([
  KeyboardCode.Down,
  KeyboardCode.Up,
  KeyboardCode.Left,
  KeyboardCode.Right,
]);

const of = (index: number, count: number) =>
  `position ${index + 1} of ${count}`;

// True in the browser once hydrated, false on the server and while hydrating.
const subscribeNever = () => () => {};
const onClient = () => true;
const onServer = () => false;

const instructions = {
  draggable:
    "To move a card, press Space to pick it up. The Up and Down Arrow keys move it within its column, the Left and Right Arrow keys move it to the next column, and Space drops it. Press Escape to put it back.",
};

// The columns measure themselves while a card is held, as one that gains
// or loses a card changes height.
const measuring = { droppable: { strategy: MeasuringStrategy.Always } };

// A column on a phone's screen, or a board as narrow, shows alone.
const narrow = "@container ivy-board (max-width: 639px)";

const shown = (rect: { width: number; height: number } | undefined) =>
  rect != null && rect.width > 0 && rect.height > 0;

function laneWith(from: ReadonlyArray<Lane>, key: UniqueIdentifier) {
  return from.findIndex((lane) => lane.keys.includes(key));
}

// Where the held card lands if dropped now: in the column that holds it,
// at the place of the card it is over, or its own.
function landing(
  from: ReadonlyArray<Lane>,
  key: UniqueIdentifier,
  over: UniqueIdentifier | null | undefined,
) {
  const lane = laneWith(from, key);
  const keys = from[lane]?.keys ?? [];
  const overIndex = over == null ? -1 : keys.indexOf(over);
  return {
    lane,
    index: overIndex === -1 ? keys.indexOf(key) : overIndex,
    count: keys.length,
  };
}

/** Reads a duration token from the page, in milliseconds. */
function duration(element: Element, name: string): number {
  const value = getComputedStyle(element).getPropertyValue(name).trim();
  const amount = Number.parseFloat(value);
  if (Number.isNaN(amount)) {
    return 0;
  }
  return value.endsWith("ms") ? amount : amount * 1000;
}

/**
 * Columns of cards a person moves through stages, such as a project's tasks
 * by status. Each card has a grip: drag it with a mouse, hold it and drag on
 * a touch screen, or press Space on it and move it with the arrow keys,
 * within its column and across to the next. Every pick-up, move and drop is
 * announced. A board narrower than 640px shows one column at a time, chosen
 * above it, and a card's menu moves it to another column. The board does
 * not keep the cards: `onMove` hands back the new columns to set.
 */
export function Board<T>({
  columns,
  getKey,
  getLabel,
  onMove,
  renderCard,
  label,
  disabled = false,
  xstyle,
}: BoardProps<T>) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const portal = usePortalContainer();
  const [announcement, setAnnouncement] = useState("");
  const [drag, setDrag] = useState<Drag | null>(null);
  const [chosen, setChosen] = useState<string | undefined>(columns[0]?.id);
  const [dropAnimation, setDropAnimation] = useState<DropAnimation | null>(
    null,
  );
  // The dragged copy renders in a portal, once there is a page to put it in.
  const mounted = useSyncExternalStore(subscribeNever, onClient, onServer);
  const visible = columns.some((column) => column.id === chosen)
    ? chosen
    : columns[0]?.id;

  const given = useMemo(
    () =>
      columns.map((column) => ({
        id: column.id,
        keys: column.items.map(getKey),
      })),
    [columns, getKey],
  );
  const items = useMemo(() => {
    const byKey = new Map<Key, T>();
    for (const column of columns) {
      for (const item of column.items) {
        byKey.set(getKey(item), item);
      }
    }
    return byKey;
  }, [columns, getKey]);
  const lanes = drag?.lanes ?? given;

  // The drop target of each column, apart from any card's key.
  const laneId = (column: string) => `${id}-column-${column}`;
  const laneOf = new Map<UniqueIdentifier, number>(
    columns.map((column, index) => [laneId(column.id), index]),
  );

  // Read by the keyboard and collision handlers, which the library keeps
  // from the render a drag started in.
  const latest = useRef({ lanes, laneOf, drag });
  useLayoutEffect(() => {
    latest.current = { lanes, laneOf, drag };
  });
  // Where the arrow keys last sent the held card, and the place in a new
  // column it takes once it gets there.
  const keyboardTarget = useRef<UniqueIdentifier | null>(null);
  const pendingIndex = useRef<number | null>(null);
  // The place last announced, so a report of the card over its own place
  // is not read as a move.
  const lastPlace = useRef("");
  const grips = useRef(new Map<Key, HTMLButtonElement>());
  const registerGrip = useCallback(
    (key: Key, grip: HTMLButtonElement | null) => {
      if (grip == null) {
        grips.current.delete(key);
      } else {
        grips.current.set(key, grip);
      }
    },
    [],
  );
  // A card moved from its menu, whose grip takes the focus its menu had.
  const refocus = useRef<{ key: Key; lane: number; index: number } | null>(
    null,
  );

  const sensors = useDragSensors(keyboardCoordinates);

  const titleOf = (lane: number) => columns[lane]?.title ?? "";
  const nameOf = (key: Key) => {
    const item = items.get(key);
    return item === undefined ? "" : getLabel(item);
  };

  // The arrow keys move the held card by its place, not by distance: Up and
  // Down to the card before or after, Left and Right to the same place in
  // the next column on screen. The coordinates returned only scroll it
  // into view; collision detection reads the place chosen here.
  function keyboardCoordinates(
    ...[event, { context }]: Parameters<KeyboardCoordinateGetter>
  ): ReturnType<KeyboardCoordinateGetter> {
    if (!arrows.has(event.code)) {
      return undefined;
    }
    event.preventDefault();
    const { active, over, droppableRects } = context;
    if (active == null) {
      return undefined;
    }
    const { lanes: now } = latest.current;
    const here = landing(now, active.id, over?.id);
    const keys = now[here.lane]?.keys ?? [];
    let target: UniqueIdentifier | undefined;
    if (event.code === KeyboardCode.Down || event.code === KeyboardCode.Up) {
      target = keys[here.index + (event.code === KeyboardCode.Down ? 1 : -1)];
    } else {
      const step = event.code === KeyboardCode.Right ? 1 : -1;
      for (
        let lane = here.lane + step;
        lane >= 0 && lane < now.length;
        lane += step
      ) {
        const next = now[lane];
        // A column hidden on a phone has no size, and is passed over.
        if (next !== undefined && shown(droppableRects.get(laneId(next.id)))) {
          target = laneId(next.id);
          pendingIndex.current = Math.min(here.index, next.keys.length);
          break;
        }
      }
    }
    if (target === undefined) {
      return undefined;
    }
    keyboardTarget.current = target;
    const rect = droppableRects.get(target);
    return rect == null ? undefined : { x: rect.left, y: rect.top };
  }

  const detectCollisions: CollisionDetection = (args) => {
    const { drag: held, lanes: now, laneOf: lanesById } = latest.current;
    if (held?.keyboard === true) {
      return [{ id: keyboardTarget.current ?? args.active.id }];
    }
    // Columns hidden on a phone, and the cards in them, have no size.
    const scoped = {
      ...args,
      droppableContainers: args.droppableContainers.filter((container) =>
        shown(args.droppableRects.get(container.id)),
      ),
    };
    const within = pointerWithin(scoped);
    const hits = within.length > 0 ? within : rectIntersection(scoped);
    const card = hits.find((hit) => !lanesById.has(hit.id));
    if (card !== undefined) {
      return [card];
    }
    const column = hits.find((hit) => lanesById.has(hit.id));
    if (column === undefined) {
      return [];
    }
    // Past the last card, or between two, the nearest card is the place.
    const keys = now[lanesById.get(column.id) ?? -1]?.keys ?? [];
    const nearest = closestCenter({
      ...scoped,
      droppableContainers: scoped.droppableContainers.filter((container) =>
        keys.includes(container.id),
      ),
    });
    const first: Collision | undefined = nearest[0];
    return [first ?? column];
  };

  const onDragStart = ({ active, activatorEvent }: DragStartEvent) => {
    const lane = laneWith(given, active.id);
    const keys = given[lane]?.keys ?? [];
    const index = keys.indexOf(active.id);
    const keyboard = activatorEvent instanceof KeyboardEvent;
    keyboardTarget.current = null;
    pendingIndex.current = null;
    const element = root.current;
    const settle =
      element == null ? 0 : duration(element, "--ivy-motion-enter");
    setDropAnimation(
      keyboard || settle === 0
        ? null
        : {
            duration: settle,
            easing: getComputedStyle(element ?? document.documentElement)
              .getPropertyValue("--ivy-motion-ease")
              .trim(),
          },
    );
    setDrag({
      key: active.id,
      keyboard,
      from: { column: given[lane]?.id ?? "", index },
      lanes: given,
    });
    feelLift(activatorEvent);
    lastPlace.current = `${lane} ${index}`;
    setAnnouncement(
      `Picked up ${nameOf(active.id)} in ${titleOf(lane)}, ${of(index, keys.length)}.`,
    );
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    const held = latest.current.drag;
    if (over == null || held == null) {
      return;
    }
    let now = held.lanes;
    const from = laneWith(now, active.id);
    const to = latest.current.laneOf.get(over.id) ?? laneWith(now, over.id);
    if (from === -1 || to === -1) {
      return;
    }
    if (from !== to) {
      const target = now[to]?.keys ?? [];
      let index: number;
      if (latest.current.laneOf.has(over.id)) {
        index = pendingIndex.current ?? target.length;
      } else {
        // Over a card in another column, the held card goes before it, or
        // after it once past its middle.
        const overIndex = target.indexOf(over.id);
        const moved = active.rect.current.translated;
        const below =
          moved != null && moved.top > over.rect.top + over.rect.height / 2;
        index = overIndex + (below ? 1 : 0);
      }
      pendingIndex.current = null;
      now = now.map((lane, laneIndex) => {
        if (laneIndex === from) {
          return {
            ...lane,
            keys: lane.keys.filter((key) => key !== active.id),
          };
        }
        if (laneIndex === to) {
          const keys = [...lane.keys];
          keys.splice(index, 0, active.id);
          return { ...lane, keys };
        }
        return lane;
      });
      const next = { ...held, lanes: now };
      latest.current.drag = next;
      latest.current.lanes = now;
      setDrag(next);
    }
    const place = landing(now, active.id, over.id);
    if (`${place.lane} ${place.index}` !== lastPlace.current) {
      lastPlace.current = `${place.lane} ${place.index}`;
      setAnnouncement(
        `Moved ${nameOf(active.id)} to ${titleOf(place.lane)}, ${of(place.index, place.count)}.`,
      );
    }
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const held = latest.current.drag;
    keyboardTarget.current = null;
    pendingIndex.current = null;
    if (held == null) {
      return;
    }
    if (over == null) {
      putBack(held);
      return;
    }
    const place = landing(held.lanes, active.id, over.id);
    const lane = held.lanes[place.lane];
    if (lane === undefined) {
      putBack(held);
      return;
    }
    const keys = arrayMove(
      [...lane.keys],
      lane.keys.indexOf(active.id),
      place.index,
    );
    const next = held.lanes.map((each, index) =>
      index === place.lane ? { ...each, keys } : each,
    );
    setDrag(null);
    setAnnouncement(
      `Dropped ${nameOf(held.key)} in ${titleOf(place.lane)}, ${of(place.index, keys.length)}.`,
    );
    const item = items.get(held.key);
    const to = { column: lane.id, index: place.index };
    if (
      item !== undefined &&
      (to.column !== held.from.column || to.index !== held.from.index)
    ) {
      onMove(toColumns(next), { item, from: held.from, to });
    }
  };

  const onDragCancel = (_event: DragCancelEvent) => {
    keyboardTarget.current = null;
    pendingIndex.current = null;
    const held = latest.current.drag;
    if (held != null) {
      putBack(held);
    }
  };

  function putBack(held: Drag) {
    setDrag(null);
    const lane = columns.findIndex((column) => column.id === held.from.column);
    setAnnouncement(
      `Returned ${nameOf(held.key)} to ${titleOf(lane)}, ${of(held.from.index, given[lane]?.keys.length ?? 0)}.`,
    );
  }

  function toColumns(from: ReadonlyArray<Lane>): Array<BoardColumn<T>> {
    return columns.map((column, index) => ({
      ...column,
      items: (from[index]?.keys ?? []).flatMap((key) => {
        const item = items.get(key);
        return item === undefined ? [] : [item];
      }),
    }));
  }

  // A card moved from its menu goes to the end of the column chosen.
  function moveTo(key: Key, column: string) {
    const from = laneWith(given, key);
    const to = columns.findIndex((each) => each.id === column);
    const item = items.get(key);
    if (from === -1 || to === -1 || from === to || item === undefined) {
      return;
    }
    const index = given[from]?.keys.indexOf(key) ?? -1;
    const next = given.map((lane, laneIndex) => {
      if (laneIndex === from) {
        return { ...lane, keys: lane.keys.filter((each) => each !== key) };
      }
      if (laneIndex === to) {
        return { ...lane, keys: [...lane.keys, key] };
      }
      return lane;
    });
    const count = next[to]?.keys.length ?? 0;
    refocus.current = { key, lane: from, index };
    setAnnouncement(
      `Moved ${nameOf(key)} to ${titleOf(to)}, ${of(count - 1, count)}.`,
    );
    onMove(toColumns(next), {
      item,
      from: { column: given[from]?.id ?? "", index },
      to: { column, index: count - 1 },
    });
  }

  // A card that changes column is drawn anew there, so its grip takes the
  // focus back: while held from the keyboard, and after a move from its
  // menu, whose button went with the card. A card moved out of sight on a
  // phone hands the focus to the card that took its place.
  useEffect(() => {
    if (drag?.keyboard === true) {
      const grip = grips.current.get(drag.key);
      if (grip != null && document.activeElement !== grip) {
        grip.focus({ preventScroll: true });
      }
    }
  }, [drag]);
  useEffect(() => {
    const moved = refocus.current;
    if (moved == null) {
      return;
    }
    refocus.current = null;
    const own = grips.current.get(moved.key);
    if (own != null && own.getClientRects().length > 0) {
      own.focus();
      return;
    }
    const keys = given[moved.lane]?.keys ?? [];
    const neighbor = keys[Math.min(moved.index, keys.length - 1)];
    const grip = neighbor === undefined ? null : grips.current.get(neighbor);
    if (grip != null) {
      grip.focus();
    }
  }, [given]);

  const heldItem = drag == null ? undefined : items.get(drag.key);

  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={detectCollisions}
      measuring={measuring}
      accessibility={{
        announcements: silent,
        screenReaderInstructions: instructions,
      }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
    >
      <div
        ref={root}
        role="region"
        aria-label={label}
        {...stylex.props(s.board, xstyle)}
      >
        {columns.length > 1 && (
          <SegmentedControl
            label="Column"
            value={visible ?? ""}
            onValueChange={setChosen}
            stretch
            xstyle={s.switcher}
          >
            {columns.map((column) => (
              <Segment key={column.id} value={column.id}>
                {column.title}
              </Segment>
            ))}
          </SegmentedControl>
        )}
        <ScrollArea
          orientation="horizontal"
          xstyle={s.scroller}
          viewportXstyle={s.viewport}
        >
          <div {...stylex.props(s.columns)}>
            {columns.map((column, index) => (
              <Column
                key={column.id}
                id={laneId(column.id)}
                title={column.title}
                keys={lanes[index]?.keys ?? []}
                hidden={column.id !== visible}
                disabled={disabled}
              >
                {(key) => {
                  const item = items.get(key);
                  if (item === undefined) {
                    return null;
                  }
                  return (
                    <Item
                      key={key}
                      id={key}
                      label={getLabel(item)}
                      disabled={disabled}
                      keyboard={drag?.keyboard === true}
                      registerGrip={registerGrip}
                      moves={
                        <MenuGroup label="Move to">
                          {columns
                            .filter((other) => other.id !== column.id)
                            .map((other) => (
                              <MenuItem
                                key={other.id}
                                disabled={disabled}
                                onClick={() => moveTo(key, other.id)}
                              >
                                {other.title}
                              </MenuItem>
                            ))}
                        </MenuGroup>
                      }
                    >
                      {(parts) => renderCard(item, parts)}
                    </Item>
                  );
                }}
              </Column>
            ))}
          </div>
        </ScrollArea>
      </div>
      <DragStatus message={announcement} />
      {mounted &&
        createPortal(
          <DragOverlay dropAnimation={dropAnimation}>
            {drag?.keyboard === false && heldItem !== undefined && (
              <div aria-hidden="true" inert {...stylex.props(s.copy)}>
                {renderCard(heldItem, {
                  handle: (
                    <Grip
                      label={`Move ${getLabel(heldItem)}`}
                      disabled={false}
                      dragging
                    />
                  ),
                  moves: null,
                })}
              </div>
            )}
          </DragOverlay>,
          // oxlint-disable-next-line dxnter/no-browser-state-in-render -- read only once mounted, after hydration, so the server never renders the portal
          portal ?? document.body,
        )}
    </DndContext>
  );
}

interface ColumnProps {
  id: string;
  title: string;
  keys: Array<Key>;
  hidden: boolean;
  disabled: boolean;
  children: (key: Key) => ReactNode;
}

function Column({ id, title, keys, hidden, disabled, children }: ColumnProps) {
  const { setNodeRef } = useDroppable({ id, disabled });
  const titleId = `${id}-title`;
  return (
    <div {...stylex.props(s.column, hidden && s.hiddenOnPhone)}>
      <div {...stylex.props(s.header)}>
        <span id={titleId} {...stylex.props(s.title)}>
          {title}
        </span>
        <span {...stylex.props(s.count)}>{keys.length}</span>
      </div>
      <ScrollArea
        viewportRef={setNodeRef}
        xstyle={s.scroller}
        viewportXstyle={[s.viewport, s.body]}
      >
        <SortableContext
          id={id}
          items={keys}
          strategy={verticalListSortingStrategy}
          disabled={disabled}
        >
          <ul aria-labelledby={titleId} {...stylex.props(s.cards)}>
            {keys.map((key) => children(key))}
          </ul>
        </SortableContext>
        {keys.length === 0 && <p {...stylex.props(s.empty)}>No cards</p>}
      </ScrollArea>
    </div>
  );
}

interface ItemProps {
  id: Key;
  label: string;
  disabled: boolean;
  /** A card held from the keyboard is drawn lifted in its place. */
  keyboard: boolean;
  registerGrip: (key: Key, grip: HTMLButtonElement | null) => void;
  moves: ReactNode;
  children: (parts: BoardCardParts) => ReactNode;
}

function Item({
  id,
  label,
  disabled,
  keyboard,
  registerGrip,
  moves,
  children,
}: ItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled });
  const activatorRef = useCallback(
    (grip: HTMLButtonElement | null) => {
      setActivatorNodeRef(grip);
      registerGrip(id, grip);
    },
    [setActivatorNodeRef, registerGrip, id],
  );
  const handle = (
    <Grip
      label={`Move ${label}`}
      disabled={disabled}
      dragging={isDragging}
      activatorRef={activatorRef}
      attributes={attributes}
      listeners={listeners}
    />
  );
  return (
    <li
      ref={setNodeRef}
      {...stylex.props(
        s.card,
        slide(transform, transition),
        isDragging && (keyboard ? s.lifted : s.gap),
      )}
    >
      {children({ handle, moves })}
    </li>
  );
}

const s = stylex.create({
  board: {
    // A size container has no width of its own, so fill the parent.
    width: "100%",
    containerType: "inline-size",
    containerName: "ivy-board",
    display: "flex",
    flexDirection: "column",
    gap: 12,
    minWidth: 0,
    minHeight: 0,
  },
  // Above the column on a phone, which shows one at a time.
  switcher: { display: { default: "none", [narrow]: "grid" } },
  // A ScrollArea that takes what room its flex parent gives it, whose
  // viewport scrolls once that runs out.
  scroller: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
    display: "flex",
    flexDirection: "column",
  },
  viewport: { flexGrow: 1, flexShrink: 1, minHeight: 0, height: "auto" },
  // Side by side, scrolling sideways past the board's edge. A held card
  // near either edge scrolls it.
  columns: {
    boxSizing: "border-box",
    display: "flex",
    alignItems: "flex-start",
    gap: 12,
    height: "100%",
  },
  // A sunken lane whose corners nest around the cards' (decision 0008).
  column: {
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    flexShrink: 0,
    width: { default: 288, [narrow]: "100%" },
    maxHeight: "100%",
    borderRadius: `calc(${radius.card} + 8px)`,
    backgroundColor: color.surfaceSunken,
    boxShadow: `inset 0 0 0 1px ${color.strokeSubtle}`,
  },
  hiddenOnPhone: { display: { default: "flex", [narrow]: "none" } },
  // The title sits in line with the text of the cards below, inside their
  // 1px border and 12px padding.
  header: {
    display: "flex",
    alignItems: "baseline",
    gap: 8,
    minHeight: 40,
    boxSizing: "border-box",
    paddingBlock: 10,
    paddingInline: 21,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
  },
  title: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontWeight: 600,
    color: color.textPrimary,
  },
  count: {
    flexShrink: 0,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
  // The cards scroll inside a column taller than the board.
  body: {
    boxSizing: "border-box",
    paddingInline: 8,
    paddingBottom: 8,
  },
  cards: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },
  card: {
    position: "relative",
    borderRadius: radius.card,
  },
  // The place a dragged card will land: a dashed outline of its size.
  gap: {
    visibility: "hidden",
    "::after": {
      content: '""',
      visibility: "visible",
      position: "absolute",
      inset: 0,
      borderRadius: radius.card,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: color.strokeStrong,
    },
  },
  // A card held from the keyboard is picked up in its place (decision 0010).
  lifted: {
    zIndex: 2,
    boxShadow: shadow.raised,
  },
  // The copy a pointer drags, picked up off the board.
  copy: {
    height: "100%",
    borderRadius: radius.card,
    boxShadow: shadow.raised,
    cursor: "grabbing",
  },
  // An empty column is still a place to drop a card.
  empty: {
    boxSizing: "border-box",
    display: "grid",
    placeItems: "center",
    minHeight: 72,
    margin: 0,
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: color.strokeDefault,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
});
