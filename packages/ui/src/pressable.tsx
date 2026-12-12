"use client";

import { Button as BaseButton } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import type { ComponentProps, ReactNode } from "react";

import { media } from "./media.stylex.ts";
import { color, radius } from "./tokens.stylex.ts";

export interface PressableProps extends Omit<
  ComponentProps<typeof BaseButton>,
  "className" | "style" | "render" | "nativeButton" | "focusableWhenDisabled"
> {
  /** Blocks activation and leaves the tab order. */
  disabled?: boolean;
  /** Lays out the content: a column for a tile, a row for a list item. */
  xstyle?: stylex.StyleXStyles;
  children: ReactNode;
}

/**
 * A quiet button for content a Button's one line cannot hold: an icon over
 * its name in a gallery, or a picture beside a title and a line of detail.
 * It tints under the pointer as a ghost Button does and draws the focus ring
 * inside its edge, so tiles packed side by side keep theirs. Lay out what it
 * holds with `xstyle`.
 *
 * For a record in a List, use ListRow's `onPress`; for a card that leads
 * somewhere, CardLink.
 */
export function Pressable({
  disabled = false,
  xstyle,
  children,
  ...props
}: PressableProps) {
  return (
    <BaseButton
      {...props}
      disabled={disabled}
      {...stylex.props(s.base, disabled ? s.disabled : s.interactive, xstyle)}
    >
      {children}
    </BaseButton>
  );
}

const s = stylex.create({
  base: {
    boxSizing: "border-box",
    display: "block",
    minWidth: 0,
    margin: 0,
    padding: 8,
    borderWidth: 0,
    borderRadius: radius.control,
    backgroundColor: "transparent",
    color: color.textPrimary,
    fontFamily: "inherit",
    fontSize: "inherit",
    fontWeight: "inherit",
    lineHeight: "inherit",
    textAlign: "start",
    textDecoration: "none",
    // Answers a tap at once: no wait to see whether it was a double tap.
    touchAction: "manipulation",
    WebkitTapHighlightColor: "transparent",
    // Drawn inside the edge, where a neighbor two pixels away cannot cover it.
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: -2,
    transitionProperty: "background-color",
    transitionDuration: { default: "120ms", [media.reducedMotion]: "0s" },
  },
  // Touch fakes :hover on a tap and leaves it, so hover waits for a pointer
  // that can hover; a press tints at once on any pointer.
  interactive: {
    cursor: "pointer",
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
  },
  disabled: { color: color.textDisabled, cursor: "not-allowed" },
});
