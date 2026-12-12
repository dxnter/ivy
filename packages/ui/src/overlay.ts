import * as stylex from "@stylexjs/stylex";

import { media } from "./media.stylex.ts";
import { motion, color, radius, shadow, text } from "./tokens.stylex.ts";

// What Dialog, AlertDialog and Sheet share: the scrim behind them, the modal
// surface, and the header, body and footer inside it.

const ease = motion.ease;
const duration = {
  default: motion.enter,
  ":focus-visible": "0s",
  ":has(:focus-visible)": "0s",
  ":is([data-instant])": "0s",
  ":is([data-ending-style])": motion.fast,
  [media.reducedMotion]: "0s",
} as const;

export const overlay = stylex.create({
  backdrop: {
    position: "fixed",
    inset: 0,
    zIndex: 50,
    backgroundColor: color.scrim,
    transitionProperty: "opacity",
    transitionDuration: duration,
    transitionTimingFunction: ease,
  },
  backdropHidden: { opacity: 0 },
  // Inside a container rather than over the screen: the scrim and the
  // dialog cover the container's box, which must be positioned.
  contained: { position: "absolute" },
  dialogContained: {
    position: "absolute",
    width: "calc(100% - 32px)",
    maxHeight: "calc(100% - 32px)",
  },
  // Centered. A dialog with another open on top steps back and dims.
  dialog: {
    boxSizing: "border-box",
    position: "fixed",
    top: "50%",
    left: "50%",
    zIndex: 50,
    display: "flex",
    flexDirection: "column",
    // 16px clear of the screen's edges, and of a notch or home indicator on
    // a phone that draws under them.
    width:
      "calc(100vw - 32px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px))",
    maxHeight:
      "calc(100dvh - 32px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))",
    translate: "-50% -50%",
    borderRadius: radius.frame,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceOverlay,
    color: color.textPrimary,
    boxShadow: shadow.modal,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    outline: "none",
    overflow: "hidden",
    transitionProperty: "opacity, scale, translate, filter",
    transitionDuration: duration,
    transitionTimingFunction: ease,
  },
  dialogHidden: { opacity: 0, scale: 0.97 },
  dialogBehind: {
    translate: "-50% calc(-50% - 16px)",
    scale: 0.95,
    filter: "brightness(0.92)",
  },
  header: {
    display: "flex",
    alignItems: "flex-start",
    gap: 12,
    paddingTop: 20,
    flexShrink: 0,
    paddingInline: 20,
    paddingBottom: 4,
  },
  heading: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    flexGrow: 1,
    minWidth: 0,
  },
  title: {
    margin: 0,
    fontSize: text.titleSize,
    lineHeight: text.titleLeading,
    fontWeight: 600,
  },
  description: { margin: 0, color: color.textSecondary },
  // The close button comes last in the tab order, so focus opens on the
  // content, but is drawn in the corner.
  close: { position: "absolute", top: 14, insetInlineEnd: 12 },
  headerWithClose: { paddingInlineEnd: { default: 52, [media.coarse]: 64 } },
  body: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: "auto",
    overscrollBehavior: "contain",
    paddingBlock: 12,
    paddingInline: 20,
  },
  footer: {
    flexShrink: 0,
    display: "flex",
    flexWrap: "wrap-reverse",
    justifyContent: "flex-end",
    gap: 8,
    paddingTop: 12,
    paddingInline: 20,
    paddingBottom: 20,
  },
  // Without a body, the footer sits closer to the description.
  footerAlone: { paddingTop: 20 },
});

export const dialogWidth = stylex.create({
  sm: { maxWidth: 400 },
  md: { maxWidth: 520 },
  lg: { maxWidth: 720 },
});
