"use client";

import { useEffect, useEffectEvent } from "react";

// Keyboard shortcuts written once for every platform: "$mod+K" is Command+K
// on a Mac and Control+K elsewhere. Keys are joined with "+"; the last is
// the key itself, by its `KeyboardEvent.key` name ("K", "Enter", "/").

const modifiers = ["$mod", "ctrl", "meta", "alt", "shift"] as const;

interface Parsed {
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
  key: string;
}

// Apple's platforms as navigator names them: "macOS" and "iOS" from
// userAgentData, "MacIntel", "iPhone" and "iPad" from platform, and
// "Mac OS X" in a user agent.
const applePattern = "mac|iphone|ipad|ipod|^ios$";

/** Whether this is an Apple platform, where $mod is Command. Reads
 * `navigator`: false on a server. */
export function isApplePlatform(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  const hints = (
    navigator as Navigator & { userAgentData?: { platform?: string } }
  ).userAgentData;
  return new RegExp(applePattern, "i").test(
    hints?.platform || navigator.platform || navigator.userAgent,
  );
}

/**
 * A script for the page's head that marks the document with what only the
 * browser knows, before it paints. `data-ivy-platform` is `"apple"` on Apple
 * devices and `"other"` elsewhere: ShortcutKeys reads it, so a page rendered
 * on a server shows ⌘ or Ctrl from its first frame and never swaps one for
 * the other. `data-ivy-share` is set where the browser can open a share
 * sheet: CopyField reads it, so its Share button is there from the first
 * frame or not at all. Render it inline, as `<script
 * dangerouslySetInnerHTML={{ __html: platformScript }} />`, before the body.
 */
export const platformScript = `try{var n=navigator,d=document.documentElement,p=(n.userAgentData&&n.userAgentData.platform)||n.platform||n.userAgent;d.setAttribute("data-ivy-platform",/${applePattern}/i.test(p)?"apple":"other");if(typeof n.share=="function")d.setAttribute("data-ivy-share","")}catch(e){}`;

function parse(shortcut: string, apple = isApplePlatform()): Parsed {
  const parts = shortcut.split("+").map((part) => part.trim());
  const key = parts.pop() ?? "";
  const has = (name: (typeof modifiers)[number]) =>
    parts.some((part) => part.toLowerCase() === name.toLowerCase());
  return {
    ctrl: has("ctrl") || (!apple && has("$mod")),
    meta: has("meta") || (apple && has("$mod")),
    alt: has("alt"),
    shift: has("shift"),
    key,
  };
}

/** Whether a key press is the shortcut. */
export function matchShortcut(
  event: Pick<
    KeyboardEvent,
    "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey"
  >,
  shortcut: string,
): boolean {
  const want = parse(shortcut);
  if (
    event.ctrlKey !== want.ctrl ||
    event.metaKey !== want.meta ||
    event.altKey !== want.alt
  ) {
    return false;
  }
  const key = want.key.toLowerCase();
  // Shift changes some keys' names ("/" becomes "?"); a letter or digit is
  // read by its position, which Option on a Mac does not change.
  if (/^[a-z0-9]$/.test(key)) {
    if (event.shiftKey !== want.shift) {
      return false;
    }
    const code = /^[a-z]$/.test(key)
      ? `Key${key.toUpperCase()}`
      : `Digit${key}`;
    return event.code === code || event.key.toLowerCase() === key;
  }
  if (want.shift && !event.shiftKey) {
    return false;
  }
  return event.key.toLowerCase() === key;
}

const appleSymbols: ReadonlyMap<string, string> = new Map([
  ["$mod", "⌘"],
  ["meta", "⌘"],
  ["ctrl", "⌃"],
  ["alt", "⌥"],
  ["shift", "⇧"],
]);

const otherNames: ReadonlyMap<string, string> = new Map([
  ["$mod", "Ctrl"],
  ["meta", "Win"],
  ["ctrl", "Ctrl"],
  ["alt", "Alt"],
  ["shift", "Shift"],
]);

const keyNames: ReadonlyMap<string, string> = new Map([
  ["enter", "↵"],
  ["escape", "Esc"],
  ["arrowup", "↑"],
  ["arrowdown", "↓"],
  ["arrowleft", "←"],
  ["arrowright", "→"],
  ["backspace", "⌫"],
  [" ", "Space"],
]);

/**
 * The keys of a shortcut as this platform writes them, one entry per key:
 * `["⌘", "K"]` on a Mac, `["Ctrl", "K"]` elsewhere. Render each in a Kbd.
 * Without `apple` it asks `navigator`, which a server cannot: for keys in a
 * page rendered on a server, use ShortcutKeys, which never changes them.
 */
export function formatShortcut(
  shortcut: string,
  apple = isApplePlatform(),
): Array<string> {
  const parts = shortcut.split("+").map((part) => part.trim());
  const key = parts.pop() ?? "";
  const names = apple ? appleSymbols : otherNames;
  return [
    ...parts.map(
      (part) =>
        names.get(
          part.toLowerCase() === "$mod" ? "$mod" : part.toLowerCase(),
        ) ?? part,
    ),
    keyNames.get(key.toLowerCase()) ??
      (key.length === 1 ? key.toUpperCase() : key),
  ];
}

/**
 * The shortcut in words, for `aria-keyshortcuts`: "Meta+K" or "Control+K".
 * Without `apple` it asks `navigator`, as formatShortcut does.
 */
export function ariaShortcut(
  shortcut: string,
  apple = isApplePlatform(),
): string {
  const want = parse(shortcut, apple);
  return [
    want.ctrl && "Control",
    want.meta && "Meta",
    want.alt && "Alt",
    want.shift && "Shift",
    want.key.length === 1 ? want.key.toUpperCase() : want.key,
  ]
    .filter(Boolean)
    .join("+");
}

function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return (
    target.isContentEditable ||
    target.closest("input, textarea, select, [contenteditable]") !== null
  );
}

export interface ShortcutOptions {
  enabled?: boolean;
  /**
   * Also fires while a text field has focus. Defaults to true for a
   * shortcut with Command, Control or Alt, which typing never produces.
   */
  inInputs?: boolean;
}

/**
 * Calls `handler` when the shortcut is pressed anywhere on the page. A
 * shortcut without a modifier, such as "/", waits until no text field has
 * focus, so it never takes a key someone meant to type.
 */
export function useShortcut(
  shortcut: string | null | undefined,
  handler: (event: KeyboardEvent) => void,
  { enabled = true, inInputs }: ShortcutOptions = {},
): void {
  const handle = useEffectEvent((event: KeyboardEvent) => handler(event));
  useEffect(() => {
    if (!enabled || !shortcut) {
      return;
    }
    const parsed = parse(shortcut);
    const allowTyping = inInputs ?? (parsed.ctrl || parsed.meta || parsed.alt);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.defaultPrevented) {
        return;
      }
      if (!allowTyping && typing(event.target)) {
        return;
      }
      if (!matchShortcut(event, shortcut)) {
        return;
      }
      event.preventDefault();
      handle(event);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [shortcut, enabled, inInputs]);
}
