import * as stylex from "@stylexjs/stylex";
import type { ComponentProps } from "react";

import { color, font, radius, text } from "./tokens.stylex.ts";

export interface KbdProps extends Omit<
  ComponentProps<"kbd">,
  "className" | "style"
> {
  xstyle?: stylex.StyleXStyles;
}

/**
 * A key or key combination, such as ⌘K. Write each key as its own Kbd, or
 * the symbols together in one: "⌘ K" reads as two keys.
 */
export function Kbd({ xstyle, ...props }: KbdProps) {
  return <kbd {...props} {...stylex.props(s.kbd, xstyle)} />;
}

const s = stylex.create({
  kbd: {
    boxSizing: "border-box",
    display: "inline-grid",
    placeItems: "center",
    minWidth: 20,
    height: 20,
    paddingInline: 5,
    borderRadius: `calc(${radius.control} - 2px)`,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    boxShadow: `inset 0 -1px 0 ${color.strokeDefault}`,
    backgroundColor: color.surfaceRaised,
    color: color.textSecondary,
    fontFamily: font.sans,
    fontSize: text.captionSize,
    lineHeight: 1,
    fontWeight: 500,
    whiteSpace: "nowrap",
  },
});
