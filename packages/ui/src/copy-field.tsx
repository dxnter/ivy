"use client";

import * as stylex from "@stylexjs/stylex";
import { useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";

import { Button } from "./button.tsx";
import { useCopy } from "./copy-button.tsx";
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

const subscribeNothing = () => () => {};
const canShare = () => typeof navigator.share === "function";
// Unknown on a server and while hydrating, when the button is drawn and CSS
// shows it where platformScript marked the browser able to share.
const shareUnknown = () => null;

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
  const sharing = useSyncExternalStore(
    subscribeNothing,
    canShare,
    shareUnknown,
  );
  const { copy, pending, copied } = useCopy({
    onCopied: () => {
      setManual(false);
      if (toastOptions !== false) {
        toast.add(
          typeof toastOptions === "string"
            ? { title: toastOptions, tone: "success" }
            : { tone: "success", ...toastOptions },
        );
      }
      onCopy?.();
    },
    onFailed: () => {
      setManual(true);
      toast.add({
        title: "Could not copy",
        description: "Select the text and copy it instead.",
        tone: "danger",
      });
    },
  });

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
        {!hidden && sharing !== false && shareTitle !== undefined && (
          <span {...stylex.props(sharing === null ? s.shareMarked : s.share)}>
            <Button
              size="sm"
              variant="ghost"
              icon={iconShare}
              aria-label={`Share ${label}`}
              onClick={share}
            >
              Share
            </Button>
          </span>
        )}
        <Button
          size="sm"
          variant="ghost"
          disabled={hidden}
          loading={pending}
          icon={copied ? iconCheck : iconCopy}
          aria-label={copied ? `Copied ${label}` : `${copyLabel} ${label}`}
          onClick={() => {
            if (!hidden) {
              void copy(value);
            }
          }}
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
  share: { display: "contents" },
  // Shown where platformScript set data-ivy-share on <html>, before the
  // page painted.
  shareMarked: {
    display: { default: "none", ":where([data-ivy-share] *)": "contents" },
  },
});

const boxSizes = stylex.create({
  sm: { paddingBlock: 2, paddingInlineStart: 8, paddingInlineEnd: 2 },
  md: { paddingBlock: 4, paddingInlineStart: 12, paddingInlineEnd: 4 },
});
