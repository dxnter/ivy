import * as stylex from "@stylexjs/stylex";

import { color } from "./tokens.stylex.ts";

// The one focus ring: a 2px outline in the focus color, 2px clear of the
// control, shown only for keyboard focus. An outline survives forced-colors
// mode, where a box-shadow halo disappears. See decision 0009.
export const focus = stylex.create({
  ring: {
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: 2,
  },
});

/**
 * Ivy's focus ring, for an app's own focusable elements: a 2px outline in
 * `color.focus`, 2px clear, for keyboard focus only. Pass it to
 * `stylex.props` after the element's own styles, as
 * `stylex.props(styles.row, focusRing)`.
 */
export const focusRing = focus.ring;
