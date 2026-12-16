"use client";

import * as stylex from "@stylexjs/stylex";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type {
  ComponentProps,
  MouseEvent,
  PointerEvent,
  ReactNode,
  Ref,
} from "react";

import { assignRef } from "./assign-ref.ts";
import { IconButton } from "./button.tsx";
import { iconChevronRight, iconEllipsis } from "./icon-set.ts";
import { Icon, IconTile, renderIcon } from "./icon.tsx";
import type { IconDefinition, IconSlot } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { Menu, MenuItem, MenuSeparator } from "./menu.tsx";
import { haptic } from "./press.ts";
import { color, motion, text } from "./tokens.stylex.ts";

export interface ListProps extends Omit<
  ComponentProps<"ul">,
  "className" | "style"
> {
  xstyle?: stylex.StyleXStyles;
  /** `ListRow`s. */
  children: ReactNode;
}

/**
 * A list of records a person owns and acts on, such as their devices, keys
 * or members: one `ListRow` each, divided by hairlines. Name it with
 * `aria-label` or `aria-labelledby`. Its rows lay themselves out by the
 * list's own width, not the screen's, so a list in a narrow column wraps as
 * it would on a phone.
 */
export function List({ xstyle, children, ...props }: ListProps) {
  return (
    <ul {...props} {...stylex.props(s.list, xstyle)}>
      {children}
    </ul>
  );
}

/**
 * What a row takes from the SortableList it sits in: the node the list
 * measures and moves, and how the row is drawn while it moves.
 */
export interface RowDrag {
  ref: Ref<HTMLLIElement>;
  xstyle: stylex.StyleXStyles;
}

export const RowDragContext = createContext<RowDrag | null>(null);

/** An action on a row: revealed by a swipe, and listed in the row's menu. */
export interface ListRowAction {
  /** What it does, as a verb: "Archive", "Delete". */
  label: string;
  /** Drawn above the label in the swipe, and before it in the menu. */
  icon?: IconSlot;
  /**
   * `danger` for an action that destroys something: it is drawn in the
   * danger color, and listed last in the menu.
   * @default "default"
   */
  tone?: "default" | "danger";
  onAction: () => void;
}

/** The actions a swipe across a row reveals, from either side. */
export interface ListRowSwipeActions {
  /**
   * Revealed by a swipe toward the end, from the start edge. The first is
   * the primary: it sits at the edge and runs on a full swipe.
   */
  leading?: ReadonlyArray<ListRowAction>;
  /**
   * Revealed by a swipe toward the start, from the end edge. The first is
   * the primary: it sits at the edge and runs on a full swipe.
   */
  trailing?: ReadonlyArray<ListRowAction>;
}

export interface ListRowProps {
  /** An icon, drawn on a tile: what kind of thing the row is. */
  icon?: IconDefinition;
  /** Anything else at the start, such as an Avatar. Used when `icon` is not. */
  leading?: ReactNode;
  title: ReactNode;
  /** Short labels after the title: "This device", "Invited". */
  badges?: ReactNode;
  /** One line under the title; it wraps on a narrow list. */
  description?: ReactNode;
  /**
   * Quiet text at the end, such as when it was last used. On a narrow list
   * it moves under the description rather than crowd the title.
   */
  meta?: ReactNode;
  /** Decorative, noninteractive content before the actions, such as a small chart. */
  visual?: ReactNode;
  /** Controls at the end: an IconButton, a Menu. */
  actions?: ReactNode;
  /**
   * Makes the whole row a button that opens the record, such as its details
   * in a sheet, with a chevron at the end. Its `actions` stay their own
   * buttons above it.
   */
  onPress?: () => void;
  /**
   * Names the row's button, when the title alone does not say enough. It
   * holds the title and badges as they read, in their order, so someone who
   * speaks what they see reaches the button (WCAG 2.5.3).
   */
  pressLabel?: string;
  /**
   * Marks the row as the one open beside the list, as in a SplitView: it
   * stays tinted, and its button says it is current.
   */
  current?: boolean;
  /**
   * Actions a swipe across the row reveals on a touch screen. A full swipe
   * runs the primary one; a shorter one leaves them open to tap. The row
   * also gets a menu of the same actions at its end, for a mouse, a
   * keyboard and assistive technology, so give it no menu of its own.
   */
  swipeActions?: ListRowSwipeActions;
  /**
   * Names the menu of `swipeActions`. Defaults to the title and "actions",
   * as "Studio laptop actions", when the title is text.
   */
  actionsLabel?: string;
  xstyle?: stylex.StyleXStyles;
}

