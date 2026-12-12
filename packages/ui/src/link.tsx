"use client";

import * as stylex from "@stylexjs/stylex";
import { createContext, useContext, useMemo } from "react";
import type { ComponentProps, MouseEvent, ReactNode } from "react";

import { focus } from "./focus.ts";
import { iconExternalLink } from "./icon-set.ts";
import { renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { motion, color, text } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

// Links, and how an app's router draws them. Ivy has no router: an app hands
// its own to `LinkProvider` once, and every link Ivy draws (Link, Button with
// `href`, LinkChip, Card, Pagination, AppShell, MenuLinkItem) goes through it.
// A component's own `renderLink` still wins, for the one link that must
// differ.

/** Draws a link: your router's link component, given the anchor's props. */
export type RenderLink = (props: ComponentProps<"a">) => ReactNode;

/**
 * Moves to `href` without reloading, for a router that navigates from code
 * rather than through its own link component.
 */
export type Navigate = (
  href: string,
  event: MouseEvent<HTMLAnchorElement>,
) => void;

export interface LinkProviderProps {
  /**
   * Draws every link Ivy renders, such as
   * `(props) => <RouterLink to={props.href} {...props} />`.
   */
  renderLink?: RenderLink;
  /**
   * Called instead of following a plain click on a link to this origin, such
   * as `(href) => router.push(href)`. Clicks with a modifier key, a middle
   * click, a `target` or a `download` are left to the browser, so opening in
   * a new tab still works. Ignored when `renderLink` is given.
   */
  navigate?: Navigate;
  children: ReactNode;
}

const plainLink: RenderLink = ({ children, ...props }) => (
  <a {...props}>{children}</a>
);

const LinkContext = createContext<RenderLink>(plainLink);

/**
 * Whether a click on a link should be handed to the app's router: a plain
 * primary click, with no modifier, on a link to this origin that opens in
 * the same tab and is not a download or a jump within the page.
 */
export function shouldClientNavigate(
  event: MouseEvent<HTMLAnchorElement>,
): boolean {
  if (event.defaultPrevented || event.button !== 0) {
    return false;
  }
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) {
    return false;
  }
  const anchor = event.currentTarget;
  const target = anchor.getAttribute("target");
  if (target !== null && target !== "" && target !== "_self") {
    return false;
  }
  if (anchor.hasAttribute("download")) {
    return false;
  }
  const href = anchor.getAttribute("href");
  if (href === null || href === "" || href.startsWith("#")) {
    return false;
  }
  try {
    return new URL(anchor.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

function navigatingLink(navigate: Navigate): RenderLink {
  return ({ onClick, ...props }) =>
    plainLink({
      ...props,
      onClick: (event) => {
        onClick?.(event);
        if (!shouldClientNavigate(event)) {
          return;
        }
        event.preventDefault();
        navigate(event.currentTarget.getAttribute("href") ?? "", event);
      },
    });
}

/** Hands every link Ivy draws below it to the app's router. */
export function LinkProvider({
  renderLink,
  navigate,
  children,
}: LinkProviderProps) {
  const value = useMemo(
    () =>
      renderLink ??
      (navigate === undefined ? plainLink : navigatingLink(navigate)),
    [renderLink, navigate],
  );
  return <LinkContext.Provider value={value}>{children}</LinkContext.Provider>;
}

/**
 * The link renderer to use: the component's own when it has one, else the
 * nearest LinkProvider's, else a plain `<a>`.
 */
export function useRenderLink(own?: RenderLink): RenderLink {
  const provided = useContext(LinkContext);
  return own ?? provided;
}

export interface LinkProps extends Omit<
  ComponentProps<"a">,
  "className" | "style" | "href"
> {
  href: string;
  /**
   * `inline` sits in a sentence and is always underlined, since a link in
   * the ink's own color cannot stand apart by color alone. `standalone` sits
   * on its own, such as "View all", and underlines only under the pointer.
   * @default "inline"
   */
  variant?: "inline" | "standalone";
  /**
   * `ink` is the text's own color; `muted` is quieter, for links in meta and
   * footers; `inherit` takes the color around it, as inside a Callout.
   * @default "ink"
   */
  tone?: "ink" | "muted" | "inherit";
  /**
   * A standalone link's size. An inline link takes its sentence's size.
   * @default "md"
   */
  size?: "sm" | "md";
  /** An icon before the text. */
  icon?: IconSlot | undefined;
  /** An icon after the text, such as an arrow. */
  iconEnd?: IconSlot | undefined;
  /**
   * The page this link points to is the one shown. Drawn in the ink and
   * marked `aria-current="page"`.
   */
  current?: boolean;
  /**
   * Leaves the link inert: no address, out of the tab order, announced as a
   * disabled link.
   */
  disabled?: boolean;
  /**
   * With `target="_blank"`, shows an icon after the text. The words "opens in
   * new tab" are read either way.
   * @default true
   */
  externalIcon?: boolean;
  /**
   * Read after the text of a link that opens a new tab.
   * @default "opens in new tab"
   */
  newTabLabel?: string;
  /** Draws this one link, in place of the LinkProvider's. */
  renderLink?: RenderLink;
  xstyle?: stylex.StyleXStyles;
  children: ReactNode;
}

/**
 * Text that goes somewhere. In-page actions are buttons, not links: a link
 * changes the page, or opens another.
 */
export function Link({
  href,
  variant = "inline",
  tone = "ink",
  size = "md",
  icon,
  iconEnd,
  current = false,
  disabled = false,
  externalIcon = true,
  newTabLabel = "opens in new tab",
  renderLink,
  target,
  rel,
  tabIndex,
  xstyle,
  children,
  ...props
}: LinkProps) {
  const draw = useRenderLink(renderLink);
  const standalone = variant === "standalone";
  const newTab = target === "_blank";
  const iconSize = standalone && size === "sm" ? "xs" : "sm";
  const end = iconEnd ?? (newTab && externalIcon ? iconExternalLink : null);
  return draw({
    ...props,
    // A disabled link has no address, so it cannot be followed or focused;
    // the role keeps it announced as a link.
    ...(disabled
      ? { role: "link", "aria-disabled": true }
      : {
          href,
          ...(target === undefined ? {} : { target }),
          ...(tabIndex === undefined ? {} : { tabIndex }),
        }),
    ...(newTab ? { rel: withNoOpener(rel) } : rel === undefined ? {} : { rel }),
    ...(current ? { "aria-current": "page" as const } : {}),
    draggable: false,
    ...stylex.props(
      s.base,
      standalone ? s.standalone : s.inline,
      standalone && sizes[size],
      tones[tone],
      !disabled && (standalone ? hoverStandalone[tone] : hoverInline[tone]),
      current && s.current,
      disabled && s.disabled,
      focus.ring,
      xstyle,
    ),
    children: (
      <>
        {icon != null && (
          <span
            aria-hidden="true"
            {...stylex.props(s.icon, !standalone && s.iconStart)}
          >
            {renderIcon(icon, iconSize)}
          </span>
        )}
        {children}
        {end != null && (
          <span
            aria-hidden="true"
            {...stylex.props(s.icon, !standalone && s.iconEnd)}
          >
            {renderIcon(end, iconSize)}
          </span>
        )}
        {newTab && (
          <span {...stylex.props(visuallyHidden.text)}> ({newTabLabel})</span>
        )}
      </>
    ),
  });
}

/** `rel` for a new tab: never lets the opened page reach back to this one. */
function withNoOpener(rel: string | undefined): string {
  const words = new Set((rel ?? "").split(/\s+/).filter(Boolean));
  words.add("noopener");
  words.add("noreferrer");
  return [...words].join(" ");
}

const s = stylex.create({
  base: {
    borderRadius: 2,
    cursor: "pointer",
    WebkitTapHighlightColor: "transparent",
    // A held link is not lifted out to drag elsewhere, as iOS would.
    WebkitUserDrag: "none",
    textUnderlineOffset: "0.2em",
    textDecorationThickness: 1,
    transitionProperty: "color, text-decoration-color",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
  },
  inline: {
    textDecorationLine: "underline",
    // A quiet underline that firms up under the pointer.
    textDecorationColor: "color-mix(in oklab, currentColor 45%, transparent)",
  },
  standalone: {
    position: "relative",
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    fontWeight: 500,
    textDecorationLine: "none",
    textDecorationColor: "currentColor",
    // On a touch screen the target reaches 44px tall around the text.
    "::before": {
      content: '""',
      position: "absolute",
      insetBlock: { default: 0, [media.coarse]: "calc((100% - 44px) / 2)" },
      insetInline: { default: 0, [media.coarse]: -4 },
    },
  },
  icon: {
    display: "inline-grid",
    placeItems: "center",
    flexShrink: 0,
    verticalAlign: "-0.15em",
  },
  // Inside a sentence the icon keeps a little room; standalone, the gap does.
  iconStart: { marginInlineEnd: 4 },
  iconEnd: { marginInlineStart: 4 },
  current: { color: color.textPrimary, fontWeight: 500 },
  disabled: {
    color: color.textDisabled,
    textDecorationColor: "currentColor",
    cursor: "not-allowed",
  },
});

const sizes = stylex.create({
  sm: { fontSize: text.smallSize, lineHeight: text.smallLeading },
  md: { fontSize: text.bodySize, lineHeight: text.bodyLeading },
});

const tones = stylex.create({
  ink: { color: color.textPrimary },
  muted: { color: color.textSecondary },
  inherit: { color: "inherit" },
});

// Under the pointer an inline link's underline firms to the text's color; a
// muted link also brightens to the ink.
const hoverInline = stylex.create({
  ink: {
    textDecorationColor: {
      default: "color-mix(in oklab, currentColor 45%, transparent)",
      ":hover": { default: null, [media.hover]: "currentColor" },
      ":active": "currentColor",
    },
  },
  muted: {
    color: {
      default: color.textSecondary,
      ":hover": { default: null, [media.hover]: color.textPrimary },
      ":active": color.textPrimary,
    },
    textDecorationColor: {
      default: "color-mix(in oklab, currentColor 45%, transparent)",
      ":hover": { default: null, [media.hover]: "currentColor" },
      ":active": "currentColor",
    },
  },
  inherit: {
    textDecorationColor: {
      default: "color-mix(in oklab, currentColor 45%, transparent)",
      ":hover": { default: null, [media.hover]: "currentColor" },
      ":active": "currentColor",
    },
  },
});

// A standalone link shows its underline only under the pointer or a press.
const hoverStandalone = stylex.create({
  ink: {
    textDecorationLine: {
      default: "none",
      ":hover": { default: null, [media.hover]: "underline" },
      ":active": "underline",
    },
  },
  muted: {
    color: {
      default: color.textSecondary,
      ":hover": { default: null, [media.hover]: color.textPrimary },
      ":active": color.textPrimary,
    },
    textDecorationLine: {
      default: "none",
      ":hover": { default: null, [media.hover]: "underline" },
      ":active": "underline",
    },
  },
  inherit: {
    textDecorationLine: {
      default: "none",
      ":hover": { default: null, [media.hover]: "underline" },
      ":active": "underline",
    },
  },
});
