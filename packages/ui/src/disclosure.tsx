"use client";

import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import type { ReactNode } from "react";

import { focus } from "./focus.ts";
import { iconChevronRight } from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { motion, color, radius, text } from "./tokens.stylex.ts";

export interface DisclosureProps {
  /** The line that opens it, saying what is folded away: "View as table". */
  summary: ReactNode;
  /** What it shows once open. */
  children: ReactNode;
  /**
   * `sm` is a caption-sized line under a chart or a card, `md` a line of
   * small text among other content.
   * @default "md"
   */
  size?: "sm" | "md";
  /**
   * Draws it as a bordered box whose summary is the whole width, for a
   * detail at the end of a sheet or a form, where a finger opens it.
   */
  framed?: boolean;
  /** Open from the start, while uncontrolled. */
  defaultOpen?: boolean;
  /** Whether it is open, controlled with `onOpenChange`. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  xstyle?: stylex.StyleXStyles;
}

/**
 * Something folded away until asked for, such as a chart's table or the
 * readings behind a state: a chevron and a line that opens it in place.
 * It is a native `<details>`, so the browser's find opens it to a match
 * and it works before any script runs. For several rows that each open,
 * use an `Accordion`.
 */
export function Disclosure({
  summary,
  children,
  size = "md",
  framed = false,
  defaultOpen = false,
  open: controlled,
  onOpenChange,
  xstyle,
}: DisclosureProps) {
  const [uncontrolled, setUncontrolled] = useState(defaultOpen);
  const open = controlled ?? uncontrolled;
  return (
    <details
      open={open}
      onToggle={(event) => {
        const next = event.currentTarget.open;
        if (next === open) {
          return;
        }
        if (controlled === undefined) {
          setUncontrolled(next);
        }
        onOpenChange?.(next);
      }}
      {...stylex.props(s.details, framed && s.framed, xstyle)}
    >
      <summary
        {...stylex.props(
          s.summary,
          sizes[size],
          framed && s.framedSummary,
          focus.ring,
        )}
      >
        <Icon
          icon={iconChevronRight}
          size={size === "sm" ? "xs" : "sm"}
          xstyle={[s.chevron, open && s.chevronOpen]}
        />
        {summary}
      </summary>
      <div {...stylex.props(s.content, framed && s.framedContent)}>
        {children}
      </div>
    </details>
  );
}

const s = stylex.create({
  details: { minWidth: 0 },
  framed: {
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
  },
  summary: {
    display: "inline-flex",
    alignItems: "center",
    width: "fit-content",
    listStyle: "none",
    cursor: "pointer",
    borderRadius: radius.control,
    touchAction: "manipulation",
    WebkitTapHighlightColor: "transparent",
    "::-webkit-details-marker": { display: "none" },
  },
  // The whole box's width answers, at a finger's height.
  framedSummary: {
    boxSizing: "border-box",
    display: "flex",
    width: "100%",
    minHeight: { default: 40, [media.coarse]: 44 },
    paddingInline: 12,
  },
  chevron: {
    flexShrink: 0,
    transitionProperty: "rotate",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
  },
  chevronOpen: { rotate: "90deg" },
  content: { minWidth: 0, paddingTop: 8 },
  framedContent: { paddingTop: 0, paddingInline: 12, paddingBottom: 12 },
});

// The summary's words step up a shade on hover with a fine pointer, and the
// same on press, so a tap answers too (decision 0017).
const sizes = stylex.create({
  sm: {
    gap: 4,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: {
      default: color.textMuted,
      ":hover": { default: null, [media.hover]: color.textSecondary },
      ":active": color.textSecondary,
    },
  },
  md: {
    gap: 6,
    minHeight: 32,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    fontWeight: 500,
    color: {
      default: color.textSecondary,
      ":hover": { default: null, [media.hover]: color.textPrimary },
      ":active": color.textPrimary,
    },
  },
});
