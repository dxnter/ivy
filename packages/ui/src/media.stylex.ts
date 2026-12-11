import * as stylex from "@stylexjs/stylex";

// Media conditions for touch and pointers, as StyleX keys. A touch screen
// fakes `:hover` on a tap and leaves it applied until the next tap elsewhere,
// so every hover style sits behind `media.hover`, and the press itself is
// answered by `:active`. See decision 0017.
//
//   backgroundColor: {
//     default: color.surfaceRaised,
//     ":hover": { default: null, [media.hover]: color.surfaceHover },
//     ":active": color.surfaceHover,
//   }

export const media = stylex.defineConsts({
  /** A pointer that really hovers: a mouse or trackpad, never a finger. */
  hover: "@media (hover: hover) and (pointer: fine)",
  /** A finger is the main pointer: larger targets, no hover. */
  coarse: "@media (pointer: coarse)",
  /** The person asked for less motion. */
  reducedMotion: "@media (prefers-reduced-motion: reduce)",
});
