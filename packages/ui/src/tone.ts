import * as stylex from "@stylexjs/stylex";

import { color } from "./tokens.stylex.ts";

// The colors that Badge and Callout draw a tone with. `neutral` carries no
// meaning, `accent` is the brand orange for emphasis, and the four statuses
// mean what they say. Text on a subtle fill and on the canvas is held to 4.5:1
// by the contrast tests in @dxnter/foundations.

export type Tone =
  | "neutral"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "info";

/** A tinted fill with text in the tone. */
export const subtle = stylex.create({
  neutral: {
    backgroundColor: color.surfaceSelected,
    borderColor: color.strokeDefault,
    color: color.textSecondary,
  },
  accent: {
    backgroundColor: color.accentSubtle,
    borderColor: color.accentStroke,
    color: color.accentText,
  },
  success: {
    backgroundColor: color.successSubtle,
    borderColor: color.successStroke,
    color: color.successText,
  },
  warning: {
    backgroundColor: color.warningSubtle,
    borderColor: color.warningStroke,
    color: color.warningText,
  },
  danger: {
    backgroundColor: color.dangerSubtle,
    borderColor: color.dangerStroke,
    color: color.dangerText,
  },
  info: {
    backgroundColor: color.infoSubtle,
    borderColor: color.infoStroke,
    color: color.infoText,
  },
});

/** The tone's solid fill, for a count or label that must stand out. */
export const solid = stylex.create({
  neutral: {
    backgroundColor: color.textSecondary,
    borderColor: "transparent",
    color: color.surfaceCanvas,
  },
  accent: {
    backgroundColor: color.accentSolid,
    borderColor: "transparent",
    color: color.accentOnSolid,
  },
  success: {
    backgroundColor: color.successSolid,
    borderColor: "transparent",
    color: color.successOnSolid,
  },
  warning: {
    backgroundColor: color.warningSolid,
    borderColor: "transparent",
    color: color.warningOnSolid,
  },
  danger: {
    backgroundColor: color.dangerSolid,
    borderColor: "transparent",
    color: color.dangerOnSolid,
  },
  info: {
    backgroundColor: color.infoSolid,
    borderColor: "transparent",
    color: color.infoOnSolid,
  },
});

/** A stroke in the tone around the canvas, with text in the tone. */
export const outline = stylex.create({
  neutral: {
    backgroundColor: "transparent",
    borderColor: color.strokeDefault,
    color: color.textSecondary,
  },
  accent: {
    backgroundColor: "transparent",
    borderColor: color.accentStroke,
    color: color.accentText,
  },
  success: {
    backgroundColor: "transparent",
    borderColor: color.successStroke,
    color: color.successText,
  },
  warning: {
    backgroundColor: "transparent",
    borderColor: color.warningStroke,
    color: color.warningText,
  },
  danger: {
    backgroundColor: "transparent",
    borderColor: color.dangerStroke,
    color: color.dangerText,
  },
  info: {
    backgroundColor: "transparent",
    borderColor: color.infoStroke,
    color: color.infoText,
  },
});

/** The tone's solid color as a mark: a status dot. */
export const mark = stylex.create({
  neutral: { backgroundColor: color.textMuted },
  accent: { backgroundColor: color.accentSolid },
  success: { backgroundColor: color.successSolid },
  warning: { backgroundColor: color.warningSolid },
  danger: { backgroundColor: color.dangerSolid },
  info: { backgroundColor: color.infoSolid },
});
