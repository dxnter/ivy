"use client";

import * as stylex from "@stylexjs/stylex";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

import { useScopeTheme } from "./theme-scope.tsx";
import { color, text } from "./tokens.stylex.ts";

// A page pushed over the app, as a phone's navigation stack pushes a detail
// page over a list. It covers what is beneath rather than replacing it, and
// becomes the document's own scrolling page. See decision 0017.

/** The layers a shell stacks pages on: the shell itself, then each page. */
export interface LayerStack {
  /**
   * Where pages pushed on the stack render: beside the shell, in its
   * parent, so pinning the shell never takes them with it. Null until the
   * shell's element is attached.
   */
  host: () => HTMLElement | null;
  /**
   * Pushes `element` over the top layer; returns how to take it off. `top`
   * is where the layer beneath was scrolled, when it was read before the
   * push; it defaults to the window's scroll position now.
   */
  push: (element: HTMLElement, top?: number) => () => void;
  /**
   * Pins whatever a layer covers that was not yet in the document when the
   * layer was pushed. The shell calls it after each of its commits, as a
   * page's effects run before the shell's own element is attached.
   */
  settle: () => void;
}

export const LayerStackContext = createContext<LayerStack | null>(null);

type Layer = { element: HTMLElement; top: number; beneath?: HTMLElement };

/**
 * A stack of layers over `base`. Pushing pins the layer beneath where it is
 * scrolled, and the new layer scrolls from its top; taking it off puts the
 * layer beneath back, scrolled where it was, before the next frame.
 */
export function createLayerStack(
  base: () => HTMLElement | null,
  onDepth: (depth: number) => void = () => {},
): LayerStack {
  const layers: Array<Layer> = [];
  const settle = () => {
    layers.forEach((layer, index) => {
      if (layer.beneath) {
        return;
      }
      const beneath = index > 0 ? (layers[index - 1]?.element ?? null) : base();
      if (!beneath) {
        return;
      }
      pin(beneath, layer.top);
      layer.beneath = beneath;
    });
  };
  return {
    settle,
    host: () => base()?.parentElement ?? null,
    push(element, top = window.scrollY) {
      layers.push({ element, top });
      settle();
      window.scrollTo(0, 0);
      onDepth(layers.length);
      return () => {
        const index = layers.findIndex((layer) => layer.element === element);
        if (index === -1) {
          return;
        }
        const [removed] = layers.splice(index, 1);
        if (!removed) {
          return;
        }
        const above = layers[index];
        if (above) {
          // Taken from the middle: the layer that covered it now covers
          // what it covered, and returns to where that was scrolled.
          above.top = removed.top;
          if (removed.beneath) {
            above.beneath = removed.beneath;
          } else {
            delete above.beneath;
          }
        } else {
          if (removed.beneath) {
            unpin(removed.beneath);
          }
          window.scrollTo(0, removed.top);
        }
        onDepth(layers.length);
      };
    },
  };
}

/** A pinned layer's own `aria-hidden`, put back when it is uncovered. */
const ariaHiddenBefore = new WeakMap<HTMLElement, string | null>();

/**
 * Pins a covered layer where it was scrolled, transparent and inert. It
 * stays laid out and painted, so iOS's swipe back shows it at once, as it
 * was, instead of drawing it afresh; transparent, nothing of it shows when
 * the page over it is pulled past its top or beside the status bar. It is
 * also `aria-hidden`, for assistive technology that does not yet treat
 * inert content as gone.
 */
function pin(element: HTMLElement, top: number) {
  Object.assign(element.style, {
    position: "fixed",
    insetInline: "0",
    top: `${-top}px`,
    opacity: "0",
    pointerEvents: "none",
  });
  element.inert = true;
  if (!ariaHiddenBefore.has(element)) {
    ariaHiddenBefore.set(element, element.getAttribute("aria-hidden"));
  }
  element.setAttribute("aria-hidden", "true");
}

function unpin(element: HTMLElement) {
  for (const property of [
    "position",
    "inset-inline",
    "top",
    "opacity",
    "pointer-events",
  ]) {
    element.style.removeProperty(property);
  }
  element.inert = false;
  if (!ariaHiddenBefore.has(element)) {
    return;
  }
  const before = ariaHiddenBefore.get(element);
  ariaHiddenBefore.delete(element);
  if (before == null) {
    element.removeAttribute("aria-hidden");
  } else {
    element.setAttribute("aria-hidden", before);
  }
}

