"use client";

import { useEffect, useRef, useState } from "react";

import { IconButton } from "./button.tsx";
import type { ButtonAsButtonProps } from "./button.tsx";
import { iconCheck, iconCopy } from "./icon-set.ts";
import { usePrivacy } from "./privacy.tsx";
import { useToast } from "./toast.tsx";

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

/** How long a button shows that it copied before it returns to Copy. */
const copiedFor = 2000;

/**
 * A copy in progress and its outcome, shared by CopyButton and CopyField:
 * `copied` turns on only once the clipboard has the value, and turns off
 * after two seconds or when a later copy fails.
 */
export function useCopy({
  onCopied,
  onFailed,
}: {
  onCopied?: (() => void) | undefined;
  onFailed?: (() => void) | undefined;
}) {
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async (value: string | (() => string)) => {
    if (pending) {
      return;
    }
    setPending(true);
    try {
      await writeClipboard(typeof value === "function" ? value() : value);
    } catch {
      clearTimeout(timer.current);
      setCopied(false);
      onFailed?.();
      return;
    } finally {
      setPending(false);
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), copiedFor);
    onCopied?.();
  };

  return { copy, pending, copied };
}

export interface CopyButtonProps extends Omit<
  ButtonAsButtonProps,
  "children" | "icon" | "variant" | "round" | "loading" | "value" | "onCopy"
> {
  /**
   * What is copied, or a function that returns it at the moment of the
   * press, for a value that is costly to build or changes.
   */
  value: string | (() => string);
  /** The accessible name, such as "Copy link". It reads "Copied" after a copy. */
  label: string;
  /** @default "md" */
  size?: "sm" | "md" | "lg";
  /** Called after the value is on the clipboard. */
  onCopy?: () => void;
}

/**
 * An icon button that copies a value, for a table cell or a toolbar. Its
 * icon turns to a check once the clipboard has the value, then back after
 * two seconds; a copy the browser refuses raises a toast that says so.
 * Needs a `ToastProvider`.
 */
export function CopyButton({
  value,
  label,
  size = "md",
  onCopy,
  disabled = false,
  onClick,
  ...props
}: CopyButtonProps) {
  const toast = useToast();
  const { hidden } = usePrivacy();
  const { copy, pending, copied } = useCopy({
    onCopied: onCopy,
    onFailed: () => toast.add({ title: "Could not copy", tone: "danger" }),
  });
  return (
    <IconButton
      {...props}
      size={size}
      disabled={disabled || hidden}
      loading={pending}
      icon={copied ? iconCheck : iconCopy}
      label={copied ? "Copied" : label}
      onClick={(event) => {
        onClick?.(event);
        void copy(value);
      }}
    />
  );
}
