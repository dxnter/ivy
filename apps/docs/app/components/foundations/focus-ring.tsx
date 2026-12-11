import {
  color,
  font,
  radius,
  size,
  space,
  text,
} from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

/**
 * The focus ring drawn at rest, so it can be seen without a keyboard: a 2px
 * outline in the focus color, 2px clear of a control (decision 0009).
 */
export function FocusRing() {
  return (
    <span {...stylex.props(s.control)} aria-hidden>
      Save changes
    </span>
  );
}

const s = stylex.create({
  control: {
    display: "inline-flex",
    alignItems: "center",
    height: size.controlMd,
    paddingInline: space[3],
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceRaised,
    color: color.textPrimary,
    fontFamily: font.sans,
    fontSize: text.bodySize,
    fontWeight: 500,
    outlineStyle: "solid",
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: 2,
  },
});
