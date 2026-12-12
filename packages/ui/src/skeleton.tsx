import * as stylex from "@stylexjs/stylex";

import { media } from "./media.stylex.ts";
import { motion, color, radius } from "./tokens.stylex.ts";

export interface SkeletonProps {
  /**
   * A length, such as `"60%"` or `120`.
   * @default "100%"
   */
  width?: number | string;
  /**
   * A length. Defaults to 12px, a line of small text without its leading,
   * or to the width and `aspectRatio` when that is set.
   */
  height?: number | string;
  /**
   * Width over height, such as `2 / 3` for a poster or a portrait and
   * `16 / 9` for a still. The height then follows the width, so a grid of
   * placeholders matches the artwork that replaces it.
   */
  aspectRatio?: number | `${number} / ${number}`;
  /**
   * `text` for a line, `pill` for a badge or a chip, `circle` for an avatar,
   * `block` for a control, `card` for artwork with a card's corners.
   * @default "text"
   */
  shape?: "text" | "pill" | "circle" | "block" | "card";
  xstyle?: stylex.StyleXStyles;
}

/**
 * A placeholder drawn where content will arrive, sized like that content so
 * nothing moves when it does. Hidden from assistive tech: mark the region
 * that is loading with `aria-busy` instead.
 */
export function Skeleton({
  width = "100%",
  height,
  aspectRatio,
  shape = "text",
  xstyle,
}: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      {...stylex.props(
        s.base,
        shapes[shape],
        s.size(width, height ?? (aspectRatio === undefined ? 12 : "auto")),
        aspectRatio !== undefined && s.ratio(String(aspectRatio)),
        xstyle,
      )}
    />
  );
}

const pulse = stylex.keyframes({
  "0%": { opacity: 1 },
  "50%": { opacity: 0.45 },
  "100%": { opacity: 1 },
});

const s = stylex.create({
  base: {
    display: "block",
    flexShrink: 0,
    maxWidth: "100%",
    backgroundColor: color.surfaceSelected,
    animationName: {
      default: pulse,
      [media.reducedMotion]: "none",
    },
    animationDelay: motion.enter,
    animationDuration: "1.6s",
    animationTimingFunction: "ease-in-out",
    animationIterationCount: "infinite",
  },
  size: (width: number | string, height: number | string) => ({
    width,
    height,
  }),
  ratio: (aspectRatio: string) => ({ aspectRatio }),
});

const shapes = stylex.create({
  text: { borderRadius: 4 },
  pill: { borderRadius: radius.pill },
  circle: { borderRadius: "50%" },
  block: { borderRadius: radius.control },
  card: { borderRadius: radius.card },
});
