import * as stylex from "@stylexjs/stylex";

import { media } from "./media.stylex.ts";
import { color, text } from "./tokens.stylex.ts";

// The row a checkbox, radio or switch sits in: the control, then its label,
// with any description aligned under the label. On touch screens the row is
// 44px tall so the whole label is an easy target.
export const choice = stylex.create({
  root: { display: "flex", flexDirection: "column", gap: 2, minWidth: 0 },
  label: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    minHeight: { default: 20, [media.coarse]: 44 },
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    color: color.textPrimary,
    cursor: "pointer",
    WebkitTapHighlightColor: "transparent",
  },
  labelDisabled: { color: color.textDisabled, cursor: "not-allowed" },
  // A read-only control keeps its label's color: only the pointer stops
  // offering a press, as on a read-only Select.
  labelReadOnly: { cursor: "default" },
  description: {
    margin: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
  // Under a 16px box or radio, past the 8px gap.
  indentBox: { paddingInlineStart: 24 },
  // Under a 32px switch, past the 8px gap.
  indentSwitch: { paddingInlineStart: 40 },
  error: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.dangerText,
  },
});
