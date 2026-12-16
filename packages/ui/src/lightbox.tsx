"use client";

import { Dialog as BaseDialog } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent, ReactNode, RefObject } from "react";

import { IconButton } from "./button.tsx";
import { focus } from "./focus.ts";
import {
  iconChevronLeft,
  iconChevronRight,
  iconImage,
  iconX,
  iconZoomIn,
  iconZoomOut,
} from "./icon-set.ts";
import { renderIcon } from "./icon.tsx";
import { Image } from "./image.tsx";
import type { ImageStatus } from "./image.tsx";
import { media } from "./media.stylex.ts";
import { mediaClose } from "./overlay-media.tsx";
import { offstage } from "./popup.ts";
import { Spinner } from "./spinner.tsx";
import { usePortalContainer } from "./theme-scope.tsx";
import { color, motion, radius, text } from "./tokens.stylex.ts";
import { OutsideToolbar } from "./toolbar.tsx";
import { useControlled } from "./use-controlled.ts";
import { visuallyHidden } from "./visually-hidden.ts";

// A set of pictures over the whole screen, one at a time. The arrow keys,
// the buttons at its sides, a swipe and the thumbnails along its foot move
// between them. A pinch or a double tap (a double click with a mouse)
// zooms in where it lands, and a drag then pans; zoomed out, a drag swipes.
// It is always dark, as a picture reads best on a dark surround.

/** One picture in a Lightbox. */
export interface LightboxItem {
  /** The picture, at the size it is viewed. */
  src: string;
  /** What the picture shows, read in its place and naming its thumbnail. */
  alt: string;
  /** A line or two under the picture. */
  caption?: ReactNode;
  /** A small version for the thumbnail strip. Defaults to `src`. */
  thumbnail?: string;
}

export interface LightboxProps {
  /** The pictures in order. */
  items: ReadonlyArray<LightboxItem>;
  /** Names the viewer, as "Photos of the studio". Read when it opens. */
  label: string;
  /** Whether it is open, when controlled. */
  open?: boolean;
  /** @default false */
  defaultOpen?: boolean;
  /** Called when it opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** The picture shown, counted from 0, when controlled. */
  index?: number;
  /** @default 0 */
  defaultIndex?: number;
  /** Called when another picture is shown. */
  onIndexChange?: (index: number) => void;
}

/** How far a pinch zooms in, and where a double tap lands. */
const maxScale = 4;
const tapScale = 2.5;

interface Zoom {
  scale: number;
  x: number;
  y: number;
}

const unzoomed: Zoom = { scale: 1, x: 0, y: 0 };

type Gesture =
  | {
      kind: "swipe" | "pan";
      id: number;
      startX: number;
      startY: number;
      origin: Zoom;
      time: number;
      moved: boolean;
    }
  | {
      kind: "pinch";
      distance: number;
      /** The pinch's center at its start, from the stage's center. */
      mid: { x: number; y: number };
      origin: Zoom;
    };

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

/**
 * A viewer for a set of pictures over the page: one picture at a time with
 * its caption, a counter, and a strip of thumbnails. Arrow keys, the
 * buttons at its sides and a swipe move between pictures; a pinch or a
 * double tap zooms, and a drag pans while zoomed. Escape or the close
 * button leaves, and focus returns to what opened it, such as the
 * thumbnail that was pressed.
 */
export function Lightbox({
  items,
  label,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  index: indexProp,
  defaultIndex = 0,
  onIndexChange,
}: LightboxProps) {
  const [open, setOpen] = useControlled(openProp, defaultOpen);
  const [ownIndex, setOwnIndex] = useControlled(indexProp, defaultIndex);
  const container = usePortalContainer();
  // Focus opens on the viewer itself, which answers the arrow keys.
  const viewer = useRef<HTMLDivElement>(null);
  const index = clamp(ownIndex, 0, Math.max(0, items.length - 1));
  return (
    <BaseDialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        onOpenChange?.(next);
      }}
    >
      <OutsideToolbar>
        <BaseDialog.Portal {...(container ? { container } : {})}>
          <BaseDialog.Popup
            data-theme="dark"
            initialFocus={viewer}
            className={(state) => look(state).className}
            style={(state) => look(state).style}
          >
            <BaseDialog.Title {...stylex.props(visuallyHidden.text)}>
              {label}
            </BaseDialog.Title>
            <Viewer
              viewerRef={viewer}
              items={items}
              index={index}
              onIndexChange={(next) => {
                setOwnIndex(next);
                onIndexChange?.(next);
              }}
            />
          </BaseDialog.Popup>
        </BaseDialog.Portal>
      </OutsideToolbar>
    </BaseDialog.Root>
  );
}

