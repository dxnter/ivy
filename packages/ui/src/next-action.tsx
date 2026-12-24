"use client";

import * as stylex from "@stylexjs/stylex";
import { useId } from "react";
import type { ComponentProps, ReactNode } from "react";

import { controlButton } from "./control.ts";
import { focus } from "./focus.ts";
import { iconArrowRight, iconX } from "./icon-set.ts";
import { Icon, renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { color, radius, shadow, text } from "./tokens.stylex.ts";
import type { Tone } from "./tone.ts";

export interface NextActionProps extends Omit<
  ComponentProps<"section">,
  "className" | "style" | "title"
> {
  /** What to do next, as a short imperative: "Confirm your delivery address". */
  title: ReactNode;
  /** Why it matters or what happens once it is done. */
  description?: ReactNode;
  /** The action itself: one primary Button, or a link styled as one. */
  primaryAction: ReactNode;
  /** A second, quieter choice, such as "Remind me later". */
  secondaryAction?: ReactNode;
  /**
   * Small words above the title that place the action, such as "Step 2
   * of 4" or "Due Friday".
   */
  eyebrow?: ReactNode;
  /**
   * `accent` for the one thing to do now, `neutral` for a suggestion, and the
   * statuses for an action a problem calls for.
   * @default "accent"
   */
  tone?: Tone;
  /** An icon on a tile at the start, or false for none. Defaults to an arrow. */
  icon?: IconSlot | false;
  /** The title's heading level; without one it is a paragraph. */
  level?: 2 | 3 | 4;
  /** Shows a dismiss button that calls this. */
  onDismiss?: () => void;
  /** @default "Dismiss" */
  dismissLabel?: string;
  xstyle?: stylex.StyleXStyles;
  /** More content under the description, such as a Progress. */
  children?: ReactNode;
}

/**
 * The one thing a person should do next, set apart at the top of a page:
 * a title, why it matters, and the button that does it. A region named by
 * its title, so it can be found from the landmarks list. It does not
 * announce itself: it is there when the page loads, not a response to
 * something just done. Its actions move under the text in a narrow
 * container.
 */
export function NextAction({
  title,
  description,
  primaryAction,
  secondaryAction,
  eyebrow,
  tone = "accent",
  icon = iconArrowRight,
  level,
  onDismiss,
  dismissLabel = "Dismiss",
  xstyle,
  children,
  ...props
}: NextActionProps) {
  const titleId = useId();
  const Title = level === undefined ? "p" : (`h${level}` as const);
  return (
    <section
      aria-labelledby={titleId}
      {...props}
      {...stylex.props(s.root, surfaces[tone], xstyle)}
    >
      <div {...stylex.props(s.inner, onDismiss !== undefined && s.dismissRoom)}>
        {icon !== false && (
          <span aria-hidden="true" {...stylex.props(s.tile, tiles[tone])}>
            {renderIcon(icon, "md")}
          </span>
        )}
        <div {...stylex.props(s.body, icon !== false && s.bodyBesideTile)}>
          {eyebrow != null && (
            <span {...stylex.props(s.eyebrow, inks[tone])}>{eyebrow}</span>
          )}
          <Title id={titleId} {...stylex.props(s.title)}>
            {title}
          </Title>
          {description != null && (
            <div {...stylex.props(s.description)}>{description}</div>
          )}
          {children != null && <div {...stylex.props(s.extra)}>{children}</div>}
        </div>
        <div {...stylex.props(s.actions, icon !== false && s.actionsUnderText)}>
          {secondaryAction}
          {primaryAction}
        </div>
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
    </section>
  );
}

const narrow = "@container ivy-next-action (max-width: 519px)";

const s = stylex.create({
  root: {
    position: "relative",
    boxSizing: "border-box",
    minWidth: 0,
    containerType: "inline-size",
    containerName: "ivy-next-action",
    // As wide as its container: the container query reads this width.
    width: "100%",
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "solid",
    color: color.textPrimary,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
  },
  inner: {
    display: "flex",
    flexWrap: { default: "nowrap", [narrow]: "wrap" },
    alignItems: { default: "center", [narrow]: "flex-start" },
    columnGap: 14,
    rowGap: 14,
    padding: { default: 16, [narrow]: 14 },
    // Room for the dismiss button in the corner.
    paddingInlineEnd: { default: 16, [narrow]: 14 },
  },
  tile: {
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    width: 36,
    height: 36,
    borderRadius: radius.control,
  },
  body: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    flexGrow: 1,
    flexBasis: { default: 0, [narrow]: "100%" },
    minWidth: 0,
  },
  eyebrow: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    fontWeight: 500,
  },
  title: {
    margin: 0,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    fontWeight: 600,
    color: color.textPrimary,
    overflowWrap: "anywhere",
  },
  description: {
    color: color.textSecondary,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    overflowWrap: "anywhere",
  },
  extra: { marginTop: 8 },
  // Beside the text on a wide container; under it, from the text's edge,
  // on a narrow one.
  actions: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    flexShrink: { default: 0, [narrow]: 1 },
  },
  bodyBesideTile: { flexBasis: { default: 0, [narrow]: "calc(100% - 50px)" } },
  actionsUnderText: { marginInlineStart: { default: 0, [narrow]: 50 } },
  dismissRoom: { paddingInlineEnd: 44 },
  dismiss: {
    position: "absolute",
    top: 8,
    insetInlineEnd: 8,
    color: color.textMuted,
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
  },
});

const surfaces = stylex.create({
  neutral: {
    backgroundColor: color.surfaceRaised,
    borderColor: color.strokeDefault,
    boxShadow: shadow.raised,
  },
  accent: {
    backgroundColor: color.accentSubtle,
    borderColor: color.accentStroke,
  },
  success: {
    backgroundColor: color.successSubtle,
    borderColor: color.successStroke,
  },
  warning: {
    backgroundColor: color.warningSubtle,
    borderColor: color.warningStroke,
  },
  danger: {
    backgroundColor: color.dangerSubtle,
    borderColor: color.dangerStroke,
  },
  info: { backgroundColor: color.infoSubtle, borderColor: color.infoStroke },
});

const tiles = stylex.create({
  neutral: { backgroundColor: color.surfaceSunken, color: color.textPrimary },
  accent: { backgroundColor: color.accentSolid, color: color.accentOnSolid },
  success: { backgroundColor: color.successSolid, color: color.successOnSolid },
  warning: { backgroundColor: color.warningSolid, color: color.warningOnSolid },
  danger: { backgroundColor: color.dangerSolid, color: color.dangerOnSolid },
  info: { backgroundColor: color.infoSolid, color: color.infoOnSolid },
});

const inks = stylex.create({
  neutral: { color: color.textMuted },
  accent: { color: color.accentText },
  success: { color: color.successText },
  warning: { color: color.warningText },
  danger: { color: color.dangerText },
  info: { color: color.infoText },
});
