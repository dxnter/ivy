"use client";

import { Button as BaseButton, Toolbar as BaseToolbar } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { useContext } from "react";
import type { ComponentProps, MouseEvent, ReactNode } from "react";

import { focus } from "./focus.ts";
import { renderIcon } from "./icon.tsx";
import type { IconSize, IconSlot } from "./icon.tsx";
import { useRenderLink } from "./link.tsx";
import type { RenderLink } from "./link.tsx";
import { media } from "./media.stylex.ts";
import { Spinner } from "./spinner.tsx";
import { motion, color, radius, size, text } from "./tokens.stylex.ts";
import { ToolbarContext } from "./toolbar.tsx";

type Size = "sm" | "md" | "lg" | "xl";

interface ButtonLook {
  /**
   * `primary` for the one main action in a view, `secondary` for the rest,
   * `ghost` for quiet actions beside others, `danger` for destructive ones.
   * `danger-subtle` is a destructive action that asks before it acts, such
   * as Sign out in a sheet whose confirmation carries the solid `danger`.
   * @default "secondary"
   */
  variant?: "primary" | "secondary" | "ghost" | "danger" | "danger-subtle";
  /**
   * sm, md and lg match the other controls (28, 32 and 36px, 44px on touch
   * screens). xl is 48px, for media controls such as a play button over
   * artwork.
   * @default "md"
   */
  size?: Size;
  /** Fully rounded ends: a pill, or a circle on an IconButton. */
  round?: boolean;
  /**
   * Shows a spinner and blocks activation while keeping focus on the button
   * and its width unchanged.
   */
  loading?: boolean;
  /**
   * Blocks activation and leaves the tab order. A link loses its `href` and
   * reports itself disabled.
   */
  disabled?: boolean;
  /**
   * An icon before the label: one from the set (`iconDownload`), one from
   * defineIcon, or an element. Drawn at 14px on a small button, 20px on an
   * extra-large one, 16px otherwise.
   */
  icon?: IconSlot | undefined;
  xstyle?: stylex.StyleXStyles;
  children: ReactNode;
}

type NativeProps = Omit<
  ComponentProps<typeof BaseButton>,
  | keyof ButtonLook
  | "className"
  | "style"
  | "render"
  | "nativeButton"
  | "focusableWhenDisabled"
>;

type AnchorProps = Omit<
  ComponentProps<"a">,
  keyof ButtonLook | "className" | "style" | "href"
>;

/** A button that acts in place. */
export interface ButtonAsButtonProps extends ButtonLook, NativeProps {
  href?: never;
  renderLink?: never;
}

/** A button that goes somewhere: drawn as a button, but an `<a>`. */
export interface ButtonAsLinkProps extends ButtonLook, AnchorProps {
  /** Makes the button a link to this address. */
  href: string;
  /**
   * Draws the link, as AppShell's `renderLink` does: pass your router's link
   * to navigate without reloading. Defaults to the nearest LinkProvider's,
   * else a plain `<a>`.
   */
  renderLink?: RenderLink;
}

export type ButtonProps = ButtonAsButtonProps | ButtonAsLinkProps;

const blockClick = (event: MouseEvent) => event.preventDefault();

/**
 * An action, or with `href` a link drawn as a button. A disabled link has no
 * `href` and reports `aria-disabled`; a loading one keeps focus and ignores
 * clicks. Inside a Toolbar it is one of the toolbar's items, reached with the
 * arrow keys.
 */
