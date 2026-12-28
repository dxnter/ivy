"use client";

import * as stylex from "@stylexjs/stylex";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { KeyboardEvent, PointerEvent, ReactNode } from "react";

import { Button } from "./button.tsx";
import { iconChevronLeft } from "./icon-set.ts";
import { media } from "./media.stylex.ts";
import { motion, color } from "./tokens.stylex.ts";

// A list beside the detail of what is chosen in it, as a mail app or a file
// browser lays out. Between them is a window splitter after the WAI-ARIA
// pattern: drag it, or focus it and use the arrow keys, Home, End, and
// Enter to fold the list away. In a narrow container the panes stack: the
// list alone, then the detail alone with a way back.

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

export interface SplitViewState {
  /** The container is narrow, so one pane shows at a time. */
  stacked: boolean;
  /** The list is folded away, beside the detail. */
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
  /** The list's width in pixels, side by side. */
  size: number;
  setSize: (size: number) => void;
  /** Whether the detail is the pane showing, when stacked. */
  detailOpen: boolean;
}

const SplitViewContext = createContext<SplitViewState | null>(null);

/**
 * The nearest SplitView's state, for controls inside its panes: a button in
 * the detail's header that brings a folded list back, say.
 */
export function useSplitView(): SplitViewState {
  const context = useContext(SplitViewContext);
  if (!context) {
    throw new Error("useSplitView must be inside a SplitView");
  }
  return context;
}

export interface SplitViewProps {
  /** The list, or whatever chooses what the detail shows. */
  list: ReactNode;
  /** What is chosen, or an empty state when nothing is. */
  detail: ReactNode;
  /**
   * Names the list's region.
   * @default "List"
   */
  listLabel?: string;
  /**
   * Names the detail's region.
   * @default "Details"
   */
  detailLabel?: string;

  /**
   * Whether something is chosen. When stacked, the detail shows while this is
   * true and the list while it is false.
   * @default true
   */
  detailOpen?: boolean;
  /** Give the list the entire width when detailOpen is false, even side by side. */
  hideDetailWhenClosed?: boolean;
  /**
   * Called by the back button, when stacked. Clear the choice here. Pass it
   * with `detailOpen` wherever the view can stack: without it a stacked
   * view shows the detail with no way back to the list.
   */
  onBack?: () => void;
  /**
   * The back button's words.
   * @default "Back"
   */
  backLabel?: string;
  /** Leaves the back button out, to put one in the detail's own header. */
  hideBackButton?: boolean;

  /** The list's width in pixels, to control it. */
  size?: number;
  /**
   * Double-clicking the splitter returns to it.
   * @default 320
   */
  defaultSize?: number;
  /**
   * Called with the list's new width, held between its limits, as the
   * splitter is dragged or keyed and when it is reset.
   */
  onSizeChange?: (size: number) => void;
  /** @default 220 */
  minSize?: number;
  /** @default 560 */
  maxSize?: number;
  /**
   * The narrowest the detail may get.
   * @default 320
   */
  minDetailSize?: number;
  /**
   * Space between the panes, in pixels, while they are side by side: half
   * on each side of the splitter's line, so the panes' content does not
   * run up to it. Leave it at 0 when the panes pad themselves, or when rows
   * should reach the line.
   * @default 0
   */
  gap?: number;
  /**
   * Shows the splitter, to drag and key.
   * @default true
   */
  resizable?: boolean;

  /** Lets Enter, or a drag past the minimum, fold the list away. */
  collapsible?: boolean;
  /** Whether the list is folded away, to control it with `onCollapsedChange`. */
  collapsed?: boolean;
  /** Starts with the list folded away, while uncontrolled. */
  defaultCollapsed?: boolean;
  /**
   * Called when the list folds away or comes back: by the splitter's keys,
   * a drag, or `setCollapsed` from `useSplitView`.
   */
  onCollapsedChange?: (collapsed: boolean) => void;

  /**
   * Stacks the panes in a container narrower than this.
   * @default 640
   */
  stackBelow?: number;
  /**
   * Which side the list is on.
   * @default "start"
   */
  side?: "start" | "end";
  /**
   * Remembers the width and folding in localStorage under this key. A page
   * rendered on a server lays out from the defaults until the browser has
   * read them.
   */
  storageKey?: string;
  /**
   * The splitter's name.
   * @default "Resize list"
   */
  resizeLabel?: string;
  xstyle?: stylex.StyleXStyles;
}

/** The default stackBelow, the width stackedQuery stacks at. */
const cssStackBelow = 640;

