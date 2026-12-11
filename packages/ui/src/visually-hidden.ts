import * as stylex from "@stylexjs/stylex";

// Text for assistive technology only: read aloud, never drawn. Used where a
// visible cue (an icon, a color, a dot) needs words for someone who cannot
// see it.
export const visuallyHidden = stylex.create({
  text: {
    position: "absolute",
    width: 1,
    height: 1,
    margin: -1,
    padding: 0,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
    borderWidth: 0,
  },
});