/** The width of each action a swipe reveals and leaves open, in pixels. */
const actionWidth = 72;
/** How far a finger moves before a touch is a swipe or a scroll. */
const slop = 10;
/**
 * Touches this close to the screen's sides are the browser's: a swipe from
 * the edge goes back or forward a page.
 */
const edge = 24;
/** How long the row takes to come to rest after a swipe, in milliseconds. */
const settleFor = 280;

/**
 * A swipe across a row on a touch screen. The row follows the finger, and
 * on release it opens to its actions, runs the primary one after a full
 * swipe, or springs back. A touch that moves up or down first is a scroll,
 * and a touch at the screen's edge is left to the browser.
 */
function useSwipe(actions: ListRowSwipeActions | undefined) {
  const leading = actions?.leading ?? [];
  const trailing = actions?.trailing ?? [];
  const enabled = leading.length > 0 || trailing.length > 0;
  const row = useRef<HTMLLIElement>(null);
  // How far the row has moved, toward the end when positive, in pixels.
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [armed, setArmed] = useState(false);
  // Moving, or coming to rest: the row's parts are drawn shifted. At rest
  // they are not, so a pressable row's button keeps answering across it.
  const [settling, setSettling] = useState(false);
  const gesture = useRef<{
    id: number;
    x: number;
    y: number;
    from: number;
    width: number;
    dir: number;
    swiping: boolean;
  } | null>(null);
  // The click a swipe's lift leaves behind, or that of the tap that closed
  // an open row, is held back. A new press spends it.
  const swallow = useRef(false);
  const closedBy = useRef(false);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  useEffect(() => () => clearTimeout(settleTimer.current), []);

  const opened = (side: number) =>
    (side > 0 ? leading : trailing).length * actionWidth;
  const fullAt = (side: number, width: number) =>
    Math.max(opened(side) + 48, width * 0.6);

  const rest = useCallback((to: number) => {
    setDragging(false);
    setArmed(false);
    setOffset(to);
    setSettling(true);
    clearTimeout(settleTimer.current);
    if (to === 0) {
      settleTimer.current = setTimeout(() => setSettling(false), settleFor);
    }
  }, []);

  // An open row closes when a press lands anywhere outside its actions.
  const open = offset !== 0 && !dragging;
  useEffect(() => {
    if (!open) {
      return;
    }
    const close = (event: Event) => {
      const strip =
        event.target instanceof Element
          ? event.target.closest("[data-swipe-actions]")
          : null;
      if (strip !== null && row.current?.contains(strip) === true) {
        return;
      }
      if (
        event.target instanceof Node &&
        row.current?.contains(event.target) === true
      ) {
        closedBy.current = true;
      }
      rest(0);
    };
    addEventListener("pointerdown", close, true);
    return () => removeEventListener("pointerdown", close, true);
  }, [open, rest]);

  const handlers = {
    onPointerDown: (event: PointerEvent<HTMLLIElement>) => {
      swallow.current = closedBy.current;
      closedBy.current = false;
      if (
        !enabled ||
        event.pointerType !== "touch" ||
        !event.isPrimary ||
        (event.target instanceof Element &&
          event.target.closest("[data-swipe-actions]") !== null)
      ) {
        return;
      }
      if (event.clientX < edge || event.clientX > innerWidth - edge) {
        return;
      }
      const box = event.currentTarget.getBoundingClientRect();
      gesture.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        from: offset,
        width: box.width,
        dir: getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1,
        swiping: false,
      };
    },
    onPointerMove: (event: PointerEvent<HTMLLIElement>) => {
      const now = gesture.current;
      if (now === null || event.pointerId !== now.id) {
        return;
      }
      const dx = event.clientX - now.x;
      const dy = event.clientY - now.y;
      if (!now.swiping) {
        if (Math.abs(dx) < slop && Math.abs(dy) < slop) {
          return;
        }
        if (Math.abs(dy) >= Math.abs(dx)) {
          gesture.current = null;
          return;
        }
        now.swiping = true;
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // A pointer the browser no longer tracks: follow it uncaptured.
        }
        clearTimeout(settleTimer.current);
        setDragging(true);
        setSettling(true);
      }
      let next = now.from + dx * now.dir;
      if (
        (next > 0 && leading.length === 0) ||
        (next < 0 && trailing.length === 0)
      ) {
        next = 0;
      }
      next = Math.max(-now.width, Math.min(now.width, next));
      const side = Math.sign(next);
      const full = side !== 0 && Math.abs(next) >= fullAt(side, now.width);
      if (full && !armed) {
        haptic();
      }
      setArmed(full);
      setOffset(next);
    },
    onPointerUp: (event: PointerEvent<HTMLLIElement>) => {
      const now = gesture.current;
      if (now === null || event.pointerId !== now.id) {
        return;
      }
      gesture.current = null;
      if (!now.swiping) {
        return;
      }
      swallow.current = true;
      const side = Math.sign(offset);
      const primary = (side > 0 ? leading : trailing)[0];
      if (armed && primary) {
        rest(0);
        primary.onAction();
      } else if (side !== 0 && Math.abs(offset) >= opened(side) / 2) {
        rest(side * opened(side));
      } else {
        rest(0);
      }
    },
    onPointerCancel: (event: PointerEvent<HTMLLIElement>) => {
      const now = gesture.current;
      if (now === null || event.pointerId !== now.id) {
        return;
      }
      gesture.current = null;
      if (now.swiping) {
        rest(now.from);
      }
    },
    onClickCapture: (event: MouseEvent<HTMLLIElement>) => {
      if (swallow.current) {
        swallow.current = false;
        event.preventDefault();
        event.stopPropagation();
      }
    },
  };

  const run = (action: ListRowAction) => {
    rest(0);
    action.onAction();
  };

  const ref = (node: HTMLLIElement | null) => assignRef(row, node);
  return {
    enabled,
    ref,
    leading,
    trailing,
    offset,
    dragging,
    armed,
    shifted: offset !== 0 || settling,
    handlers,
    run,
  };
}