const keyStep = 16;
const bigStep = 64;

// The stored layout is read once, after hydration; nothing else changes it.
const noSubscription = () => () => {};

function storedText(key: string | undefined): string | null {
  if (!key) {
    return null;
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function parseStored(raw: string | null) {
  if (!raw) {
    return null;
  }
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) {
      return null;
    }
    return {
      size:
        "size" in value && typeof value.size === "number"
          ? value.size
          : undefined,
      collapsed:
        "collapsed" in value && typeof value.collapsed === "boolean"
          ? value.collapsed
          : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Whether the pane holds more than it shows, and so scrolls on its own. A
 * pane only stops a scroll from carrying on to the page while it does:
 * Chrome stops it at any box with `overscroll-behavior` set, even one with
 * nothing to scroll, so a view as tall as its panes would hold the page
 * still under the pointer.
 */
function useScrollsOwn(ref: { current: HTMLElement | null }) {
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") {
      return;
    }
    const measure = () =>
      setScrolls(element.scrollHeight > element.clientHeight + 1);
    // The pane resizes with the view; what it holds, with its content.
    const resizes = new ResizeObserver(measure);
    const observeAll = () => {
      resizes.disconnect();
      resizes.observe(element);
      for (const child of element.children) {
        resizes.observe(child);
      }
      measure();
    };
    observeAll();
    const swaps = new MutationObserver(observeAll);
    swaps.observe(element, { childList: true });
    return () => {
      resizes.disconnect();
      swaps.disconnect();
    };
  }, [ref]);
  return scrolls;
}

/**
 * A list and the detail of what is chosen in it, side by side with a
 * splitter between them, or stacked one at a time in a narrow container.
 *
 * - The splitter is a focusable separator: arrow keys move it 16px (64px
 *   with Shift), Home and End go to the ends, and Enter folds the list away
 *   and back when `collapsible`. Right to left, the arrows follow the page.
 * - Drag it with a mouse, pen or finger; double-click to reset the width.
 * - Stacked, opening the detail moves focus into it, and Back returns focus
 *   and scroll to where they were in the list.
 */
