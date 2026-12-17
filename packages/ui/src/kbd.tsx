import * as stylex from "@stylexjs/stylex";
import type { ComponentProps } from "react";

import { formatShortcut } from "./shortcut.ts";
import { color, font, radius, space, text } from "./tokens.stylex.ts";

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

export interface ShortcutKeysProps extends Omit<
  ComponentProps<"span">,
  "className" | "style" | "children"
> {
  /** The shortcut as useShortcut takes it, such as `"$mod+K"`. */
  shortcut: string;
  /** Set `gap` to change the space between keys. */
  xstyle?: stylex.StyleXStyles;
}

/**
 * A shortcut's keys as the reader's platform writes them, each in a Kbd: ⌘ K
 * on Apple devices, Ctrl K elsewhere. Both spellings are drawn in the same
 * place and CSS shows one, from the mark platformScript sets before the page
 * paints, so a page rendered on a server shows the right keys from its first
 * frame and never swaps them. It takes the room of the wider spelling, with
 * the keys at its end. Without platformScript, it shows Ctrl.
 */
export function ShortcutKeys({
  shortcut,
  xstyle,
  ...props
}: ShortcutKeysProps) {
  const spell = (apple: boolean) =>
    formatShortcut(shortcut, apple).map((key, index) => (
      // oxlint-disable-next-line react/no-array-index-key -- a shortcut's keys are in order, and one key can repeat.
      <Kbd key={index}>{key}</Kbd>
    ));
  return (
    <span {...props} {...stylex.props(s.shortcut, xstyle)}>
      <span {...stylex.props(s.spelling, s.apple)}>{spell(true)}</span>
      <span {...stylex.props(s.spelling, s.other)}>{spell(false)}</span>
    </span>
  );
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
  // One grid cell holds both spellings, so the box is the same whichever
  // shows.
  shortcut: {
    display: "inline-grid",
    justifyItems: "end",
    alignItems: "center",
    gap: space[1],
  },
  spelling: {
    gridArea: "1 / 1",
    display: "inline-flex",
    alignItems: "center",
    gap: "inherit",
  },
  // tokens.css sets these from data-ivy-platform.
  apple: { visibility: "var(--ivy-keys-apple, hidden)" },
  other: { visibility: "var(--ivy-keys-other, visible)" },
});