const look = (state: BaseDialog.Popup.State) =>
  stylex.props(s.viewer, offstage(state.transitionStatus) && s.viewerHidden);

function Viewer({
  viewerRef,
  items,
  index,
  onIndexChange,
}: {
  viewerRef: RefObject<HTMLDivElement | null>;
  items: ReadonlyArray<LightboxItem>;
  index: number;
  onIndexChange: (index: number) => void;
}) {
  const count = items.length;
  const item = items[index];
  const [zoom, setZoom] = useState<Zoom>(unzoomed);
  const [swipe, setSwipe] = useState(0);
  const [held, setHeld] = useState(false);
  // Which way the last move went, so the next picture enters from that side.
  const [direction, setDirection] = useState<-1 | 0 | 1>(0);
  const [status, setStatus] = useState<ImageStatus>("loading");
  const stage = useRef<HTMLDivElement>(null);
  const previous = useRef<HTMLButtonElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const thumbs = useRef<Array<HTMLButtonElement | null>>([]);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<Gesture | null>(null);
  const lastTap = useRef<{ time: number; x: number; y: number } | null>(null);
  const mouse = useRef(false);
  // Set when the focused side button is about to be disabled at an end.
  const refocus = useRef<HTMLButtonElement | null>(null);

  const go = (to: number) => {
    if (to < 0 || to >= count || to === index) {
      return;
    }
    const active = document.activeElement;
    if (to === 0 && active === previous.current) {
      refocus.current = next.current;
    }
    if (to === count - 1 && active === next.current) {
      refocus.current = previous.current;
    }
    setDirection(to > index ? 1 : -1);
    setZoom(unzoomed);
    setSwipe(0);
    setStatus("loading");
    onIndexChange(to);
  };

  useLayoutEffect(() => {
    if (refocus.current !== null) {
      refocus.current.focus();
      refocus.current = null;
    }
  }, [index]);

  // The current thumbnail stays in view as the pictures move.
  useEffect(() => {
    const thumb = thumbs.current[index];
    const still = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    thumb?.scrollIntoView?.({
      block: "nearest",
      inline: "center",
      behavior: still === false ? "smooth" : "auto",
    });
  }, [index]);

  /** The picture's drawn size in the stage, as `object-fit: contain` sets it. */
  const drawn = () => {
    const box = stage.current?.getBoundingClientRect();
    const width = box?.width ?? 0;
    const height = box?.height ?? 0;
    const img = stage.current?.querySelector("img");
    if (!img || img.naturalWidth === 0 || img.naturalHeight === 0) {
      return { width, height, box: { width, height } };
    }
    const fit = Math.min(width / img.naturalWidth, height / img.naturalHeight);
    return {
      width: img.naturalWidth * fit,
      height: img.naturalHeight * fit,
      box: { width, height },
    };
  };

  /** Keeps a zoomed picture's edges from coming inside the stage's. */
  const bound = (next: Zoom): Zoom => {
    const size = drawn();
    const spareX = Math.max(0, (size.width * next.scale - size.box.width) / 2);
    const spareY = Math.max(
      0,
      (size.height * next.scale - size.box.height) / 2,
    );
    return {
      scale: next.scale,
      x: clamp(next.x, -spareX, spareX),
      y: clamp(next.y, -spareY, spareY),
    };
  };

  /** From the screen to the stage's center. */
  const local = (x: number, y: number) => {
    const box = stage.current?.getBoundingClientRect();
    return {
      x: x - (box?.left ?? 0) - (box?.width ?? 0) / 2,
      y: y - (box?.top ?? 0) - (box?.height ?? 0) / 2,
    };
  };

  /** Zooms in so the point stays under the pointer, or back out. */
  const toggleZoom = (at: { x: number; y: number }) => {
    if (zoom.scale > 1) {
      setZoom(unzoomed);
      return;
    }
    setZoom(
      bound({
        scale: tapScale,
        x: at.x * (1 - tapScale),
        y: at.y * (1 - tapScale),
      }),
    );
  };

  const startPinch = () => {
    const [a, b] = [...pointers.current.values()];
    if (a === undefined || b === undefined) {
      return;
    }
    gesture.current = {
      kind: "pinch",
      distance: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      mid: local((a.x + b.x) / 2, (a.y + b.y) / 2),
      origin: zoom,
    };
    setSwipe(0);
  };

  const startOne = (id: number, x: number, y: number, time: number) => {
    gesture.current = {
      kind: zoom.scale > 1 ? "pan" : "swipe",
      id,
      startX: x,
      startY: y,
      origin: zoom,
      time,
      moved: false,
    };
  };

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }
    mouse.current = event.pointerType === "mouse";
    event.currentTarget.setPointerCapture?.(event.pointerId);
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    setHeld(true);
    if (pointers.current.size === 2) {
      startPinch();
    } else if (pointers.current.size === 1) {
      startOne(event.pointerId, event.clientX, event.clientY, event.timeStamp);
    }
  };

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) {
      return;
    }
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    const now = gesture.current;
    if (now === null) {
      return;
    }
    if (now.kind === "pinch") {
      const [a, b] = [...pointers.current.values()];
      if (a === undefined || b === undefined) {
        return;
      }
      const scale = clamp(
        (now.origin.scale * Math.hypot(a.x - b.x, a.y - b.y)) / now.distance,
        1,
        maxScale,
      );
      const mid = local((a.x + b.x) / 2, (a.y + b.y) / 2);
      // The point that was under the pinch's center stays under it.
      const pointX = (now.mid.x - now.origin.x) / now.origin.scale;
      const pointY = (now.mid.y - now.origin.y) / now.origin.scale;
      setZoom(
        bound({ scale, x: mid.x - pointX * scale, y: mid.y - pointY * scale }),
      );
      return;
    }
    if (event.pointerId !== now.id) {
      return;
    }
    const dx = event.clientX - now.startX;
    const dy = event.clientY - now.startY;
    if (Math.hypot(dx, dy) > 8) {
      now.moved = true;
    }
    if (now.kind === "pan") {
      setZoom(
        bound({
          scale: now.origin.scale,
          x: now.origin.x + dx,
          y: now.origin.y + dy,
        }),
      );
      return;
    }
    // Past either end there is nothing to swipe to, so the picture follows
    // the finger only a third of the way.
    const end = (dx > 0 && index === 0) || (dx < 0 && index === count - 1);
    setSwipe(end ? dx / 3 : dx);
  };

  const up = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(event.pointerId)) {
      return;
    }
    const now = gesture.current;
    if (now?.kind === "pinch") {
      if (zoom.scale < 1.05) {
        setZoom(unzoomed);
      }
      // The finger still down carries on as a pan.
      const [rest] = [...pointers.current.entries()];
      if (rest === undefined) {
        gesture.current = null;
      } else {
        gesture.current = {
          kind: "pan",
          id: rest[0],
          startX: rest[1].x,
          startY: rest[1].y,
          origin: zoom.scale < 1.05 ? unzoomed : zoom,
          time: event.timeStamp,
          moved: true,
        };
      }
    } else if (now !== null && now.id === event.pointerId) {
      gesture.current = null;
      const dx = event.clientX - now.startX;
      if (now.kind === "swipe" && now.moved) {
        const width = stage.current?.getBoundingClientRect().width ?? 0;
        const speed = dx / Math.max(1, event.timeStamp - now.time);
        if ((dx < -width * 0.2 || speed < -0.5) && index < count - 1) {
          go(index + 1);
        } else if ((dx > width * 0.2 || speed > 0.5) && index > 0) {
          go(index - 1);
        }
      }
      if (!now.moved && event.pointerType !== "mouse") {
        const tap = lastTap.current;
        if (
          tap !== null &&
          event.timeStamp - tap.time < 300 &&
          Math.hypot(event.clientX - tap.x, event.clientY - tap.y) < 24
        ) {
          lastTap.current = null;
          toggleZoom(local(event.clientX, event.clientY));
        } else {
          lastTap.current = {
            time: event.timeStamp,
            x: event.clientX,
            y: event.clientY,
          };
        }
      }
    }
    if (pointers.current.size === 0) {
      setSwipe(0);
      setHeld(false);
    }
  };

  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      go(index - 1);
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      go(index + 1);
    }
  };

  if (item === undefined) {
    return null;
  }
  const zoomed = zoom.scale > 1;
  const many = count > 1;
  return (
    // The arrow keys move between pictures wherever focus is inside, and
    // focus opens on this element.
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the viewer's keys, for every control inside it
    <div
      ref={viewerRef}
      tabIndex={-1}
      onKeyDown={keys}
      {...stylex.props(s.layout)}
    >
      <div {...stylex.props(s.bar)}>
        <span aria-hidden="true" {...stylex.props(s.counter)}>
          {index + 1} of {count}
        </span>
        <span
          aria-live="polite"
          aria-atomic="true"
          {...stylex.props(visuallyHidden.text)}
        >
          {`${index + 1} of ${count}: ${item.alt}`}
        </span>
        <span {...stylex.props(s.barActions)}>
          <IconButton
            label={zoomed ? "Zoom out" : "Zoom in"}
            icon={zoomed ? iconZoomOut : iconZoomIn}
            round
            disabled={status !== "loaded"}
            onClick={() => toggleZoom({ x: 0, y: 0 })}
            xstyle={mediaClose.button}
          />
          <BaseDialog.Close
            render={
              <IconButton
                label="Close"
                icon={iconX}
                round
                xstyle={mediaClose.button}
              />
            }
          />
        </span>
      </div>
      <div {...stylex.props(s.middle)}>
        <div
          ref={stage}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onDoubleClick={(event) => {
            if (mouse.current && status === "loaded") {
              toggleZoom(local(event.clientX, event.clientY));
            }
          }}
          {...stylex.props(
            s.stage,
            zoomed ? s.grab : null,
            zoomed && held && s.grabbing,
          )}
        >
          <div
            key={index}
            {...stylex.props(
              s.slide,
              direction === 1 && s.fromNext,
              direction === -1 && s.fromPrevious,
            )}
          >
            <div
              {...stylex.props(
                s.picture,
                s.place(zoom.x + swipe, zoom.y, zoom.scale),
                !held && s.settle,
              )}
            >
              <Image
                src={item.src}
                alt={item.alt}
                fit="contain"
                height="100%"
                placeholder="empty"
                loading="eager"
                draggable={false}
                onStatusChange={setStatus}
                fallback={
                  <span {...stylex.props(s.failed)}>
                    {renderIcon(iconImage, "lg")}
                    Could not load the picture.
                  </span>
                }
                xstyle={s.image}
              />
            </div>
            {status === "loading" && (
              <span {...stylex.props(s.loading)}>
                <Spinner size="lg" label="Loading the picture" />
              </span>
            )}
          </div>
        </div>
        {many && (
          <>
            <IconButton
              ref={previous}
              label="Previous picture"
              icon={iconChevronLeft}
              size="lg"
              round
              disabled={index === 0}
              onClick={() => go(index - 1)}
              xstyle={[mediaClose.button, s.side, s.start]}
            />
            <IconButton
              ref={next}
              label="Next picture"
              icon={iconChevronRight}
              size="lg"
              round
              disabled={index === count - 1}
              onClick={() => go(index + 1)}
              xstyle={[mediaClose.button, s.side, s.end]}
            />
          </>
        )}
      </div>
      <div {...stylex.props(s.foot)}>
        {item.caption != null && (
          <p {...stylex.props(s.caption)}>{item.caption}</p>
        )}
        {many && (
          <ul aria-label="Pictures" {...stylex.props(s.strip)}>
            {items.map((each, at) => (
              // oxlint-disable-next-line react/no-array-index-key -- two items may share a picture, and their order is the set's
              <li key={`${at}-${each.src}`} {...stylex.props(s.stripItem)}>
                <button
                  ref={(node) => {
                    thumbs.current[at] = node;
                  }}
                  type="button"
                  aria-label={each.alt}
                  aria-current={at === index ? "true" : undefined}
                  onClick={() => go(at)}
                  {...stylex.props(
                    s.thumb,
                    at === index && s.thumbCurrent,
                    focus.ring,
                  )}
                >
                  <Image
                    src={each.thumbnail ?? each.src}
                    alt=""
                    width="100%"
                    height="100%"
                    radius="control"
                    draggable={false}
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

const enterFromNext = stylex.keyframes({
  from: { opacity: 0, transform: "translateX(48px)" },
  to: { opacity: 1, transform: "none" },
});

const enterFromPrevious = stylex.keyframes({
  from: { opacity: 0, transform: "translateX(-48px)" },
  to: { opacity: 1, transform: "none" },
});

const s = stylex.create({
  viewer: {
    position: "fixed",
    inset: 0,
    zIndex: 50,
    backgroundColor: color.surfaceSunken,
    color: color.textPrimary,
    outline: "none",
    // Clear of a notch and the home indicator on a phone.
    paddingTop: "env(safe-area-inset-top, 0px)",
    paddingBottom: "env(safe-area-inset-bottom, 0px)",
    paddingInline:
      "env(safe-area-inset-left, 0px) env(safe-area-inset-right, 0px)",
    transitionProperty: "opacity",
    transitionDuration: {
      default: motion.enter,
      ":is([data-ending-style])": motion.fast,
      [media.reducedMotion]: "0s",
    },
    transitionTimingFunction: motion.ease,
  },
  viewerHidden: { opacity: 0 },
  layout: {
    outline: "none",
    display: "grid",
    gridTemplateRows: "auto minmax(0, 1fr) auto",
    height: "100%",
  },
  bar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingBlock: 12,
    paddingInline: 16,
  },
  counter: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
    fontVariantNumeric: "tabular-nums",
  },
  barActions: { display: "flex", gap: 8 },
  middle: { position: "relative", minHeight: 0 },
  stage: {
    position: "absolute",
    inset: 0,
    overflow: "hidden",
    // The stage takes every touch: no page scroll, no browser zoom.
    touchAction: "none",
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTouchCallout: "none",
  },
  grab: { cursor: "grab" },
  grabbing: { cursor: "grabbing" },
  slide: {
    position: "absolute",
    inset: 0,
    animationDuration: motion.panel,
    animationTimingFunction: motion.ease,
  },
  fromNext: {
    animationName: { default: enterFromNext, [media.reducedMotion]: "none" },
  },
  fromPrevious: {
    animationName: {
      default: enterFromPrevious,
      [media.reducedMotion]: "none",
    },
  },
  picture: {
    position: "absolute",
    inset: 0,
    transformOrigin: "center",
    willChange: "transform",
  },
  place: (x: number, y: number, scale: number) => ({
    transform: `translate3d(${x}px, ${y}px, 0) scale(${scale})`,
  }),
  // Eases to where a gesture or a button left it; a held gesture follows
  // the finger with no delay.
  settle: {
    transitionProperty: "transform",
    transitionDuration: { default: motion.panel, [media.reducedMotion]: "0s" },
    transitionTimingFunction: motion.ease,
  },
  image: { backgroundColor: "transparent" },
  loading: {
    position: "absolute",
    inset: 0,
    display: "grid",
    placeItems: "center",
    color: color.textSecondary,
    pointerEvents: "none",
  },
  failed: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 8,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
  },
  side: {
    position: "absolute",
    top: "50%",
    translate: "0 -50%",
  },
  start: { insetInlineStart: { default: 16, "@media (max-width: 639px)": 8 } },
  end: { insetInlineEnd: { default: 16, "@media (max-width: 639px)": 8 } },
  foot: {
    display: "flex",
    flexDirection: "column",
    gap: 12,
    paddingTop: 12,
    paddingBottom: 16,
    minWidth: 0,
  },
  caption: {
    margin: 0,
    paddingInline: 16,
    textAlign: "center",
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
    overflowWrap: "anywhere",
  },
  strip: {
    display: "flex",
    gap: 8,
    margin: 0,
    // Room for the focus ring, which the scroll box would clip.
    padding: 4,
    paddingInline: 16,
    listStyle: "none",
    overflowX: "auto",
    overscrollBehaviorX: "contain",
    scrollbarWidth: "none",
    justifyContent: "safe center",
  },
  stripItem: { display: "flex", flexShrink: 0 },
  thumb: {
    position: "relative",
    boxSizing: "border-box",
    width: { default: 56, "@media (max-width: 639px)": 48 },
    height: { default: 56, "@media (max-width: 639px)": 48 },
    padding: 0,
    borderWidth: 0,
    borderRadius: radius.control,
    backgroundColor: "transparent",
    cursor: "pointer",
    opacity: {
      default: 0.55,
      ":hover": { default: null, [media.hover]: 0.85 },
    },
    transitionProperty: "opacity",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
    WebkitTapHighlightColor: "transparent",
    "::after": {
      content: '""',
      position: "absolute",
      inset: 0,
      borderRadius: "inherit",
      pointerEvents: "none",
    },
  },
  thumbCurrent: {
    opacity: 1,
    "::after": {
      content: '""',
      position: "absolute",
      inset: 0,
      borderRadius: "inherit",
      boxShadow: `inset 0 0 0 2px ${color.textPrimary}`,
      pointerEvents: "none",
    },
  },
});
