import * as stylex from "@stylexjs/stylex";
import type { ComponentProps, ReactNode } from "react";

import { renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { radius, text } from "./tokens.stylex.ts";
import { mark, outline, solid, subtle } from "./tone.ts";
import type { Tone } from "./tone.ts";

export interface BadgeProps extends Omit<
  ComponentProps<"span">,
  "className" | "style"
> {
  /**
   * What the badge means. `neutral` means nothing in particular.
   * @default "neutral"
   */
  tone?: Tone;
  /**
   * `subtle` for most badges, `solid` for the one that must stand out (an
   * unread count), `outline` for a quiet label among others.
   * @default "subtle"
   */
  variant?: "subtle" | "solid" | "outline" | "plain";
  /** @default "md" */
  size?: "sm" | "md";
  /** A dot in the tone before the label, for a status read at a glance. */
  dot?: boolean;
  /** A 12px icon before the label: an icon from the set, or an element. */
  icon?: IconSlot | undefined;
  xstyle?: stylex.StyleXStyles;
  children: ReactNode;
}

const fills = { plain: outline, subtle, solid, outline } as const;

/**
 * A short label for a status, a category or a count. It is not interactive:
 * put a button or link around it when it must do something.
 */
export function Badge({
  tone = "neutral",
  variant = "subtle",
  size = "md",
  icon,
  dot = variant === "plain" && icon == null,
  xstyle,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      {...props}
      {...stylex.props(
        s.base,
        sizes[size],
        fills[variant][tone],
        variant === "plain" && s.plain,
        xstyle,
      )}
    >
      {dot && (
        <span
          aria-hidden="true"
          {...stylex.props(
            s.dot,
            variant === "solid" ? s.dotOnSolid : mark[tone],
          )}
        />
      )}
      {icon != null && (
        <span {...stylex.props(s.icon)}>{renderIcon(icon, "xs")}</span>
      )}
      {children}
    </span>
  );
}

const s = stylex.create({
  base: {
    boxSizing: "border-box",
    display: "inline-flex",
    alignItems: "center",
    flexShrink: 0,
    gap: 4,
    maxWidth: "100%",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderStyle: "solid",
    fontWeight: 500,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
    verticalAlign: "middle",
  },
  plain: { borderWidth: 0, paddingInline: 0 },
  dot: { width: 6, height: 6, borderRadius: radius.pill, flexShrink: 0 },
  dotOnSolid: { backgroundColor: "currentColor" },
  icon: {
    display: "grid",
    placeItems: "center",
    width: 12,
    height: 12,
    flexShrink: 0,
  },
});

const sizes = stylex.create({
  sm: {
    height: 18,
    paddingInline: 6,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
  },
  md: {
    height: 22,
    paddingInline: 8,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
  },
});
