"use client";

import * as stylex from "@stylexjs/stylex";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";

import { Button } from "./button.tsx";
import { iconCheck, iconCopy, iconShare } from "./icon-set.ts";
import { Masked, usePrivacy } from "./privacy.tsx";
import { useToast } from "./toast.tsx";
import type { ToastOptions } from "./toast.tsx";
import { color, font, radius, text } from "./tokens.stylex.ts";

export interface CopyFieldProps {
  /** What is copied: a link, a key, a code. */
  value: string;
  /**
   * What reads in the field. Defaults to the value; a link can drop its
   * `https://` here and still copy whole.
   */
  children?: ReactNode;
  /**
   * What the value is, as the buttons say it: "invite link" names them
   * "Copy invite link" and "Share invite link".
   */
  label: string;
  /** @default "Copy" */
  copyLabel?: string;
  /**
   * The toast a copy shows: its title, or its options. `false` shows none,
   * leaving the button's own "Copied" to say it worked.
   * @default "Copied"
   */
  toast?: string | ToastOptions | false;
  /**
   * Adds a Share button where the browser can share, as phones can: it opens
   * the system's share sheet with the value as a link, under this title.
   */
  shareTitle?: string;
  /** Called after the value is on the clipboard. */
  onCopy?: () => void;
  /** @default "md" */
  size?: "sm" | "md";
  xstyle?: stylex.StyleXStyles;
}

/** Writes text to the clipboard, falling back to a selection and copy. */
export async function writeClipboard(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  const area = document.createElement("textarea");
  area.value = value;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.append(area);
  const previous = document.activeElement;
  try {
    area.select();
    // oxlint-disable-next-line typescript/no-deprecated -- the fallback for browsers without the Clipboard API, which have nothing newer
    const copied = document.execCommand("copy");
    if (!copied) {
      throw new Error("Copy was refused");
    }
  } finally {
    area.remove();
    if (previous instanceof HTMLElement) {
      previous.focus({ preventScroll: true });
    }
  }
}

const subscribeNothing = () => () => {};
const canShare = () => typeof navigator.share === "function";

/**
 * A value to hand on, such as an invite link: shown in a quiet box that can
 * be selected, with a Copy button that confirms in place and with a toast.
 * Where the device can share, a Share button opens its share sheet, so a
 * phone can send the link straight to a message. Needs a `ToastProvider`.
 */
export function CopyField({
  value,
  children,
  label,
  copyLabel = "Copy",
  toast: toastOptions = "Copied",
  shareTitle,
  onCopy,
  size = "md",
  xstyle,
}: CopyFieldProps) {
  const toast = useToast();
  const { hidden } = usePrivacy();
  const [manual, setManual] = useState(false);
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sharing = useSyncExternalStore(subscribeNothing, canShare, () => false);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    if (pending || hidden) {
      return;
    }
    setPending(true);
    try {
      await writeClipboard(value);
    } catch {
      setManual(true);
      toast.add({
        title: "Could not copy",
        description: "Select the text and copy it instead.",
        tone: "danger",
      });
      return;
    } finally {
      setPending(false);
    }
    setManual(false);
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
    if (toastOptions !== false) {
      toast.add(
        typeof toastOptions === "string"
          ? { title: toastOptions, tone: "success" }
          : { tone: "success", ...toastOptions },
      );
    }
    onCopy?.();
  };

  const share = () =>
    navigator
      .share({ ...(shareTitle ? { title: shareTitle } : {}), url: value })
      // Closing the share sheet is not a failure.
      .catch(() => {});

  return (
    <div {...stylex.props(s.box, boxSizes[size], xstyle)}>
      <span {...stylex.props(s.value, manual && s.manual)}>
        <Masked>{manual ? value : (children ?? value)}</Masked>
      </span>
      <span {...stylex.props(s.actions)}>
        {!hidden && sharing && shareTitle !== undefined && (
          <Button
            size="sm"
            variant="ghost"
            icon={iconShare}
            aria-label={`Share ${label}`}
            onClick={share}
          >
            Share
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          disabled={hidden}
          loading={pending}
          icon={copied ? iconCheck : iconCopy}
          aria-label={copied ? `Copied ${label}` : `${copyLabel} ${label}`}
          onClick={() => void copy()}
        >
          <span {...stylex.props(s.labels)}>
            <span {...stylex.props(s.layer, copied && s.invisible)}>
              {copyLabel}
            </span>
            <span {...stylex.props(s.layer, !copied && s.invisible)}>
              Copied
            </span>
          </span>
        </Button>
      </span>
    </div>
  );
}

const s = stylex.create({
  box: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    minWidth: 0,
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    backgroundColor: color.surfaceSunken,
  },
  value: {
    flexGrow: 1,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontFamily: font.mono,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
    // Interface text does not select (touch.md); this is meant to be taken.
    userSelect: "text",
    WebkitUserSelect: "text",
  },
  manual: { whiteSpace: "pre-wrap", overflowWrap: "anywhere" },
  labels: { display: "grid" },
  layer: { gridArea: "1 / 1" },
  invisible: { visibility: "hidden" },
  actions: { display: "flex", flexShrink: 0, gap: 2 },
});

const boxSizes = stylex.create({
  sm: { paddingBlock: 2, paddingInlineStart: 8, paddingInlineEnd: 2 },
  md: { paddingBlock: 4, paddingInlineStart: 12, paddingInlineEnd: 4 },
});
