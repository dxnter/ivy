"use client";

import { useCallback, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { AlertDialog } from "./alert-dialog.tsx";
import { Callout } from "./callout.tsx";

export interface ConfirmOptions {
  /** A question that names the action and its object: "Sign out Den TV?" */
  title: ReactNode;
  /** What happens if they go ahead, and whether it can be undone. */
  description: ReactNode;
  /** A verb for the action: "Sign out", "Remove". */
  confirmLabel: string;
  /** @default "Cancel" */
  cancelLabel?: string;
  /**
   * `danger` for an action that destroys or cannot be undone.
   * @default "default"
   */
  tone?: "default" | "danger";
  /**
   * Text the person types before the action is allowed, such as the name of
   * what is deleted: "Northwind launch". The confirm button stays disabled
   * until the field holds exactly this text. Case counts; spaces around it
   * do not. Enter in the field confirms once it matches.
   */
  confirmText?: string;
  /**
   * Runs the action. A promise keeps the dialog open with its button busy
   * until it settles; a rejection keeps it open and shows why under the
   * description, so the person can try again or cancel.
   */
  onConfirm?: () => void | Promise<void>;
  /** Words for a rejection. Defaults to an Error's message. */
  errorMessage?: (error: unknown) => ReactNode;
}

/**
 * Opens the confirmation and resolves once it closes: true when the action
 * ran, false when the person canceled.
 */
export type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const defaultMessage = (error: unknown): ReactNode =>
  error instanceof Error && error.message
    ? error.message
    : "Something went wrong. Try again.";

/**
 * Asks before a destructive action, from wherever the action is chosen: a
 * menu item, a sheet's button, a row's swipe. One `AlertDialog` serves every
 * action on the page, so a page with five ways to sign something out keeps
 * one dialog, not five, and no state for which one is open.
 *
 *     const [confirm, confirmation] = useConfirm();
 *     <MenuItem onClick={() => confirm({ title, description,
 *       confirmLabel: "Remove", tone: "danger", onConfirm: remove })} />
 *     {confirmation}
 *
 * Render `confirmation` once, anywhere in the page.
 */
export function useConfirm(): [Confirm, ReactElement] {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<ReactNode>(null);
  const settle = useRef<((confirmed: boolean) => void) | null>(null);
  const confirmed = useRef(false);

  const confirm = useCallback<Confirm>((next) => {
    settle.current?.(false);
    confirmed.current = false;
    setOptions(next);
    setError(null);
    setOpen(true);
    return new Promise<boolean>((resolve) => {
      settle.current = resolve;
    });
  }, []);

  const run = async () => {
    setError(null);
    try {
      await options?.onConfirm?.();
    } catch (error_) {
      setError((options?.errorMessage ?? defaultMessage)(error_));
      throw error_;
    }
    confirmed.current = true;
  };

  const dialog = (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          return;
        }
        settle.current?.(confirmed.current);
        settle.current = null;
      }}
      // The words stay while the dialog fades out, so it does not empty
      // itself on the way.
      title={options?.title ?? ""}
      description={options?.description ?? ""}
      confirmLabel={options?.confirmLabel ?? "Confirm"}
      {...(options?.cancelLabel === undefined
        ? {}
        : { cancelLabel: options.cancelLabel })}
      tone={options?.tone ?? "default"}
      {...(options?.confirmText === undefined
        ? {}
        : { confirmText: options.confirmText })}
      onConfirm={run}
    >
      {error != null ? (
        <Callout tone="danger" size="sm" role="alert">
          {error}
        </Callout>
      ) : null}
    </AlertDialog>
  );

  return [confirm, dialog];
}