export interface StackPageProps {
  /** Names the page for assistive technology when it has no heading. */
  label?: string;
  xstyle?: stylex.StyleXStyles;
  children: ReactNode;
}

/**
 * A page pushed over the app shell, such as an item opened from a list on a
 * phone. Render it while the page is open, inside a full-height AppShell.
 *
 * - It is the document's own scrolling page, so iOS draws the blur beneath
 *   its status bar, and a pull past the top, from this page rather than
 *   from what lies beneath.
 * - The shell beneath stays laid out and painted, pinned where it was
 *   scrolled and hidden, so a swipe back shows it as it was. Closing the
 *   page returns it scrolled where it was, before the frame that shows it.
 * - It opens at its top, takes focus, and gives focus back on close.
 * - It runs edge to edge, under the status bar: pad its words, not its
 *   artwork. A shade beneath the status bar keeps the clock readable over
 *   artwork, and is nothing in a browser tab.
 * - It renders beside the shell, wherever it sits inside it: in a
 *   ThemeScope, a PortalContainer or a popup, it still covers the shell,
 *   and keeps the theme of the ThemeScope it was opened from.
 *
 * Pair it with `startNavigation("push", …)` and `("pop", …)` to slide it
 * in and out. Pages stack: one pushed over another pins the first.
 *
 * Outside a full-height AppShell there is no shell to cover: it renders
 * where it is, as an ordinary page, and covers nothing. Render it in place
 * of the page it would have covered, as when a link opens it directly.
 */
export function StackPage({ label, xstyle, children }: StackPageProps) {
  const stack = useContext(LayerStackContext);
  const theme = useScopeTheme();
  const page = useRef<HTMLElement>(null);
  // Where the page beneath was scrolled and what had focus, read as this
  // page first renders: its children's layout effects run before its own,
  // and one may scroll the window to its top or focus a field.
  const [beneath] = useState<{ top: number; opener: HTMLElement | null }>(() =>
    typeof document === "undefined"
      ? { top: 0, opener: null }
      : {
          top: window.scrollY,
          opener:
            document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null,
        },
  );
  // Over a shell, the page renders beside the shell's element, which is
  // known once a commit has passed. Until then the page waits rather than
  // render somewhere and move, which would mount it twice; the second render
  // comes before the first paint. A shell whose element is not attached
  // yet, opened with the page in its first commit, puts it in the body.
  const [host, setHost] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- reads where the shell sits after commit, as the comment above says; it renders once more before paint
    setHost(stack === null ? null : (stack.host() ?? document.body));
  }, [stack]);
  useLayoutEffect(() => {
    const element = page.current;
    if (!element) {
      return;
    }
    const { top, opener } = beneath;
    const pop = stack?.push(element, top);
    // Content that took focus as it mounted, such as a field or a player,
    // keeps it; its layout effects run before the page's own.
    if (!element.contains(document.activeElement)) {
      element.focus({ preventScroll: true });
    }
    return () => {
      pop?.();
      if (opener?.isConnected && !opener.closest("[inert]")) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [stack, host, beneath]);
  const content = (
    <main
      ref={page}
      tabIndex={-1}
      {...(label === undefined ? {} : { "aria-label": label })}
      // Rendered beside the shell, outside any scope it was opened from.
      {...(stack !== null && theme !== undefined
        ? { "data-theme": theme }
        : {})}
      {...stylex.props(s.page, xstyle)}
    >
      <div aria-hidden="true" {...stylex.props(s.statusShade)} />
      {children}
    </main>
  );
  if (stack === null) {
    return content;
  }
  return host === null ? null : createPortal(content, host);
}

const s = stylex.create({
  page: {
    position: "relative",
    zIndex: 1,
    display: "block",
    // As tall as the screen at its largest, so a bounce at either end shows
    // the page's own canvas.
    minHeight: "100lvh",
    backgroundColor: color.surfaceCanvas,
    color: color.textPrimary,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    outline: "none",
  },
  // Beneath the status bar the page darkens what lies under the clock,
  // easing off below it: a plain fade, which an iPhone draws over the page
  // itself, where a blur here sampled what lay beneath the page.
  statusShade: {
    position: "fixed",
    top: 0,
    insetInline: 0,
    zIndex: 2,
    height: "calc(1.4 * env(safe-area-inset-top))",
    pointerEvents: "none",
    backgroundImage: `linear-gradient(180deg, color-mix(in oklch, ${color.surfaceCanvas} 70%, transparent), transparent)`,
  },
});
