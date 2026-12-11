import { useCallback, useRef, useState } from "react";
import type { RefCallback } from "react";

/**
 * An element's content width in whole pixels, kept current by a
 * ResizeObserver: charts draw to the width they are given rather than
 * scaling a fixed drawing, so text and strokes keep their size at every
 * width. Zero until the element is measured.
 */
export function useWidth<T extends Element>(): [RefCallback<T>, number] {
  const [width, setWidth] = useState(0);
  const observer = useRef<ResizeObserver | null>(null);
  const ref = useCallback<RefCallback<T>>((node) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!node) {
      return;
    }
    // Measured once now, during the commit, so the first paint already has
    // the width; the observer keeps it current after that.
    setWidth(Math.floor(node.getBoundingClientRect().width));
    const seen = new ResizeObserver(([entry]) => {
      if (entry) {
        setWidth(Math.floor(entry.contentRect.width));
      }
    });
    seen.observe(node);
    observer.current = seen;
  }, []);
  return [ref, width];
}
