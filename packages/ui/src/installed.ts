"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { RefObject } from "react";

// What an app installed to a phone's home screen needs from the page: to
// know it is installed, to hold still while it is, and to tint the system's
// bars with its own canvas. See decision 0017.

const standalone = "(display-mode: standalone)";

/** iOS's own flag for a page opened from the home screen. */
function homeScreenOnIos(): boolean {
  return "standalone" in navigator && navigator.standalone === true;
}

/**
 * Whether the page runs as an installed app, opened from the home screen
 * rather than in a browser tab.
 */
export function isInstalledApp(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return matchMedia(standalone).matches || homeScreenOnIos();
}

const subscribeInstalled = (notify: () => void) => {
  const query = matchMedia(standalone);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

/** `isInstalledApp`, as a hook that follows a change of display mode. */
export function useInstalledApp(): boolean {
  return useSyncExternalStore(subscribeInstalled, isInstalledApp, () => false);
}

/**
 * Resolves once an installed app on an iPhone knows its screen. iOS lays out
 * an installed app's first frames without the safe-area insets and with a
 * shorter viewport, then gives both, which moves the whole page down by the
 * status bar's height. Call it before the first render; it resolves at once
 * in a browser tab and on any other device, and after `timeout` at most.
 */
export function whenScreenReady(timeout = 500): Promise<void> {
  if (typeof document === "undefined" || !homeScreenOnIos()) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const probe = document.createElement("div");
    probe.style.cssText =
      "position:fixed;top:0;height:env(safe-area-inset-top);visibility:hidden;pointer-events:none";
    document.body.append(probe);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const done = () => {
      clearTimeout(timer);
      removeEventListener("resize", done);
      probe.remove();
      resolve();
    };
    // Upright, the inset is the status bar's; on its side the top has none,
    // and the viewport's resize says the screen arrived.
    if (probe.offsetHeight > 0) {
      done();
    } else {
      addEventListener("resize", done, { once: true });
      timer = setTimeout(done, timeout);
    }
  });
}

/**
 * Holds an installed app still under two fingers. `base.css` turns off pinch
 * and double-tap zoom there with `touch-action`, which Safari does not
 * always honor on the root; its own gesture events are canceled too. A
 * browser tab keeps zoom, which people who need it rely on.
 */
export function useInstalledZoomLock(enabled = true): void {
  useEffect(() => {
    if (!enabled || !isInstalledApp()) {
      return;
    }
    const cancel = (event: Event) => event.preventDefault();
    const names = ["gesturestart", "gesturechange"];
    for (const name of names) {
      document.addEventListener(name, cancel, { passive: false });
    }
    return () => {
      for (const name of names) {
        document.removeEventListener(name, cancel);
      }
    };
  }, [enabled]);
}

/**
 * Keeps the document's `theme-color` the color `element` is painted, so the
 * browser's bars and an installed app's status bar match the canvas in the
 * light and dark themes alike. It follows the system's scheme and a theme
 * set on the root (`data-theme`, a class or a style). It writes the first
 * `<meta name="theme-color">` without a `media` attribute, adding one if
 * there is none; drop any static ones from the page.
 */
export function useThemeColor(
  element: RefObject<HTMLElement | null>,
  enabled = true,
): void {
  useEffect(() => {
    if (!enabled) {
      return;
    }
    let frame = 0;
    const meta = () => {
      let tag = document.head.querySelector<HTMLMetaElement>(
        'meta[name="theme-color"]:not([media])',
      );
      if (!tag) {
        tag = document.createElement("meta");
        tag.name = "theme-color";
        document.head.append(tag);
      }
      return tag;
    };
    const paint = () => {
      cancelAnimationFrame(frame);
      // A frame later, once the theme's styles apply.
      frame = requestAnimationFrame(() => {
        const node = element.current;
        if (!node) {
          return;
        }
        const color = getComputedStyle(node).backgroundColor;
        // oxlint-disable-next-line ivy/color-literal -- compares the computed color the browser reports
        if (!color || color === "rgba(0, 0, 0, 0)" || color === "transparent") {
          return;
        }
        const tag = meta();
        if (tag.content !== color) {
          tag.content = color;
        }
      });
    };
    paint();
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", paint);
    const observer = new MutationObserver(paint);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class", "style"],
    });
    return () => {
      cancelAnimationFrame(frame);
      scheme.removeEventListener("change", paint);
      observer.disconnect();
    };
  }, [element, enabled]);
}
