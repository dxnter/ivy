"use client";

import * as stylex from "@stylexjs/stylex";
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

// A page's header artwork that grows into the space a pull past the page's
// top opens, as the headers of Apple's own apps do, rather than showing a
// band of blank canvas above it. See decision 0017.

export interface PullStretchProps {
  /** The artwork: an image or a picture that fills the box. */
  children: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

/**
 * Fills its positioned parent with `children`, usually a header's backdrop
 * image (`object-fit: cover`), and grows it upward from its bottom edge by
 * however far the document is pulled past its top. iOS reports that pull as
 * a negative scroll position; where a browser has no such bounce it stays
 * as it is. The stretch is a transform, drawn by the compositor, and reads
 * the document's scroll, so use it on a page that is the document's own
 * scrolling page, such as a StackPage. Nothing above it may clip it.
 */
export function PullStretch({ children, xstyle }: PullStretchProps) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = box.current;
    if (!element) {
      return;
    }
    let stretched = false;
    const follow = () => {
      const pull = Math.max(0, -window.scrollY);
      const height = element.offsetHeight;
      if (pull === 0 || height === 0) {
        if (stretched) {
          element.style.transform = "";
        }
        stretched = false;
        return;
      }
      stretched = true;
      element.style.transform = `scale(${1 + pull / height})`;
    };
    follow();
    addEventListener("scroll", follow, { passive: true });
    return () => removeEventListener("scroll", follow);
  }, []);
  return (
    <div ref={box} {...stylex.props(s.box, xstyle)}>
      {children}
    </div>
  );
}

const s = stylex.create({
  box: {
    position: "absolute",
    inset: 0,
    overflow: "hidden",
    // Grows upward and outward from the middle of its bottom edge, so its
    // top meets the top of the screen however far it is pulled.
    transformOrigin: "50% 100%",
    willChange: "transform",
  },
});
