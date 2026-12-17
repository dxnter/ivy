"use client";

import { Button as BaseButton, Toolbar as BaseToolbar } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { useContext, useEffect, useId, useRef, useState } from "react";
import type {
  ComponentProps,
  KeyboardEvent,
  MouseEvent,
  PointerEvent,
  ReactNode,
} from "react";

import { assignRef } from "./assign-ref.ts";
import { focus } from "./focus.ts";
import type { HoldHint } from "./hold-hint.tsx";
import { renderIcon } from "./icon.tsx";
import type { IconSize, IconSlot } from "./icon.tsx";
import { useRenderLink } from "./link.tsx";
import type { RenderLink } from "./link.tsx";
import { media } from "./media.stylex.ts";
import { haptic } from "./press.ts";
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
  /**
   * Press and hold to confirm, in place of a confirmation dialog, for a
   * destructive action in a list. A fill crosses the button while it is
   * held, by a pointer or with Space or Enter; letting go early cancels,
   * and `onClick` runs once the fill is full. `true` holds for 1.2 seconds,
   * a number for that many milliseconds. A tap shows a hint, "Hold to
   * delete" for a button labeled Delete, which is also the button's
   * description for assistive technology.
   */
  hold?: boolean | number;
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
  hold?: never;
}

export type ButtonProps = ButtonAsButtonProps | ButtonAsLinkProps;

const blockClick = (event: MouseEvent) => event.preventDefault();

/** How long `hold` holds by default, in milliseconds. */
const holdDefault = 1200;
/** How long a hold's hint stays up after a tap, in milliseconds. */
const hintFor = 1600;

/**
 * The hint for a held button: "Hold to delete" for a button labeled Delete,
 * or "Hold to confirm" when the label is not text.
 */
function holdHint(name: unknown): string {
  if (typeof name !== "string" || name.trim() === "") {
    return "Hold to confirm";
  }
  // "Sign out" reads "Hold to sign out"; "API key" keeps its capitals.
  const lead = /^\p{Lu}\p{Ll}/u.test(name)
    ? `${name.charAt(0).toLowerCase()}${name.slice(1)}`
    : name;
  return `Hold to ${lead}`;
}

type HoldPhase = "idle" | "filling" | "full";

/** The keys that press a button, and so hold one. */
const isPressKey = (event: KeyboardEvent) =>
  event.key === " " || event.key === "Enter";

/** Runs a button's own handler, then the hold's. */
function both<E>(
  theirs: ((event: E) => void) | undefined,
  ours: (event: E) => void,
) {
  return (event: E) => {
    theirs?.(event);
    ours(event);
  };
}

/**
 * Press and hold: a timer that runs while the button is held and clicks it
 * when it ends. Every other click on the button is held back; one that is
 * not part of a hold, such as a tap, shows the hint instead.
 */