export function Button(props: ButtonProps) {
  const {
    variant = "secondary",
    size: sizeName = "md",
    round = false,
    loading = false,
    disabled = false,
    icon,
    xstyle,
    children,
    ...rest
  } = props;
  const drawLink = useRenderLink(rest.renderLink);
  const inToolbar = useContext(ToolbarContext) !== null;
  const inert = disabled || loading;
  const look = stylex.props(
    s.base,
    sizes[sizeName],
    variants[variant],
    !inert && interactive[variant],
    round && s.round,
    disabled && s.disabled,
    disabled && variant === "ghost" && s.disabledGhost,
    loading && s.loading,
    focus.ring,
    xstyle,
  );
  const content = (
    <>
      <span {...stylex.props(s.layer, s.label, loading && s.hidden)}>
        {icon != null && (
          <span {...stylex.props(s.icon, iconBoxes[sizeName])}>
            {renderIcon(icon, iconSizes[sizeName])}
          </span>
        )}
        {children}
      </span>
      {loading && <Spinner size={iconSizes[sizeName]} xstyle={s.layer} />}
    </>
  );

  if (rest.href !== undefined) {
    const {
      href,
      renderLink: _own,
      onClick,
      tabIndex,
      ...anchor
    } = rest as Omit<ButtonAsLinkProps, keyof ButtonLook>;
    const link = {
      ...anchor,
      // A link without an address cannot be followed or focused; the role
      // keeps it announced as a link, and aria-disabled says why it is inert.
      ...(disabled
        ? { role: "link", "aria-disabled": true }
        : {
            href,
            ...(tabIndex === undefined ? {} : { tabIndex }),
            ...(loading
              ? { "aria-disabled": true, onClick: blockClick }
              : onClick === undefined
                ? {}
                : { onClick }),
          }),
      ...(loading ? { "aria-busy": true } : {}),
      ...look,
      children: content,
    };
    // In a toolbar the link becomes one of its items through Base UI's
    // `render`: the toolbar adds its roving tab index and arrow keys to the
    // props, and the link is drawn as it would be anywhere else.
    return inToolbar ? (
      <BaseToolbar.Link {...link} render={(props) => <>{drawLink(props)}</>} />
    ) : (
      drawLink(link)
    );
  }

  const { href: _href, renderLink: _renderLink, ...native } = rest;
  const button = (
    <BaseButton
      {...native}
      disabled={inert}
      focusableWhenDisabled={loading}
      aria-busy={loading || undefined}
      {...look}
    >
      {content}
    </BaseButton>
  );
  // In a toolbar the button becomes one of its items the same way. A
  // disabled one leaves the arrow keys' path, as it leaves the tab order
  // elsewhere; a loading one keeps its place.
  return inToolbar ? (
    <BaseToolbar.Button
      disabled={inert}
      focusableWhenDisabled={loading}
      render={button}
    />
  ) : (
    button
  );
}

interface IconButtonLook {
  /** The accessible name. Icon buttons have no visible label. */
  label: string;
  /**
   * Icon buttons are usually quiet.
   * @default "ghost"
   */
  variant?: ButtonLook["variant"];
  /** The one icon, at the size the button's label would have. */
  icon: IconSlot;
}

export type IconButtonProps =
  | (IconButtonLook &
      Omit<ButtonAsButtonProps, "children" | "icon" | "variant">)
  | (IconButtonLook & Omit<ButtonAsLinkProps, "children" | "icon" | "variant">);

/**
 * A square button holding one icon, named by `label`, or with `round` a
 * circle. Pair it with a Tooltip when the icon alone may not say what it
 * does. With `href` it is a link.
 */
export function IconButton({
  label,
  variant = "ghost",
  size: sizeName = "md",
  icon,
  xstyle,
  ...props
}: IconButtonProps) {
  // Either shape of props, button or link, passes through unchanged.
  const button = {
    ...props,
    size: sizeName,
    "aria-label": label,
    variant,
    xstyle: [s.square, xstyle],
    children: (
      <span {...stylex.props(s.icon, iconBoxes[sizeName], s.iconAlone)}>
        {renderIcon(icon, iconSizes[sizeName])}
      </span>
    ),
  } as ButtonProps;
  return <Button {...button} />;
}

const iconSizes: Readonly<Record<Size, IconSize>> = {
  sm: "sm",
  md: "md",
  lg: "md",
  xl: "lg",
};

