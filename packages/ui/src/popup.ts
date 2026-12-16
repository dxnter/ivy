import * as stylex from "@stylexjs/stylex";

import { media } from "./media.stylex.ts";
import { motion, color, radius, shadow, size, text } from "./tokens.stylex.ts";

// The list popup that Select, Combobox and Autocomplete share: an overlay
// surface at the overlay elevation, with options, group headings, separators
// and status rows. It fades and scales in from where it opened.

export type Transition = "starting" | "ending" | "idle" | undefined;

/** Whether a popup is entering or leaving, so it should be drawn hidden. */
export const offstage = (status: Transition) =>
  status === "starting" || status === "ending";

export const popup = stylex.create({
  positioner: { zIndex: 50, outline: "none" },
  surface: {
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    minWidth: "var(--anchor-width)",
    maxWidth: "var(--available-width)",
    maxHeight: "min(var(--available-height), 24rem)",
    borderRadius: radius.frame,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceOverlay,
    color: color.textPrimary,
    boxShadow: shadow.overlay,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    outline: "none",
    overflow: "hidden",
    transformOrigin: "var(--transform-origin)",
    transitionProperty: "opacity, transform",
    transitionDuration: {
      default: motion.enter,
      ":focus-visible": "0s",
      ":has(:focus-visible)": "0s",
      ":is([data-instant])": "0s",
      ":is([data-ending-style])": motion.fast,
      [media.reducedMotion]: "0s",
    },
    transitionTimingFunction: motion.ease,
  },
  hidden: { opacity: 0, transform: "scale(0.97)" },
  list: {
    boxSizing: "border-box",
    position: "relative",
    flexGrow: 1,
    minHeight: 0,
    padding: 4,
    overflowY: "auto",
    overscrollBehavior: "contain",
    scrollPaddingBlock: 4,
    outline: "none",
  },
  // An empty list takes no room, so an empty or status message stands alone.
  listEmpty: { padding: 0 },
  item: {
    display: "grid",
    gridTemplateColumns: "16px minmax(0, 1fr)",
    alignItems: "center",
    columnGap: 8,
    minHeight: size.controlMd,
    paddingInline: 8,
    paddingBlock: 4,
    // An item sits 4px inside the frame, so it takes 4px less radius.
    borderRadius: `calc(${radius.frame} - 4px)`,
    cursor: "pointer",
    userSelect: "none",
    outline: "none",
    WebkitTapHighlightColor: "transparent",
  },
  // Suggestions in an autocomplete have no selected state, so no check column.
  itemPlain: { gridTemplateColumns: "minmax(0, 1fr)" },
  highlighted: { backgroundColor: color.surfaceHover },
  disabled: { color: color.textDisabled, cursor: "not-allowed" },
  check: { display: "grid", gridColumn: 1, color: color.textPrimary },
  shortcut: {
    display: { default: "inline-flex", [media.coarse]: "none" },
    marginInlineStart: "auto",
    gap: 4,
    color: color.textMuted,
    flexShrink: 0,
  },
  body: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    gridColumn: "-2",
    minWidth: 0,
  },
  icon: {
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    color: color.textSecondary,
  },
  text: { display: "flex", flexDirection: "column", minWidth: 0 },
  label: {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  description: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
  descriptionDisabled: { color: color.textDisabled },
  match: {
    backgroundColor: "transparent",
    color: "inherit",
    fontWeight: 600,
  },
  group: { display: "flex", flexDirection: "column" },
  groupLabel: {
    paddingInline: 8,
    paddingTop: 8,
    paddingBottom: 4,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
    userSelect: "none",
  },
  separator: {
    height: 1,
    marginBlock: 4,
    marginInline: -4,
    backgroundColor: color.strokeSubtle,
  },
  // Empty and status rows must stay mounted to announce changes, so they
  // collapse while they have nothing to say.
  message: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    paddingBlock: { default: 8, ":empty": 0 },
    paddingInline: { default: 12, ":empty": 0 },
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
  messageBorder: {
    borderBottomWidth: { default: 1, ":empty": 0 },
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
  },
  scrollArrow: {
    position: "absolute",
    insetInline: 0,
    zIndex: 1,
    display: "grid",
    placeItems: "center",
    height: 20,
    backgroundColor: color.surfaceOverlay,
    color: color.textMuted,
    cursor: "default",
  },
  scrollUp: {
    top: 0,
    borderTopLeftRadius: radius.frame,
    borderTopRightRadius: radius.frame,
  },
  scrollDown: {
    bottom: 0,
    borderBottomLeftRadius: radius.frame,
    borderBottomRightRadius: radius.frame,
  },
});

// The small surface of a tooltip, a slider's readout and a button's hold
// hint: a smaller version of a popover's.
export const tip = stylex.create({
  surface: {
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    gap: 8,
    maxWidth: "min(240px, var(--available-width))",
    paddingBlock: 4,
    paddingInline: 8,
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceOverlay,
    color: color.textPrimary,
    boxShadow: shadow.overlay,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    transformOrigin: "var(--transform-origin)",
    transitionProperty: "opacity, transform",
    transitionDuration: {
      default: motion.enter,
      ":focus-visible": "0s",
      ":has(:focus-visible)": "0s",
      ":is([data-instant])": "0s",
      ":is([data-ending-style])": motion.fast,
      [media.reducedMotion]: "0s",
    },
  },
});