function useHold(duration: number | null) {
  const enabled = duration !== null;
  const button = useRef<HTMLButtonElement | null>(null);
  const [phase, setPhase] = useState<HoldPhase>("idle");
  const [hint, setHint] = useState(false);
  // A button that becomes disabled or loading lets go of its hold: its fill
  // empties here, and its timer stops below.
  const [wasEnabled, setWasEnabled] = useState(enabled);
  if (wasEnabled !== enabled) {
    setWasEnabled(enabled);
    if (!enabled) {
      setPhase("idle");
    }
  }
  const held = useRef<{
    by: "pointer" | "key" | null;
    timer: ReturnType<typeof setTimeout> | undefined;
    hintTimer: ReturnType<typeof setTimeout> | undefined;
    // The click the finished hold makes, let through once.
    allow: boolean;
    // The hold finished: the click its release leaves behind is spent.
    done: boolean;
  }>({
    by: null,
    timer: undefined,
    hintTimer: undefined,
    allow: false,
    done: false,
  });

  useEffect(() => {
    const own = held.current;
    return () => {
      clearTimeout(own.timer);
      clearTimeout(own.hintTimer);
    };
  }, []);
  useEffect(() => {
    if (!enabled) {
      clearTimeout(held.current.timer);
      held.current.timer = undefined;
      held.current.by = null;
    }
  }, [enabled]);

  const showHint = () => {
    const own = held.current;
    clearTimeout(own.hintTimer);
    setHint(true);
    own.hintTimer = setTimeout(() => setHint(false), hintFor);
  };
  const start = (by: "pointer" | "key") => {
    if (!enabled || duration === null) {
      return;
    }
    const own = held.current;
    clearTimeout(own.timer);
    clearTimeout(own.hintTimer);
    setHint(false);
    own.by = by;
    own.done = false;
    setPhase("filling");
    own.timer = setTimeout(() => {
      own.timer = undefined;
      own.done = true;
      setPhase("full");
      haptic();
      own.allow = true;
      button.current?.click();
      own.allow = false;
    }, duration);
  };
  // Letting go: a hold that had not finished is canceled, with the hint
  // unless the browser took the press for a scroll.
  const release = (hinted: boolean) => {
    const own = held.current;
    if (own.by === null) {
      return;
    }
    own.by = null;
    if (own.timer !== undefined) {
      clearTimeout(own.timer);
      own.timer = undefined;
      if (hinted) {
        showHint();
      }
    }
    setPhase("idle");
  };

  const handlers = {
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      if (!event.isPrimary || event.button !== 0) {
        return;
      }
      start("pointer");
    },
    onPointerUp: () => {
      if (held.current.by === "pointer") {
        release(true);
      }
    },
    onPointerLeave: () => {
      if (held.current.by === "pointer") {
        release(true);
      }
    },
    onPointerCancel: () => {
      if (held.current.by === "pointer") {
        release(false);
      }
    },
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
      if (isPressKey(event) && !event.repeat && held.current.by === null) {
        start("key");
      }
    },
    onKeyUp: (event: KeyboardEvent<HTMLButtonElement>) => {
      if (isPressKey(event) && held.current.by === "key") {
        release(true);
      }
    },
    onBlur: () => release(false),
    // A finger held still raises the system's own menu on some phones.
    onContextMenu: (event: MouseEvent<HTMLButtonElement>) => {
      if (held.current.by !== null || held.current.done) {
        event.preventDefault();
      }
    },
  };
  /** Whether a click goes through to `onClick`. */
  const pass = (event: MouseEvent<HTMLButtonElement>): boolean => {
    const own = held.current;
    if (own.allow) {
      return true;
    }
    // Keeps a held button in a form from submitting it.
    event.preventDefault();
    if (own.done) {
      own.done = false;
    } else if (own.by === null) {
      showHint();
    }
    return false;
  };
  const ref = (node: HTMLButtonElement | null) => assignRef(button, node);
  return { ref, button, phase, hint, handlers, pass };
}

/** The hint's component once its module has loaded, shared by every button. */
let hintComponent: typeof HoldHint | undefined;
let loadingHoldHint: Promise<void> | undefined;

/**
 * Loads the module that draws a hold's hint, once. It holds Base UI's
 * tooltip, which an app that never holds a button need not download. A
 * failed load is tried again on the next call; the button works without it.
 */
function loadHoldHint(): Promise<void> {
  loadingHoldHint ??= import("./hold-hint.tsx").then(
    (module) => {
      hintComponent = module.HoldHint;
    },
    () => {
      loadingHoldHint = undefined;
    },
  );
  return loadingHoldHint;
}

/** Runs `run` once the browser is idle, or soon after where it cannot say. */
function whenIdle(run: () => void): () => void {
  if (typeof window.requestIdleCallback === "function") {
    const handle = window.requestIdleCallback(run, { timeout: 2000 });
    return () => window.cancelIdleCallback(handle);
  }
  const handle = setTimeout(run, 200);
  return () => clearTimeout(handle);
}

/**
 * The hint's component for a held button, or undefined until its module has
 * loaded. Loading starts once the page is idle after the button mounts, and
 * at once on `prepare`, which the button calls on its first press, focus or
 * key, so the hint is there before a tap ends. It is undefined on the server
 * and on the first render in the browser, so hydration finds the same tree.
 */
