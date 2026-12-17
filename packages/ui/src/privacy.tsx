"use client";

import * as stylex from "@stylexjs/stylex";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";

import { IconButton } from "./button.tsx";
import type { IconButtonProps } from "./button.tsx";
import { iconEye, iconEyeOff } from "./icon-set.ts";
import { formatShortcut, useShortcut } from "./shortcut.ts";
import { color } from "./tokens.stylex.ts";
import { Tooltip } from "./tooltip.tsx";

// Hiding sensitive values on screen, such as amounts while sharing a screen
// or working in public. A hidden value is replaced, not blurred: the real
// one is never in the page, so it cannot be read from the DOM, copied,
// found with the browser's search or spoken by a screen reader. Every value
// hides behind the same number of dots, so its length, sign and tone give
// nothing away.

/** What a hidden value shows: six dots, whatever the value's length. */
export const maskText = "••••••";

interface PrivacyContextValue {
  hidden: boolean;
  setHidden: (hidden: boolean) => void;
}

const PrivacyContext = createContext<PrivacyContextValue | null>(null);

export interface PrivacyProviderProps {
  /** Whether values are hidden, to control it. */
  hidden?: boolean;
  defaultHidden?: boolean;
  onHiddenChange?: (hidden: boolean) => void;
  /**
   * Remembers the choice in localStorage under this key, so values stay
   * hidden across reloads. Off by default. A page rendered on a server
   * shows values hidden until the browser has read the choice.
   */
  storageKey?: string;
  /** A shortcut that hides and shows values, such as "$mod+shift+H". */
  shortcut?: string;
  children: ReactNode;
}

// The stored choice is read once, after hydration; nothing else changes it.
const noSubscription = () => () => {};

function readStored(key: string | undefined): boolean | undefined {
  if (!key || typeof window === "undefined") {
    return undefined;
  }
  try {
    const stored = window.localStorage.getItem(key);
    return stored === null ? undefined : stored === "hidden";
  } catch {
    return undefined;
  }
}

/**
 * Whether sensitive values are hidden, for everything inside: each Masked
 * value, each PrivacyToggle and each `useMasked` reads it.
 */
export function PrivacyProvider({
  hidden: controlled,
  defaultHidden = false,
  onHiddenChange,
  storageKey,
  shortcut,
  children,
}: PrivacyProviderProps) {
  // A page rendered on a server, and the browser while it hydrates that
  // page, cannot know the stored choice, so with a storageKey they keep
  // values hidden (null) until it is read: a value someone hid is never
  // painted, even for a frame. A provider mounted later reads it at once.
  const stored = useSyncExternalStore(
    noSubscription,
    () => readStored(storageKey),
    () => (storageKey ? null : undefined),
  );
  const [own, setOwn] = useState<boolean>();
  const hidden =
    controlled ?? own ?? (stored === null ? true : (stored ?? defaultHidden));
  const setHidden = useCallback(
    (next: boolean) => {
      setOwn(next);
      if (storageKey) {
        try {
          window.localStorage.setItem(storageKey, next ? "hidden" : "shown");
        } catch {
          // Storage may be full or blocked; the choice still holds for now.
        }
      }
      onHiddenChange?.(next);
    },
    [storageKey, onHiddenChange],
  );
  useShortcut(shortcut, () => setHidden(!hidden));
  const value = useMemo(() => ({ hidden, setHidden }), [hidden, setHidden]);
  return (
    <PrivacyContext.Provider value={value}>{children}</PrivacyContext.Provider>
  );
}

/** Whether values are hidden, from `usePrivacy`. */
export interface PrivacyControls {
  hidden: boolean;
  setHidden: (hidden: boolean) => void;
  toggle: () => void;
}

/**
 * Whether values are hidden, and how to change it. Outside a provider,
 * values are shown and the setters do nothing.
 */
export function usePrivacy(): PrivacyControls {
  const context = useContext(PrivacyContext);
  const hidden = context?.hidden ?? false;
  const setHidden = context?.setHidden ?? (() => {});
  return { hidden, setHidden, toggle: () => setHidden(!hidden) };
}

/**
 * The text to show for a value: the value, or the mask while values are
 * hidden. For places that take a string, such as a chart's tooltip, an
 * aria-label or the document title.
 */
export function useMasked(value: string, options: { hidden?: boolean } = {}) {
  const { hidden } = usePrivacy();
  return (options.hidden ?? hidden) ? maskText : value;
}

export interface MaskedProps {
  /** The value. It is not rendered at all while hidden. */
  children: ReactNode;
  /** Hides or shows this one value, whatever the provider says. */
  hidden?: boolean;
  /**
   * What a screen reader says for the hidden value.
   * @default "Hidden"
   */
  label?: string;
  /** Replaces the dots, such as with a shorter mask in a tight cell. */
  mask?: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

/**
 * A sensitive value, such as an amount or an account number, that hides
 * when the PrivacyProvider says so. Hidden, it shows six dots in the
 * secondary text color, whatever the value's length, sign or tone, and a
 * screen reader says "Hidden".
 */
export function Masked({
  children,
  hidden: own,
  label = "Hidden",
  mask = maskText,
  xstyle,
}: MaskedProps) {
  const { hidden: everywhere } = usePrivacy();
  if (!(own ?? everywhere)) {
    return <>{children}</>;
  }
  return (
    <span
      role="img"
      aria-label={label}
      data-masked=""
      {...stylex.props(s.mask, xstyle)}
    >
      {mask}
    </span>
  );
}

// The button half of IconButtonProps: the toggle acts in place, so it takes
// neither `href` nor `renderLink`.
export type PrivacyToggleProps = Omit<
  Extract<IconButtonProps, { href?: never }>,
  "label" | "icon" | "onClick" | "aria-pressed" | "href" | "renderLink"
> & {
  /**
   * The button's name.
   * @default "Hide values"
   */
  label?: string;
  /** Shown in the tooltip, such as the provider's shortcut. */
  shortcut?: string;
};

/**
 * Hides and shows every Masked value: an eye that is pressed while values
 * are hidden. Its name stays the same, and its pressed state says which.
 */
export function PrivacyToggle({
  label = "Hide values",
  shortcut,
  ...props
}: PrivacyToggleProps) {
  const { hidden, toggle } = usePrivacy();
  return (
    <Tooltip
      content={hidden ? "Show values" : "Hide values"}
      {...(shortcut ? { shortcut: formatShortcut(shortcut) } : {})}
    >
      <IconButton
        {...props}
        label={label}
        icon={hidden ? iconEyeOff : iconEye}
        aria-pressed={hidden}
        onClick={toggle}
      />
    </Tooltip>
  );
}

const s = stylex.create({
  mask: {
    color: color.textSecondary,
    letterSpacing: "0.08em",
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
    userSelect: "none",
  },
});
