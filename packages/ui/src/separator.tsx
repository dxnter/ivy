"use client";

import { Separator as BaseSeparator } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { color, text } from "./tokens.stylex.ts";

// A line between groups of content. Between rows of a list or a table, use
// the row's own border instead: a separator marks a change of group, not
// every step.

export interface SeparatorProps {
  /**
   * A vertical separator fills its row's height.
   * @default "horizontal"
   */
  orientation?: "horizontal" | "vertical";
  /**
   * Draws the line without telling assistive technology about it, for a
   * line that only decorates, such as one beside a heading. Defaults to
   * false: the line is announced as a separator.
   */
  decorative?: boolean;
  /**
   * Room left at the line's ends in pixels: one number for both, or
   * `{ start, end }`, such as a start past a list's icons.
   */
  inset?: number | { start?: number; end?: number };
  /**
   * Room on either side of the line, across it. `md` is 12px.
   * @default "md"
   */
  spacing?: "none" | "sm" | "md" | "lg";
  /**
   * `subtle` is the quietest stroke.
   * @default "subtle"
   */
  strength?: "subtle" | "default" | "strong";
  /**
   * Words in the middle of a horizontal line, such as "or" between two ways
   * in. The words are read as text and the two lines are left unannounced.
   */
  label?: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

export function Separator({
  orientation = "horizontal",
  decorative = false,
  inset,
  spacing = "md",
  strength = "subtle",
  label,
  xstyle,
}: SeparatorProps) {
  const vertical = orientation === "vertical";
  const start = typeof inset === "number" ? inset : (inset?.start ?? 0);
  const end = typeof inset === "number" ? inset : (inset?.end ?? 0);
  const margins = vertical
    ? s.marginsVertical(spacings[spacing], start, end)
    : s.marginsHorizontal(spacings[spacing], start, end);

  if (label != null && !vertical) {
    return (
      <div {...stylex.props(s.labeled, margins, xstyle)}>
        <span
          aria-hidden="true"
          {...stylex.props(s.line, s.labelLine, strengths[strength])}
        />
        <span {...stylex.props(s.label)}>{label}</span>
        <span
          aria-hidden="true"
          {...stylex.props(s.line, s.labelLine, strengths[strength])}
        />
      </div>
    );
  }

  const look = stylex.props(
    s.line,
    vertical ? s.vertical : s.horizontal,
    strengths[strength],
    margins,
    xstyle,
  );
  // A decorative line is hidden outright: `role="none"` would leave Base
  // UI's `aria-orientation` on an element that may not carry it.
  return decorative ? (
    <div aria-hidden="true" {...look} />
  ) : (
    <BaseSeparator orientation={orientation} {...look} />
  );
}

const spacings = { none: 0, sm: 8, md: 12, lg: 24 } as const;

const s = stylex.create({
  line: { flexShrink: 0, borderWidth: 0 },
  horizontal: { height: 1, width: "auto", alignSelf: "stretch" },
  // Stretches to its row in a flex row, where a fixed height would collapse.
  vertical: { width: 1, alignSelf: "stretch", minHeight: "1lh" },
  // Each half of a labeled line, centered on the words.
  labelLine: { height: 1, flexGrow: 1, flexBasis: 0, alignSelf: "center" },
  marginsHorizontal: (across: number, start: number, end: number) => ({
    marginBlock: across,
    marginInlineStart: start,
    marginInlineEnd: end,
  }),
  marginsVertical: (across: number, start: number, end: number) => ({
    marginInline: across,
    marginBlockStart: start,
    marginBlockEnd: end,
  }),
  labeled: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    minWidth: 0,
  },
  label: {
    flexShrink: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
});

const strengths = stylex.create({
  subtle: { backgroundColor: color.strokeSubtle },
  default: { backgroundColor: color.strokeDefault },
  strong: { backgroundColor: color.strokeStrong },
});