function useHoldHint(enabled: boolean) {
  const [loaded, setLoaded] = useState(false);
  const prepare = () => {
    if (!loaded) {
      void loadHoldHint().then(() => setLoaded(hintComponent !== undefined));
    }
  };
  useEffect(() => {
    if (!enabled) {
      return;
    }
    if (hintComponent !== undefined) {
      void loadHoldHint().then(() => setLoaded(true));
      return;
    }
    return whenIdle(() => {
      void loadHoldHint().then(() => setLoaded(hintComponent !== undefined));
    });
  }, [enabled]);
  return { Hint: loaded ? hintComponent : undefined, prepare };
}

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
  const holdFor =
    rest.href === undefined && rest.hold !== undefined && rest.hold !== false
      ? rest.hold === true
        ? holdDefault
        : rest.hold
      : null;
  const holding = useHold(inert ? null : holdFor);
  const holdHintPopup = useHoldHint(holdFor !== null);
  const hintId = useId();
  const look = stylex.props(
    s.base,
    sizes[sizeName],
    variants[variant],
    !inert && interactive[variant],
    round && s.round,
    disabled && s.disabled,
    disabled && variant === "ghost" && s.disabledGhost,
    loading && s.loading,
    holdFor !== null && s.holdable,
    focus.ring,
    xstyle,
  );
  const content = (
    <>
      {holdFor !== null && !inert && (
        <span
          aria-hidden="true"
          {...stylex.props(
            s.fill,
            holding.phase === "idle" ? s.fillEmpty : s.fillFull,
          )}
          style={
            holding.phase === "filling"
              ? { transitionDuration: `${holdFor}ms` }
              : undefined
          }
        />
      )}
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

  const { href: _href, renderLink: _renderLink, hold: _hold, ...native } = rest;
  const hint = holdHint(
    typeof children === "string" ? children : native["aria-label"],
  );
  // The hold's handlers run after the button's own, and its ref beside any
  // the button was given. A first press, focus or key also loads the hint.
  const { handlers } = holding;
  const { Hint, prepare } = holdHintPopup;
  const held =
    holdFor === null
      ? native
      : {
          ...native,
          ref: (node: HTMLButtonElement | null) => {
            holding.ref(node);
            assignRef(native.ref, node);
          },
          onPointerDown: both(native.onPointerDown, (event) => {
            prepare();
            handlers.onPointerDown(event);
          }),
          onPointerUp: both(native.onPointerUp, handlers.onPointerUp),
          onPointerLeave: both(native.onPointerLeave, handlers.onPointerLeave),
          onPointerCancel: both(
            native.onPointerCancel,
            handlers.onPointerCancel,
          ),
          onKeyDown: both(native.onKeyDown, (event) => {
            prepare();
            handlers.onKeyDown(event);
          }),
          onKeyUp: both(native.onKeyUp, handlers.onKeyUp),
          onFocus: both(native.onFocus, prepare),
          onBlur: both(native.onBlur, handlers.onBlur),
          onContextMenu: both(native.onContextMenu, handlers.onContextMenu),
          onClick: (
            event: Parameters<NonNullable<typeof native.onClick>>[0],
          ) => {
            if (holding.pass(event)) {
              native.onClick?.(event);
            }
          },
          "aria-describedby": [native["aria-describedby"], hintId]
            .filter(Boolean)
            .join(" "),
        };
  const button = (
    <BaseButton
      {...held}
      disabled={inert}
      focusableWhenDisabled={loading}
      aria-busy={loading || undefined}
      {...look}
    >
      {content}
      {holdFor !== null && (
        <span id={hintId} hidden>
          {hint}
        </span>
      )}
    </BaseButton>
  );
  // In a toolbar the button becomes one of its items the same way. A
  // disabled one leaves the arrow keys' path, as it leaves the tab order
  // elsewhere; a loading one keeps its place.
  const placed = inToolbar ? (
    <BaseToolbar.Button
      disabled={inert}
      focusableWhenDisabled={loading}
      render={button}
    />
  ) : (
    button
  );
  // The hint after a tap sits beside the button rather than around it, so
  // the button is the same element before the hint's module loads and after.
  return holdFor === null ? (
    placed
  ) : (
    <>
      {placed}
      {Hint !== undefined && (
        <Hint anchor={holding.button} content={hint} open={holding.hint} />
      )}
    </>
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
  // A held button clips its fill to its own shape, and the fill sits under
  // the label. A held finger raises no callout.
  holdable: {
    position: "relative",
    overflow: "hidden",
    isolation: "isolate",
    WebkitTouchCallout: "none",
  },
  // The fill grows from the start edge, whichever way the text runs. It
  // grows at an even pace, so it shows how much of the hold is left, and
  // drains quickly when let go; under reduced motion it empties at once.
  fill: {
    position: "absolute",
    inset: 0,
    zIndex: -1,
    pointerEvents: "none",
    backgroundColor: "color-mix(in oklab, currentColor 20%, transparent)",
    transformOrigin: "calc(50% - 50% * var(--ivy-dir, 1)) 50%",
    transitionProperty: "transform",
  },
  fillEmpty: {
    transform: "scaleX(0)",
    transitionDuration: motion.fast,
    transitionTimingFunction: motion.ease,
  },
  fillFull: {
    transform: "scaleX(1)",
    transitionDuration: "0s",
    transitionTimingFunction: "linear",
  },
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