/** One of a row's swipe actions, as an item in the row's menu. */
function actionItem(action: ListRowAction) {
  return (
    <MenuItem
      key={action.label}
      icon={action.icon}
      tone={action.tone ?? "default"}
      onClick={action.onAction}
    >
      {action.label}
    </MenuItem>
  );
}

// The actions a swipe uncovers on one side, as wide as the row has moved.
// The primary sits at the outer edge and, past a full swipe, takes the
// whole width. The menu is their accessible path, so these are hidden from
// assistive technology and the tab order.
function SwipeStrip({
  side,
  actions,
  width,
  armed,
  dragging,
  onRun,
}: {
  side: "leading" | "trailing";
  actions: ReadonlyArray<ListRowAction>;
  width: number;
  armed: boolean;
  dragging: boolean;
  onRun: (action: ListRowAction) => void;
}) {
  const ordered = side === "leading" ? actions : [...actions].reverse();
  const primary = actions[0];
  return (
    <div
      aria-hidden="true"
      data-swipe-actions={side}
      {...stylex.props(
        s.strip,
        side === "leading" ? s.stripLeading : s.stripTrailing,
        dragging && s.still,
      )}
      style={{ width }}
    >
      {ordered.map((action) => {
        const tucked = armed && action !== primary;
        return (
          <button
            key={action.label}
            type="button"
            tabIndex={-1}
            onClick={() => onRun(action)}
            {...stylex.props(
              s.swipeAction,
              action.tone === "danger" && s.swipeDanger,
              tucked && s.swipeTucked,
              dragging && s.still,
            )}
          >
            {action.icon != null && renderIcon(action.icon, "md")}
            <span {...stylex.props(s.swipeLabel)}>{action.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * One record in a `List`: an icon or avatar, a title with its badges, a line
 * of detail, quiet meta and the record's actions. With `onPress` the whole
 * row answers a tap, as a phone's settings rows do, while its own buttons
 * keep theirs. Every target is 44px tall on a touch screen.
 */
export function ListRow({
  icon,
  leading,
  title,
  badges,
  description,
  meta,
  visual,
  actions,
  onPress,
  pressLabel,
  current = false,
  swipeActions,
  actionsLabel,
  xstyle,
}: ListRowProps) {
  // The row draws the ring for its button, which is only as big as the
  // title but answers across the row.
  const [ring, setRing] = useState(false);
  const drag = useContext(RowDragContext);
  const swipe = useSwipe(swipeActions);
  const pressable = onPress !== undefined;
  const heading = (
    <span {...stylex.props(s.titleLine)}>
      <span
        {...stylex.props(
          typeof title === "string" || typeof title === "number"
            ? s.title
            : s.titleElement,
        )}
      >
        {title}
      </span>
      {/* Drawn as nothing between the flex items, a space keeps the title's
          last word apart from the first badge's in the button's text, which
          its name is checked against. */}
      {badges != null && " "}
      {badges != null && <span {...stylex.props(s.badges)}>{badges}</span>}
    </span>
  );
  const start = icon ?? leading;
  // The parts a swipe moves; the hairline and the tint stay in place.
  const slide = swipe.enabled && [
    s.slide,
    swipe.dragging && s.still,
    swipe.shifted &&
      s.slideBy(`translateX(calc(${swipe.offset}px * var(--ivy-dir, 1)))`),
  ];
  const menuItems = swipe.enabled ? [...swipe.leading, ...swipe.trailing] : [];
  const calm = menuItems.filter((action) => action.tone !== "danger");
  const danger = menuItems.filter((action) => action.tone === "danger");
  const setRow = (node: HTMLLIElement | null) => {
    swipe.ref(node);
    assignRef(drag?.ref, node);
  };
  return (
    <li
      ref={swipe.enabled ? setRow : drag?.ref}
      {...(swipe.enabled ? swipe.handlers : {})}
      {...stylex.props(
        s.row,
        start == null && s.noLead,
        pressable && s.pressable,
        current && s.current,
        ring && s.ring,
        swipe.enabled && s.swipeable,
        xstyle,
        drag?.xstyle,
      )}
    >
      {swipe.enabled && swipe.leading.length > 0 && (
        <SwipeStrip
          side="leading"
          actions={swipe.leading}
          width={Math.max(0, swipe.offset)}
          armed={swipe.armed}
          dragging={swipe.dragging}
          onRun={swipe.run}
        />
      )}
      {swipe.enabled && swipe.trailing.length > 0 && (
        <SwipeStrip
          side="trailing"
          actions={swipe.trailing}
          width={Math.max(0, -swipe.offset)}
          armed={swipe.armed}
          dragging={swipe.dragging}
          onRun={swipe.run}
        />
      )}
      {start != null && (
        <span {...stylex.props(s.lead, slide)}>
          {icon !== undefined ? <IconTile icon={icon} size="lg" /> : leading}
        </span>
      )}
      <span {...stylex.props(s.main, slide)}>
        {pressable ? (
          <button
            type="button"
            onClick={onPress}
            {...(pressLabel === undefined ? {} : { "aria-label": pressLabel })}
            {...(current ? { "aria-current": "true" as const } : {})}
            onFocus={(event) =>
              setRing(event.currentTarget.matches(":focus-visible"))
            }
            onBlur={() => setRing(false)}
            {...stylex.props(s.button)}
          >
            {heading}
          </button>
        ) : (
          heading
        )}
        {description != null && (
          <span {...stylex.props(s.description)}>{description}</span>
        )}
      </span>
      {meta != null && <span {...stylex.props(s.meta, slide)}>{meta}</span>}
      {(actions != null || visual != null || pressable || swipe.enabled) && (
        <span {...stylex.props(s.end, slide)}>
          {visual != null && (
            <span aria-hidden="true" inert {...stylex.props(s.visual)}>
              {visual}
            </span>
          )}
          {actions != null && (
            <span {...stylex.props(s.actions)}>{actions}</span>
          )}
          {swipe.enabled && (
            <span {...stylex.props(s.actions)}>
              <Menu
                align="end"
                trigger={
                  <IconButton
                    label={
                      actionsLabel ??
                      (typeof title === "string"
                        ? `${title} actions`
                        : "More actions")
                    }
                    icon={iconEllipsis}
                  />
                }
              >
                {calm.map(actionItem)}
                {calm.length > 0 && danger.length > 0 && <MenuSeparator />}
                {danger.map(actionItem)}
              </Menu>
            </span>
          )}
          {pressable && (
            <span {...stylex.props(s.chevron)}>
              <Icon icon={iconChevronRight} />
            </span>
          )}
        </span>
      )}
    </li>
  );
}

const narrow = "@container ivy-list (max-width: 479px)";

const s = stylex.create({
  list: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    containerType: "inline-size",
    containerName: "ivy-list",
  },
  row: {
    position: "relative",
    display: "grid",
    gridTemplateColumns: {
      default: "auto minmax(0, 1fr) auto auto",
      [narrow]: "auto minmax(0, 1fr) auto",
    },
    gridTemplateAreas: {
      default: '"lead main meta end"',
      [narrow]: '"lead main end" "lead meta end"',
    },
    alignItems: "center",
    columnGap: 12,
    rowGap: 4,
    minHeight: 64,
    paddingBlock: 12,
    // Position the divider on the text track, whatever the leading slot holds.
    "::after": {
      content: { default: '""', ":first-child": "none" },
      pointerEvents: "none",
      position: "absolute",
      insetBlockStart: 0,
      insetInline: 0,
      height: 1,
      gridColumn: "main-start / end-end",
      backgroundColor: color.strokeSubtle,
    },
  },
  noLead: {
    gridTemplateColumns: {
      default: "minmax(0, 1fr) auto auto",
      [narrow]: "minmax(0, 1fr) auto",
    },
    gridTemplateAreas: {
      default: '"main meta end"',
      [narrow]: '"main end" "meta end"',
    },
  },
  // A tapped row tints under the finger at once, as a phone's list does; a
  // mouse tints it on hover.
  pressable: {
    cursor: "pointer",
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
    // The tint reaches 8px past the row's text, which stays in line with
    // the rows around it; the hairline keeps to the text's width.
    marginInline: -8,
    paddingInline: 8,
    borderRadius: 8,
  },
  current: {
    backgroundColor: {
      default: color.surfaceSelected,
      ":hover": { default: null, [media.hover]: color.surfaceSelected },
    },
  },
  ring: {
    outlineStyle: "solid",
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: -2,
  },
  lead: { gridArea: "lead", display: "grid", placeItems: "center" },
  main: {
    gridArea: "main",
    display: "flex",
    flexDirection: "column",
    gap: 4,
    minWidth: 0,
  },
  button: {
    appearance: "none",
    display: "block",
    margin: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    color: "inherit",
    fontFamily: "inherit",
    fontSize: "inherit",
    lineHeight: "inherit",
    textAlign: "start",
    outlineStyle: "none",
    minWidth: 0,
    cursor: "pointer",
    WebkitTapHighlightColor: "transparent",
    // The button answers across the whole row; the actions sit above it.
    "::before": { content: '""', position: "absolute", inset: 0 },
  },
  titleLine: {
    display: "flex",
    flexWrap: { default: "nowrap", [narrow]: "wrap" },
    alignItems: "center",
    columnGap: 8,
    rowGap: 4,
    minWidth: 0,
    fontWeight: 500,
    color: color.textPrimary,
  },
  title: {
    minWidth: 0,
    maxWidth: "100%",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  // An element, such as an InlineEdit, keeps its own overflow: clipping
  // here would cut off a field's focus ring.
  titleElement: { flexGrow: 1, minWidth: 0, maxWidth: "100%" },
  badges: {
    display: "inline-flex",
    flexShrink: 0,
    gap: 4,
    whiteSpace: "nowrap",
  },
  description: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
    overflow: { default: "hidden", [narrow]: "visible" },
    textOverflow: { default: "ellipsis", [narrow]: "clip" },
    whiteSpace: { default: "nowrap", [narrow]: "normal" },
  },
  meta: {
    gridArea: "meta",
    justifySelf: { default: "end", [narrow]: "start" },
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },
  visual: { display: "flex", pointerEvents: "none" },
  actions: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    pointerEvents: "auto",
  },
  end: {
    pointerEvents: "none",
    gridArea: "end",
    position: "relative",
    zIndex: 1,
    display: "flex",
    alignItems: "center",
    gap: 4,
  },
  chevron: {
    display: "grid",
    placeItems: "center",
    color: color.textMuted,
    pointerEvents: "none",
  },
  // A row with swipe actions leaves vertical swipes to the page, and clips
  // its parts as they move past its edges.
  swipeable: { touchAction: "pan-y", overflow: "clip" },
  // At rest a part has no transform, so a pressable row's button still
  // answers across the whole row.
  slideBy: (transform: string) => ({ transform }),
  slide: {
    transitionProperty: "transform",
    transitionDuration: motion.panel,
    transitionTimingFunction: motion.ease,
  },
  // Following a finger, nothing lags behind it.
  still: { transitionDuration: "0s" },
  strip: {
    position: "absolute",
    insetBlock: 0,
    display: "flex",
    overflow: "hidden",
    transitionProperty: "width",
    transitionDuration: motion.panel,
    transitionTimingFunction: motion.ease,
  },
  stripLeading: { insetInlineStart: 0 },
  stripTrailing: { insetInlineEnd: 0 },
  swipeAction: {
    appearance: "none",
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    margin: 0,
    paddingInline: 4,
    borderWidth: 0,
    overflow: "hidden",
    backgroundColor: color.surfaceSelected,
    color: color.textPrimary,
    fontFamily: "inherit",
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    cursor: "pointer",
    WebkitTapHighlightColor: "transparent",
    transitionProperty: "flex-grow",
    transitionDuration: motion.fast,
    transitionTimingFunction: motion.ease,
  },
  swipeDanger: {
    backgroundColor: color.dangerSolid,
    color: color.dangerOnSolid,
  },
  // Past a full swipe the primary action takes the whole strip.
  swipeTucked: { flexGrow: 0, paddingInline: 0 },
  swipeLabel: {
    maxWidth: "100%",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
});
