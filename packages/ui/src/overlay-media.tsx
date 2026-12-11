"use client";

import * as stylex from "@stylexjs/stylex";
import { cloneElement, isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";

import { color, radius } from "./tokens.stylex.ts";

// The full-bleed image or video at the top of a dialog or sheet, above its
// title: a backdrop over a record's details, a cover, a clip. It keeps its
// aspect ratio up to 40% of the screen's height, crops to fill, and fades
// into the surface at its foot so the title below reads as part of it.

/**
 * Draws `media` full-bleed. An `<img>` or `<video>` is cropped to fill the
 * area; any other element is drawn as it is and should fill it itself.
 */
export function OverlayMedia({
  media,
  ratio,
  roundTop = false,
}: {
  media: ReactNode;
  ratio: number;
  /** For a bottom sheet, whose top corners the media meets. */
  roundTop?: boolean;
}) {
  return (
    <div {...stylex.props(s.frame, s.ratio(ratio), roundTop && s.roundTop)}>
      {fill(media)}
    </div>
  );
}

function fill(media: ReactNode) {
  if (
    !isValidElement<{ className?: string }>(media) ||
    (media.type !== "img" && media.type !== "video")
  ) {
    return media;
  }
  const own = media.props.className;
  const fills = stylex.props(s.fill).className ?? "";
  return cloneElement(media as ReactElement<{ className?: string }>, {
    className: own ? `${own} ${fills}` : fills,
  });
}

/**
 * Wraps the close button when it sits over media: dark, on a blurred scrim,
 * so it reads over any picture in either theme.
 */
export function CloseOverMedia({
  xstyle,
  children,
}: {
  xstyle?: stylex.StyleXStyles;
  children: ReactNode;
}) {
  return (
    <div data-theme="dark" {...stylex.props(s.close, xstyle)}>
      {children}
    </div>
  );
}

export const mediaClose = stylex.create({
  button: {
    borderRadius: radius.pill,
    backgroundColor: color.scrim,
    color: color.textPrimary,
    backdropFilter: "blur(12px)",
  },
});

const fade = (percent: number) =>
  `color-mix(in oklab, ${color.surfaceOverlay} ${percent}%, transparent)`;

const s = stylex.create({
  frame: {
    position: "relative",
    flexShrink: 0,
    // Clips the sides and top but not the foot, where the fade reaches 1px
    // past the frame: at a fractional height the picture's last row is drawn
    // in part, and a fade clipped at the same edge leaves a line of it.
    clipPath: "inset(0 0 -1px 0)",
    maxHeight: "40dvh",
    // A quiet tile while the picture loads, or when it fails.
    backgroundColor: color.surfaceSunken,
    "::after": {
      content: '""',
      position: "absolute",
      inset: 0,
      bottom: -1,
      pointerEvents: "none",
      // Eased rather than linear: a linear fade stops changing abruptly at
      // its foot, which the eye reads as a line across the picture.
      backgroundImage: `linear-gradient(to bottom, transparent 30%, ${fade(10)} 50%, ${fade(30)} 65%, ${fade(60)} 78%, ${fade(94)} 92%, ${color.surfaceOverlay})`,
    },
  },
  ratio: (ratio: number) => ({ aspectRatio: String(ratio) }),
  roundTop: {
    clipPath: `inset(0 0 -1px 0 round calc(${radius.frame} - 1px) calc(${radius.frame} - 1px) 0 0)`,
  },
  fill: {
    position: "absolute",
    inset: 0,
    display: "block",
    width: "100%",
    height: "100%",
    objectFit: "cover",
  },
  close: {
    position: "absolute",
    top: 12,
    insetInlineEnd: 12,
    zIndex: 1,
  },
});
