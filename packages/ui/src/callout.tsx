import * as stylex from "@stylexjs/stylex";
import type { ComponentProps, ReactNode } from "react";

import { controlButton } from "./control.ts";
import { focus } from "./focus.ts";
import {
  iconCircleAlert,
  iconCircleCheck,
  iconInfo,
  iconTriangleAlert,
  iconX,
} from "./icon-set.ts";
import { Icon, renderIcon } from "./icon.tsx";
import type { IconDefinition, IconSlot } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { radius, text } from "./tokens.stylex.ts";
import { outline, subtle } from "./tone.ts";
import type { Tone } from "./tone.ts";

export interface CalloutProps extends Omit<
  ComponentProps<"div">,
  "className" | "style" | "title"
> {
  /**
   * What the message means. Statuses are also announced by name.
   * @default "info"
   */
  tone?: Tone;
  /**
   * `subtle` fills the box with the tone; `outline` only draws its edge.
   * @default "subtle"
   */
  variant?: "subtle" | "outline";
  /** @default "md" */
  size?: "sm" | "md";
  /** One short sentence that says what happened. */
  title?: ReactNode;
  /** Replaces the tone's icon with an icon from the set or an element; `false` shows none. */
  icon?: IconSlot | false | undefined;
  /** Buttons or a link for what to do about it, after the text. */
  action?: ReactNode;
  /** Shows a dismiss button that calls this. */
  onDismiss?: () => void;
  /**
   * The dismiss button's accessible name.
   * @default "Dismiss"
   */
  dismissLabel?: string;
  xstyle?: stylex.StyleXStyles;
  children?: ReactNode;
}

const icons: Record<Tone, IconDefinition> = {
  neutral: iconInfo,
  accent: iconInfo,
  info: iconInfo,
  success: iconCircleCheck,
  warning: iconTriangleAlert,
  danger: iconCircleAlert,
};

// Read before the title, so a status is not carried by color and icon alone.
const spoken: Partial<Record<Tone, string>> = {
  info: "Information",
  success: "Success",
  warning: "Warning",
  danger: "Error",
};

/**
 * A message that sits in the page: a status, a warning before an action, or
 * a note. It does not announce itself; give it `role="alert"` or
 * `role="status"` when it appears in response to something the user did.
 */
export function Callout({
  tone = "info",
  variant = "subtle",
  size = "md",
  title,
  icon,
  action,
  onDismiss,
  dismissLabel = "Dismiss",
  xstyle,
  children,
  ...props
}: CalloutProps) {
  const label = spoken[tone];
  return (
    <div
      {...props}
      {...stylex.props(
        s.root,
        sizes[size],
        (variant === "subtle" ? subtle : outline)[tone],
        xstyle,
      )}
    >
      <div {...stylex.props(s.body, icon !== false && iconSpace[size])}>
        <div {...stylex.props(s.content)}>
          {icon !== false && (
            <span aria-hidden="true" {...stylex.props(s.icon, iconGap[size])}>
              {renderIcon(icon ?? icons[tone], "md")}
            </span>
          )}
          {label !== undefined && (
            <span {...stylex.props(s.hidden)}>{label}: </span>
          )}
          {title != null && <p {...stylex.props(s.title)}>{title}</p>}
          {children != null && <div {...stylex.props(s.text)}>{children}</div>}
        </div>
        {action != null && <div {...stylex.props(s.actions)}>{action}</div>}
      </div>
      {onDismiss !== undefined && (
        <button
          type="button"
          aria-label={dismissLabel}
          onClick={onDismiss}
          {...stylex.props(controlButton.base, s.dismiss, focus.ring)}
        >
          <Icon icon={iconX} />
        </button>
      )}
    </div>
  );
}

const s = stylex.create({
  root: {
    boxSizing: "border-box",
    display: "flex",
    alignItems: "flex-start",
    gap: 10,
    minWidth: 0,
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "solid",
  },
  // The first line moves with the message when a taller action centers it.
  icon: {
    display: "grid",
    placeItems: "center",
    position: "absolute",
    insetInlineEnd: "100%",
    top: 0,
    width: 16,
    height: "1lh",
  },
  body: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 12,
    rowGap: 8,
    flexGrow: 1,
    minWidth: 0,
  },
  content: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    gap: 2,
    flexGrow: 1,
    flexBasis: 240,
    minWidth: 0,
  },
  title: { margin: 0, fontWeight: 600 },
  text: { minWidth: 0, overflowWrap: "anywhere" },
  actions: { display: "flex", flexWrap: "wrap", gap: 8, flexShrink: 0 },
  // Quiet in the tone's own color, with a hover drawn from that color.
  dismiss: {
    marginBlock: -2,
    marginInlineEnd: -4,
    color: { default: "inherit", ":hover": "inherit" },
    backgroundColor: {
      default: "transparent",
      ":hover": {
        default: null,
        [media.hover]: "color-mix(in oklab, currentColor 12%, transparent)",
      },
      ":active": "color-mix(in oklab, currentColor 12%, transparent)",
    },
  },
  hidden: {
    position: "absolute",
    width: 1,
    height: 1,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
  },
});

// Reserve the icon column for both the message and a wrapped action.
const iconSpace = stylex.create({
  sm: { marginInlineStart: 16 + 8 },
  md: { marginInlineStart: 16 + 10 },
});
const iconGap = stylex.create({
  sm: { marginInlineEnd: 8 },
  md: { marginInlineEnd: 10 },
});

const sizes = stylex.create({
  sm: {
    paddingBlock: 6,
    paddingInline: 10,
    gap: 8,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
  },
  md: {
    paddingBlock: 10,
    paddingInline: 12,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
  },
});
