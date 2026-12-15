import * as stylex from "@stylexjs/stylex";

import { media } from "./media.stylex.ts";
import { color, radius, size, text } from "./tokens.stylex.ts";

// The box every text-like control shares: Input, Select's trigger, and the
// input group of Combobox and Autocomplete. Sizes match Button's, so a row of
// controls lines up. On touch screens every size reaches 44px, and text is
// 16px so iOS does not zoom into the field on focus.

export type ControlSize = "sm" | "md" | "lg";

export const control = stylex.create({
  box: {
    boxSizing: "border-box",
    width: "100%",
    minWidth: 0,
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeStrong,
    backgroundColor: color.surfaceCanvas,
    color: color.textPrimary,
    fontFamily: "inherit",
  },
  invalid: { borderColor: color.dangerSolid },
  readOnly: {
    backgroundColor: color.surfaceSunken,
    borderColor: color.strokeDefault,
  },
  disabled: {
    backgroundColor: color.surfaceSunken,
    borderColor: color.strokeSubtle,
    color: color.textDisabled,
    cursor: "not-allowed",
  },
  // A group holding a text input and buttons shows the ring of decision 0009
  // while anything inside it has focus, and the input inside shows none.
  ringWithin: {
    outlineStyle: { default: "none", ":focus-within": "solid" },
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: 2,
  },
  // A bare text input inside a group: the group draws the box.
  bareInput: {
    flexGrow: 1,
    minWidth: 0,
    height: "100%",
    padding: 0,
    borderWidth: 0,
    outlineStyle: "none",
    backgroundColor: "transparent",
    color: "inherit",
    fontFamily: "inherit",
    fontSize: "inherit",
    lineHeight: "inherit",
    "::placeholder": { color: color.textMuted },
  },
  placeholder: { color: color.textMuted },
});

export const controlSize = stylex.create({
  sm: {
    minHeight: size.controlSm,
    paddingInline: 8,
    fontSize: { default: text.smallSize, [media.coarse]: 16 },
    lineHeight: text.smallLeading,
  },
  md: {
    minHeight: size.controlMd,
    paddingInline: 10,
    fontSize: { default: text.bodySize, [media.coarse]: 16 },
    lineHeight: text.bodyLeading,
  },
  lg: {
    minHeight: size.controlLg,
    paddingInline: 12,
    fontSize: { default: text.bodySize, [media.coarse]: 16 },
    lineHeight: text.bodyLeading,
  },
});

// A small icon button inside a control, such as clear or open: square, the
// height of the control's text line plus a little, and quiet until hovered
// or pressed. On a touch screen its target reaches 44px around it.
export const controlButton = stylex.create({
  base: {
    position: "relative",
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    width: { default: 24, [media.coarse]: 44 },
    marginBlock: { default: 0, [media.coarse]: -1 },
    height: { default: 24, [media.coarse]: 44 },
    padding: 0,
    borderWidth: 0,
    borderRadius: `calc(${radius.control} - 2px)`,
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
    color: {
      default: color.textMuted,
      ":hover": { default: null, [media.hover]: color.textPrimary },
      ":active": color.textPrimary,
    },
    cursor: "pointer",
    userSelect: "none",
    touchAction: "manipulation",
    WebkitTapHighlightColor: "transparent",
  },
  sm: {
    width: { default: 20, [media.coarse]: 44 },
    height: { default: 20, [media.coarse]: 44 },
  },
});

// Pulls an end slot holding a controlButton into the box's padding, so the
// button sits 4px from the box's end at every size, as in Combobox.
export const controlButtonInset = stylex.create({
  sm: { marginInlineEnd: -4 },
  md: { marginInlineEnd: -6 },
  lg: { marginInlineEnd: -8 },
});

// Chips inside a control's box: the values of a multiple Combobox, the
// entries of a TagInput. 24px tall and filled rather than outlined, so they
// sit in the box's padding without a border inside its border; 44px tall to
// a touch. The text input follows the last chip on its line.
export const controlChip = stylex.create({
  box: { paddingBlock: 3, paddingInlineStart: 4 },
  list: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 4,
    flexGrow: 1,
    minWidth: 0,
  },
  input: {
    minWidth: 64,
    height: { default: 24, [media.coarse]: 44 },
    paddingInlineStart: 4,
  },
  chip: {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    maxWidth: "100%",
    height: { default: 24, [media.coarse]: 44 },
    paddingInlineStart: 8,
    paddingInlineEnd: 2,
    borderRadius: `calc(${radius.control} - 2px)`,
    backgroundColor: {
      default: color.surfaceSelected,
      ":focus-within": color.accentSubtle,
    },
    color: color.textPrimary,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    outline: "none",
    cursor: "default",
  },
  icon: { display: "grid", flexShrink: 0 },
  label: {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  remove: {
    flexShrink: 0,
    display: "grid",
    placeItems: "center",
    width: { default: 20, [media.coarse]: 44 },
    height: { default: 20, [media.coarse]: 44 },
    padding: 0,
    borderWidth: 0,
    borderRadius: `calc(${radius.control} - 4px)`,
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
    color: {
      default: color.textMuted,
      ":hover": { default: null, [media.hover]: color.textPrimary },
      ":active": color.textPrimary,
    },
    cursor: "pointer",
  },
});