export function SplitView({
  list,
  detail,
  listLabel = "List",
  detailLabel = "Details",
  detailOpen = true,
  hideDetailWhenClosed = false,
  onBack,
  backLabel = "Back",
  hideBackButton = false,
  size: sizeProp,
  defaultSize = 320,
  onSizeChange,
  minSize = 220,
  maxSize = 560,
  minDetailSize = 320,
  gap = 0,
  resizable = true,
  collapsible = false,
  collapsed: collapsedProp,
  defaultCollapsed = false,
  onCollapsedChange,
  stackBelow = cssStackBelow,
  side = "start",
  storageKey,
  resizeLabel = "Resize list",
  xstyle,
}: SplitViewProps) {
  // A page rendered on a server, and the browser while it hydrates that
  // page, lay out from the defaults; the stored layout follows once the
  // page is hydrated. A view mounted later starts from it.
  const raw = useSyncExternalStore(
    noSubscription,
    () => storedText(storageKey),
    () => null,
  );
  const saved = useMemo(() => parseStored(raw), [raw]);
  const [ownSize, setOwnSize] = useState<number>();
  const size = sizeProp ?? ownSize ?? saved?.size ?? defaultSize;
  const [ownCollapsed, setOwnCollapsed] = useState<boolean>();
  const collapsed =
    collapsedProp ?? ownCollapsed ?? saved?.collapsed ?? defaultCollapsed;
  const root = useRef<HTMLDivElement>(null);
  const listPane = useRef<HTMLElement>(null);
  const detailPane = useRef<HTMLElement>(null);
  const listScrolls = useScrollsOwn(listPane);
  const detailScrolls = useScrollsOwn(detailPane);
  const listId = useId();
  const [width, setWidth] = useState<number | null>(null);
  const [rtl, setRtl] = useState(false);
  const [dragging, setDragging] = useState(false);

  // Measured before paint, so a phone never shows the panes side by side
  // for a frame.
  useIsomorphicLayoutEffect(() => {
    const element = root.current;
    if (!element) {
      return;
    }
    const measure = () => {
      setWidth(element.getBoundingClientRect().width);
      setRtl(getComputedStyle(element).direction === "rtl");
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const stacked = width !== null && width < stackBelow;
  // Until the view is measured, on a server and while hydrating, a container
  // query stacks it at the default width: both layouts' parts are drawn and
  // CSS shows one's. A view stacking below another width lays out side by
  // side until it is measured.
  const unmeasured = width === null && stackBelow === cssStackBelow;
  const listOnly = hideDetailWhenClosed && !detailOpen;
  const upper = Math.max(
    minSize,
    Math.min(
      maxSize,
      (width ?? Number.POSITIVE_INFINITY) - minDetailSize - gap,
    ),
  );
  const clamp = (value: number) =>
    Math.round(Math.min(upper, Math.max(minSize, value)));
  const shown = clamp(size);

  const save = (next: { size?: number; collapsed?: boolean }) => {
    if (!storageKey) {
      return;
    }
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({ size: shown, collapsed, ...next }),
      );
    } catch {
      // Storage may be full or blocked; the layout still holds for now.
    }
  };
  const setSize = (next: number) => {
    const value = clamp(next);
    setOwnSize(value);
    onSizeChange?.(value);
    save({ size: value });
  };
  const setCollapsed = (next: boolean) => {
    if (next === collapsed) {
      return;
    }
    setOwnCollapsed(next);
    onCollapsedChange?.(next);
    save({ collapsed: next });
  };

  // Stacked: keep the list's scroll and the element that opened the detail,
  // to give both back on the way back.
  const listScroll = useRef(0);
  const opener = useRef<HTMLElement | null>(null);
  const position = useRef<{ list: Element; index: number } | null>(null);
  const wasStacked = useRef(stacked);
  const wasOpen = useRef(detailOpen);
  useIsomorphicLayoutEffect(() => {
    const was = wasOpen.current;
    wasOpen.current = detailOpen;
    const narrowed = stacked && !wasStacked.current;
    wasStacked.current = stacked;
    // A closed detail may have held focus even when it opened directly.
    const restoreList = listOnly || opener.current?.isConnected === false;
    if (
      (!stacked && (detailOpen || !restoreList)) ||
      (was === detailOpen && !(narrowed && detailOpen))
    ) {
      return;
    }
    if (detailOpen) {
      detailPane.current?.focus({ preventScroll: true });
    } else {
      const pane = listPane.current;
      if (pane) {
        pane.scrollTop = listScroll.current;
      }
      if (opener.current?.isConnected) {
        opener.current.focus({ preventScroll: true });
      } else {
        // Resolve against the remaining rows. The next row takes the old index.
        const place = position.current;
        const rows = Array.from(place?.list.children ?? []);
        const index = place?.index ?? 0;
        const next = [...rows.slice(index), ...rows.slice(0, index).reverse()]
          .map((node) => {
            const selector = 'button:not([disabled]),a[href],[tabindex="0"]';
            return node instanceof HTMLElement && node.matches(selector)
              ? node
              : node.querySelector<HTMLElement>(selector);
          })
          .find((target) => target?.isConnected);
        const heading = pane?.querySelector<HTMLElement>(
          "h1,h2,h3,h4,h5,h6,[role=heading]",
        );
        if (!next && heading && !heading.hasAttribute("tabindex")) {
          heading.tabIndex = -1;
        }
        (next ?? heading ?? pane)?.focus({ preventScroll: true });
      }
    }
  }, [detailOpen, stacked, listOnly]);
  // The opener is whatever in the list had focus as the detail opened.
  const rememberOpener = () => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && listPane.current?.contains(active)) {
      opener.current = active;
      const row = active.closest("li,tr,[role=row],[role=option]");
      const list = row?.parentElement;
      position.current =
        row && list
          ? { list, index: Array.from(list.children).indexOf(row) }
          : null;
    }
  };

  // Growing the list moves the splitter away from the list's side.
  const grows = (side === "start") !== rtl ? 1 : -1;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? bigStep : keyStep;
    let handled = true;
    switch (event.key) {
      case "ArrowRight":
        if (collapsed) {
          setCollapsed(false);
        } else {
          setSize(shown + step * grows);
        }
        break;
      case "ArrowLeft":
        if (collapsed) {
          setCollapsed(false);
        } else {
          setSize(shown - step * grows);
        }
        break;
      case "Home":
        if (collapsible) {
          setCollapsed(true);
        } else {
          setSize(minSize);
        }
        break;
      case "End":
        setCollapsed(false);
        setSize(upper);
        break;
      case "Enter":
        if (collapsible) {
          setCollapsed(!collapsed);
        } else {
          handled = false;
        }
        break;
      default:
        handled = false;
    }
    if (handled) {
      event.preventDefault();
    }
  };

  const drag = useRef<{ x: number; size: number } | null>(null);
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus({ preventScroll: true });
    drag.current = { x: event.clientX, size: collapsed ? 0 : shown };
    setDragging(true);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start) {
      return;
    }
    const next = start.size + (event.clientX - start.x) * grows;
    if (collapsible && next < minSize / 2) {
      setCollapsed(true);
      return;
    }
    setCollapsed(false);
    setSize(next);
  };
  const endDrag = () => {
    drag.current = null;
    setDragging(false);
  };

  // Each pane is hidden stacked or side by side; unmeasured, the attribute
  // hides it in both and CSS in one.
  const listStackedHidden = detailOpen;
  const listSideHidden = !listOnly && collapsed;
  const detailStackedHidden = listOnly || !detailOpen;
  const detailSideHidden = listOnly;
  const hiddenIn = (stackedHidden: boolean, sideHidden: boolean) => {
    if (unmeasured) {
      return stackedHidden && sideHidden;
    }
    return stacked ? stackedHidden : sideHidden;
  };
  const hiddenBy = (stackedHidden: boolean, sideHidden: boolean) =>
    unmeasured && stackedHidden !== sideHidden
      ? stackedHidden
        ? s.stackedHidden
        : s.sideHidden
      : null;
  const listHidden = hiddenIn(listStackedHidden, listSideHidden);
  const detailHidden = hiddenIn(detailStackedHidden, detailSideHidden);
  const percent = (value: number) =>
    width ? Math.round((value / width) * 100) : 0;
  // The context hands out setters that keep their identity and call the
  // latest render's, so the value changes only when the state it reports
  // does, not on every render of the view.
  const setters = useRef({ setSize, setCollapsed });
  useInsertionEffect(() => {
    setters.current = { setSize, setCollapsed };
  });
  const setContextSize = useCallback(
    (next: number) => setters.current.setSize(next),
    [],
  );
  const setContextCollapsed = useCallback(
    (next: boolean) => setters.current.setCollapsed(next),
    [],
  );
  const contextCollapsed = !listOnly && collapsed;
  const context = useMemo<SplitViewState>(
    () => ({
      stacked,
      collapsed: contextCollapsed,
      setCollapsed: setContextCollapsed,
      size: shown,
      setSize: setContextSize,
      detailOpen,
    }),
    [
      stacked,
      contextCollapsed,
      setContextCollapsed,
      shown,
      setContextSize,
      detailOpen,
    ],
  );

  const listWidth = () => {
    if (stacked || listOnly) {
      return s.fill;
    }
    if (unmeasured) {
      // `shown`, with the view's width as the CSS sees it.
      return s.listWidthUnmeasured(
        `min(max(${minSize}px, min(${maxSize}px, 100% - ${minDetailSize + gap}px)), ${Math.max(minSize, size)}px)`,
      );
    }
    return s.listWidth(shown);
  };

  const listElement = (
    <section
      key="list"
      ref={listPane}
      id={listId}
      aria-label={listLabel}
      tabIndex={-1}
      hidden={listHidden}
      onScroll={(event) => {
        listScroll.current = event.currentTarget.scrollTop;
      }}
      onFocusCapture={() => {
        if (!detailOpen) {
          opener.current = null;
        }
      }}
      onClickCapture={rememberOpener}
      onKeyDownCapture={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          rememberOpener();
        }
      }}
      {...stylex.props(
        s.pane,
        listScrolls && s.contain,
        s.list,
        listWidth(),
        hiddenBy(listStackedHidden, listSideHidden),
      )}
    >
      {list}
    </section>
  );

  const splitter = !stacked && !listOnly && resizable && (
    // A window splitter is a focusable separator, per the ARIA pattern.
    <div
      key="splitter"
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-controls={listId}
      aria-label={resizeLabel}
      aria-valuenow={collapsed ? 0 : percent(shown)}
      aria-valuemin={collapsible ? 0 : percent(minSize)}
      aria-valuemax={percent(upper)}
      data-dragging={dragging ? "" : undefined}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
      onDoubleClick={() => {
        setCollapsed(false);
        setSize(defaultSize);
      }}
      {...stylex.props(
        s.splitter,
        !collapsed && s.spaced,
        unmeasured && s.stackedHidden,
        stylex.defaultMarker(),
      )}
    >
      <span
        aria-hidden="true"
        {...stylex.props(s.line, dragging && s.lineActive)}
      />
    </div>
  );
  // Folded, with no splitter to bring it back, the list still needs an edge.
  const edge = !stacked && !listOnly && !resizable && !collapsed && (
    <span
      key="edge"
      aria-hidden="true"
      {...stylex.props(s.edge, unmeasured && s.stackedHidden)}
    />
  );

  const detailElement = (
    <section
      key="detail"
      ref={detailPane}
      aria-label={detailLabel}
      tabIndex={-1}
      hidden={detailHidden}
      {...stylex.props(
        s.pane,
        detailScrolls && s.contain,
        s.detail,
        hiddenBy(detailStackedHidden, detailSideHidden),
      )}
    >
      {(stacked || unmeasured) && onBack && !hideBackButton && (
        <div {...stylex.props(s.backRow, unmeasured && s.sideHidden)}>
          <Button
            variant="ghost"
            size="sm"
            icon={iconChevronLeft}
            onClick={onBack}
          >
            {backLabel}
          </Button>
        </div>
      )}
      {detail}
    </section>
  );

  const parts =
    side === "start"
      ? [listElement, splitter, edge, detailElement]
      : [detailElement, edge, splitter, listElement];

  return (
    <SplitViewContext.Provider value={context}>
      <div
        ref={root}
        data-stacked={stacked ? "" : undefined}
        {...stylex.props(
          s.root,
          s.gap(`${gap}px`),
          dragging && s.dragging,
          xstyle,
        )}
      >
        {parts}
      </div>
    </SplitViewContext.Provider>
  );
}