const s = stylex.create({
  base: {
    boxSizing: "border-box",
    display: "inline-grid",
    placeItems: "center",
    flexShrink: 0,
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: "transparent",
    fontFamily: "inherit",
    fontWeight: 500,
    textDecoration: "none",
    whiteSpace: "nowrap",
    userSelect: "none",
    WebkitUserSelect: "none",
    // Answers a tap at once: no wait to see whether it was a double tap.
    touchAction: "manipulation",
    // A held link is not lifted out to drag elsewhere, as iOS would.
    WebkitUserDrag: "none",
    cursor: "pointer",
    WebkitTapHighlightColor: "transparent",
    transitionProperty: "background-color, border-color, color",
    transitionDuration: {
      default: motion.fast,
      [media.reducedMotion]: "0s",
    },
  },
  // The label and the spinner share one grid cell, so swapping them never
  // changes the button's size.
  layer: { gridArea: "1 / 1" },
  label: { display: "inline-flex", alignItems: "center", gap: 6 },
  icon: {
    display: "grid",
    placeItems: "center",
    marginInlineStart: -2,
  },
  square: { paddingInline: 0, aspectRatio: "1" },
  round: { borderRadius: radius.pill },
  iconAlone: { marginInlineStart: 0 },
  hidden: { opacity: 0 },
  disabled: {
    backgroundColor: color.surfaceSunken,
    borderColor: color.strokeSubtle,
    color: color.textDisabled,
    cursor: "not-allowed",
  },
  disabledGhost: { backgroundColor: "transparent", borderColor: "transparent" },
  loading: { cursor: "progress" },
});

const sizes = stylex.create({
  sm: {
    height: size.controlSm,
    paddingInline: 8,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
  },
  md: {
    height: size.controlMd,
    paddingInline: 12,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
  },
  lg: {
    height: size.controlLg,
    paddingInline: 16,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
  },
  // Above the 44px touch target already, so the same on every pointer.
  xl: {
    height: 48,
    paddingInline: 20,
    fontSize: text.titleSize,
    lineHeight: text.titleLeading,
  },
});

const variants = stylex.create({
  primary: { backgroundColor: color.accentSolid, color: color.accentOnSolid },
  secondary: {
    backgroundColor: color.surfaceRaised,
    borderColor: color.strokeDefault,
    color: color.textPrimary,
  },
  ghost: { backgroundColor: "transparent", color: color.textSecondary },
  danger: { backgroundColor: color.dangerSolid, color: color.dangerOnSolid },
  "danger-subtle": {
    backgroundColor: color.dangerSubtle,
    borderColor: color.dangerStroke,
    color: color.dangerText,
  },
});

const pressed = { default: null, ":active": "translateY(1px)" } as const;

// Touch fakes :hover on a tap and leaves it until the next tap elsewhere, so
// hover waits for a pointer that can hover; a press shows on any pointer.
// Hover and press, applied only while the button can be activated.
const interactive = stylex.create({
  primary: {
    backgroundColor: {
      default: color.accentSolid,
      ":hover": { default: null, [media.hover]: color.accentSolidHover },
      ":active": color.accentSolidHover,
    },
    transform: pressed,
  },
  secondary: {
    backgroundColor: {
      default: color.surfaceRaised,
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
    transform: pressed,
  },
  ghost: {
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
    color: {
      default: color.textSecondary,
      ":hover": { default: null, [media.hover]: color.textPrimary },
      ":active": color.textPrimary,
    },
    transform: pressed,
  },
  danger: {
    backgroundColor: {
      default: color.dangerSolid,
      ":hover": { default: null, [media.hover]: color.dangerSolidHover },
      ":active": color.dangerSolidHover,
    },
    transform: pressed,
  },
  "danger-subtle": {
    borderColor: {
      default: color.dangerStroke,
      ":hover": { default: null, [media.hover]: color.dangerSolid },
      ":active": color.dangerSolid,
    },
    transform: pressed,
  },
});

// The box an icon sits in, so an element passed as an icon gets the same room.
const iconBoxes = stylex.create({
  sm: { width: 14, height: 14 },
  md: { width: 16, height: 16 },
  lg: { width: 16, height: 16 },
  xl: { width: 20, height: 20 },
});

/**
 * The parts of a ghost Button that Toggle draws with, so a toggle beside an
 * IconButton in a toolbar has the same size, shape, hover and press.
 */
export const buttonLook = {
  base: s.base,
  label: s.label,
  icon: s.icon,
  iconAlone: s.iconAlone,
  square: s.square,
  disabled: s.disabled,
  disabledGhost: s.disabledGhost,
  ghost: variants.ghost,
  ghostInteractive: interactive.ghost,
  sizes,
  iconBoxes,
  iconSizes,
};
