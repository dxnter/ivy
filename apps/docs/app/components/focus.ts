import { color } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

// Ivy's focus ring for the site's own links: a 2px outline in the focus
// color, 2px clear, for keyboard focus only (decision 0009).
export const focus = stylex.create({
  ring: {
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: 2,
  },
});
