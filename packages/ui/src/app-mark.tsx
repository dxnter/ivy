"use client";

import * as stylex from "@stylexjs/stylex";
import { isValidElement, useState } from "react";
import type { ReactElement } from "react";

import { initials } from "./avatar.tsx";
import { Icon, isIconDefinition } from "./icon.tsx";
import type { IconDefinition } from "./icon.tsx";
import { color, font } from "./tokens.stylex.ts";

// An app's mark on a rounded-square tile, as a phone's home screen draws its
// icons. Every size keeps the same proportions, so a tile in a menu row and
// one on a launcher are the same shape: the corner is 22% of the side, as on
// a square Avatar, artwork fills 72% of the tile, an icon half of it, and a
// letter just under half.

export type AppMarkSize = "sm" | "md" | "lg" | "xl" | "2xl";

/**
 * What an app's tile draws: the URL of its artwork, an icon from the set, or
 * its artwork as an element.
 */
export type AppMarkArt = string | IconDefinition | ReactElement;

export interface AppMarkProps {
  /** The app's name: its initials when it has no mark, or the mark fails. */
  name: string;
  /**
   * The app's mark. A string is the URL of its artwork, drawn on a neutral
   * raised tile, and its initials stand in if it does not load. An element,
   * such as an `<svg>`, is artwork too: it sits in a box 72% of the tile's
   * side, so draw it at a width and height of 100%. An icon from the set is
   * drawn on the accent-tinted tile, as the initials are.
   */
  mark?: AppMarkArt | undefined;
  /**
   * sm 24 and md 28 for a menu row, lg 40 for a list, xl 64 for a launcher
   * on a phone, 2xl 80 for one on a wide screen, or any size in pixels.
   * @default "lg"
   */
  size?: AppMarkSize | number;
  /**
   * Names the tile for a reader when nothing beside it does. Without it the
   * tile is decorative, for one beside the app's name.
   */
  label?: string;
  xstyle?: stylex.StyleXStyles;
}

/** The side of each named size, in pixels. */
export const appMarkSizes: Readonly<Record<AppMarkSize, number>> = {
  sm: 24,
  md: 28,
  lg: 40,
  xl: 64,
  "2xl": 80,
};

/**
 * An app's mark on a rounded-square tile: its own artwork on a neutral
 * raised tile, or its initials or an icon on an accent-tinted one. For the
 * rows of an AppSwitcher, the tiles of an AppGrid, and anywhere else an app
 * stands for itself.
 */
export function AppMark({
  name,
  mark,
  size = "lg",
  label,
  xstyle,
}: AppMarkProps) {
  const px = typeof size === "number" ? size : appMarkSizes[size];
  // The URL that failed to load, so a new one is tried again.
  const [failed, setFailed] = useState<string>();
  const image = typeof mark === "string" && mark !== "" && mark !== failed;
  const element = isValidElement(mark);
  const artwork = image || element;
  const named = label?.trim() || undefined;
  const letters = initials(name);
  return (
    <span
      {...(named
        ? { role: "img", "aria-label": named }
        : { "aria-hidden": true })}
      {...stylex.props(
        s.tile,
        s.size(px),
        artwork ? s.raised : s.tinted,
        xstyle,
      )}
    >
      {image ? (
        <img
          src={mark}
          alt=""
          decoding="async"
          draggable={false}
          onError={() => setFailed(mark)}
          {...stylex.props(s.art)}
        />
      ) : element ? (
        <span {...stylex.props(s.art, s.box)}>{mark}</span>
      ) : isIconDefinition(mark) ? (
        <Icon icon={mark} size={Math.round(px / 2)} xstyle={s.icon} />
      ) : (
        <span
          {...stylex.props(
            s.letters,
            Array.from(letters).length > 1 ? s.twoLetters : s.oneLetter,
          )}
        >
          {letters}
        </span>
      )}
    </span>
  );
}

// Everything on the tile is drawn in proportion to its side. The side is
// `size`, unless a container sets `--ivy-app-mark-size` for the tiles in
// it, as AppGrid does to draw larger tiles on a wide screen with CSS alone;
// the corner, the artwork and the letters follow either way.
const side = "var(--ivy-app-mark-size, var(--ivy-app-mark-given))";

const s = stylex.create({
  tile: {
    boxSizing: "border-box",
    display: "inline-grid",
    placeItems: "center",
    flexShrink: 0,
    width: side,
    height: side,
    overflow: "hidden",
    borderWidth: 1,
    borderStyle: "solid",
    borderRadius: `calc(${side} * 0.22)`,
    userSelect: "none",
    verticalAlign: "middle",
  },
  size: (px: number) => ({ "--ivy-app-mark-given": `${px}px` }),
  raised: {
    backgroundColor: color.surfaceRaised,
    borderColor: color.strokeSubtle,
  },
  tinted: {
    backgroundColor: color.accentSubtle,
    borderColor: color.accentStroke,
    color: color.accentText,
  },
  art: { width: "72%", height: "72%", objectFit: "contain" },
  box: { display: "grid", placeItems: "center" },
  icon: { width: `calc(${side} / 2)`, height: `calc(${side} / 2)` },
  letters: {
    lineHeight: 1,
    fontWeight: 600,
    letterSpacing: font.trackingHeading,
  },
  // One letter at 46% of the side, two at 38%, so a pair fits the tile.
  oneLetter: { fontSize: `max(9px, calc(${side} * 0.46))` },
  twoLetters: { fontSize: `max(9px, calc(${side} * 0.38))` },
});