// Narrower than cssStackBelow, as `width < stackBelow` decides once measured.
const stackedQuery = "@container ivy-split-view (width < 640px)";

const s = stylex.create({
  root: {
    display: "flex",
    width: "100%",
    height: "100%",
    minWidth: 0,
    minHeight: 0,
    containerType: "inline-size",
    containerName: "ivy-split-view",
  },
  // Until the view is measured: hidden stacked, or hidden side by side.
  stackedHidden: { display: { default: null, [stackedQuery]: "none" } },
  // The panes and the back row are blocks.
  sideHidden: { display: { default: "none", [stackedQuery]: "block" } },
  listWidthUnmeasured: (width: string) => ({
    width: { default: width, [stackedQuery]: "100%" },
    flexGrow: { default: null, [stackedQuery]: 1 },
  }),
  // Set on every view, so a view inside another's pane does not take its gap.
  gap: (gap: string) => ({ "--ivy-split-view-gap": gap }),
  dragging: { cursor: "col-resize", userSelect: "none" },
  pane: {
    boxSizing: "border-box",
    minWidth: 0,
    minHeight: 0,
    overflowY: "auto",
    outlineStyle: "none",
  },
  contain: { overscrollBehavior: "contain" },
  list: { flexShrink: 0 },
  listWidth: (width: number) => ({ width }),
  fill: { flexGrow: 1, width: "100%" },
  detail: { flexGrow: 1, flexBasis: 0 },
  backRow: { paddingTop: 8, paddingInline: 8 },
  // A thin line with a wider target: 9px to point at, 24px to touch.
  splitter: {
    position: "relative",
    flexShrink: 0,
    zIndex: 1,
    width: { default: 9, [media.coarse]: 24 },
    marginInline: { default: -4, [media.coarse]: -11.5 },
    cursor: "col-resize",
    touchAction: "none",
    outlineStyle: "none",
    WebkitTapHighlightColor: "transparent",
  },
  // The gap, split around the line; the target stays centered on it.
  spaced: {
    marginInline: {
      default: "calc(var(--ivy-split-view-gap) / 2 - 4px)",
      [media.coarse]: "calc(var(--ivy-split-view-gap) / 2 - 11.5px)",
    },
  },
  line: {
    position: "absolute",
    insetBlock: 0,
    insetInlineStart: "50%",
    translate: "-50% 0",
    backgroundColor: {
      default: color.strokeSubtle,
      [stylex.when.ancestor(":hover")]: {
        default: null,
        [media.hover]: color.accentSolid,
      },
      [stylex.when.ancestor(":focus-visible")]: color.accentSolid,
    },
    width: {
      default: 1,
      [stylex.when.ancestor(":hover")]: { default: null, [media.hover]: 3 },
      [stylex.when.ancestor(":focus-visible")]: 3,
    },
    transitionProperty: "background-color, width",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
  },
  lineActive: { backgroundColor: color.accentSolid, width: 3 },
  edge: {
    flexShrink: 0,
    width: 1,
    marginInline: "calc(var(--ivy-split-view-gap) / 2)",
    backgroundColor: color.strokeSubtle,
  },
});
