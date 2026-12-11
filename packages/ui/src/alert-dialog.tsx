"use client";

import { AlertDialog as BaseAlertDialog } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import { Button } from "./button.tsx";
import { useKeepClear } from "./clearance.ts";
import { overlay } from "./overlay.ts";
import { offstage } from "./popup.ts";
import { usePortalContainer } from "./theme-scope.tsx";
import { useControlled } from "./use-controlled.ts";

type RootProps = ComponentProps<typeof BaseAlertDialog.Root>;

export interface AlertDialogProps extends Pick<
  RootProps,
  "onOpenChangeComplete" | "actionsRef"
> {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The element that opens the dialog, usually a Button. */
  trigger?: ReactElement;
  /** A question that names the action: "Delete Atlas migration?" */
  title: ReactNode;
  /** What happens if they go ahead, and whether it can be undone. */
  description: ReactNode;
  /** The confirm button's label: a verb for the action, such as "Delete". */
  confirmLabel: string;
  /** @default "Cancel" */
  cancelLabel?: string;
  /**
   * `danger` for an action that destroys or cannot be undone.
   * @default "default"
   */
  tone?: "default" | "danger";
  /**
   * Runs the action. Return a promise to keep the dialog open with the
   * confirm button loading until it settles; a rejection keeps it open.
   */
  onConfirm?: () => void | Promise<void>;
  children?: ReactNode;
}

const look = (state: BaseAlertDialog.Popup.State) =>
  stylex.props(
    overlay.dialog,
    s.width,
    state.nestedDialogOpen && overlay.dialogBehind,
    offstage(state.transitionStatus) && overlay.dialogHidden,
  );

/**
 * Asks before an action the user may regret. It does not close on a click
 * outside, and focus starts on Cancel, so a stray Enter does nothing harmful.
 */
export function AlertDialog({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  trigger,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "default",
  onConfirm,
  children,
  ...root
}: AlertDialogProps) {
  const container = usePortalContainer();
  const { popupRef, footerRef } = useKeepClear("centered");
  const [open, setOpen] = useControlled(openProp, defaultOpen);
  const [busy, setBusy] = useState(false);

  const change = (next: boolean) => {
    if (busy && !next) {
      return;
    }
    setOpen(next);
    onOpenChange?.(next);
  };

  const confirm = async () => {
    const result = onConfirm?.();
    if (result instanceof Promise) {
      setBusy(true);
      try {
        await result;
      } catch {
        setBusy(false);
        return;
      }
      setBusy(false);
    }
    change(false);
  };

  return (
    <BaseAlertDialog.Root {...root} open={open} onOpenChange={change}>
      {trigger !== undefined && <BaseAlertDialog.Trigger render={trigger} />}
      <BaseAlertDialog.Portal {...(container ? { container } : {})}>
        <BaseAlertDialog.Backdrop
          className={(state) =>
            stylex.props(
              overlay.backdrop,
              offstage(state.transitionStatus) && overlay.backdropHidden,
            ).className
          }
        />
        <BaseAlertDialog.Popup
          ref={popupRef}
          className={(state) => look(state).className}
          style={(state) => look(state).style}
        >
          <div {...stylex.props(overlay.header)}>
            <div {...stylex.props(overlay.heading)}>
              <BaseAlertDialog.Title {...stylex.props(overlay.title)}>
                {title}
              </BaseAlertDialog.Title>
              <BaseAlertDialog.Description
                {...stylex.props(overlay.description)}
              >
                {description}
              </BaseAlertDialog.Description>
            </div>
          </div>
          {children != null && (
            <div {...stylex.props(overlay.body)}>{children}</div>
          )}
          <div
            ref={footerRef}
            {...stylex.props(
              overlay.footer,
              children == null && overlay.footerAlone,
            )}
          >
            <BaseAlertDialog.Close
              disabled={busy}
              render={<Button variant="secondary">{cancelLabel}</Button>}
            />
            <Button
              variant={tone === "danger" ? "danger" : "primary"}
              loading={busy}
              onClick={confirm}
            >
              {confirmLabel}
            </Button>
          </div>
        </BaseAlertDialog.Popup>
      </BaseAlertDialog.Portal>
    </BaseAlertDialog.Root>
  );
}

const s = stylex.create({ width: { maxWidth: 420 } });
