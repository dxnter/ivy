"use client";

import { AlertDialog as BaseAlertDialog } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import { Button } from "./button.tsx";
import { useKeepClear } from "./clearance.ts";
import { Field } from "./field.tsx";
import { Input } from "./input.tsx";
import { overlay } from "./overlay.ts";
import { offstage } from "./popup.ts";
import { usePortalContainer } from "./theme-scope.tsx";
import { OutsideToolbar } from "./toolbar.tsx";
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
   * Text the person types before the action is allowed, such as the name of
   * what is deleted. The dialog shows a field labeled Type “…” to confirm,
   * focused on open, and the confirm button stays disabled until the field
   * holds exactly this text. Case counts; spaces around it do not. Enter in
   * the field confirms once it matches.
   */
  confirmText?: string;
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
 * With `confirmText`, focus starts on the field the text is typed into.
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
  confirmText,
  onConfirm,
  children,
  onOpenChangeComplete,
  ...root
}: AlertDialogProps) {
  const container = usePortalContainer();
  const { popupRef, footerRef } = useKeepClear("centered");
  const [open, setOpen] = useControlled(openProp, defaultOpen);
  const [busy, setBusy] = useState(false);
  const [typed, setTyped] = useState("");
  const allowed =
    confirmText === undefined || typed.trim() === confirmText.trim();

  const change = (next: boolean) => {
    if (busy && !next) {
      return;
    }
    setOpen(next);
    onOpenChange?.(next);
  };

  const confirm = async () => {
    if (!allowed) {
      return;
    }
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
    <BaseAlertDialog.Root
      {...root}
      open={open}
      onOpenChange={change}
      onOpenChangeComplete={(next) => {
        // The typed text stays while the dialog fades out, and is gone the
        // next time it opens.
        if (!next) {
          setTyped("");
        }
        onOpenChangeComplete?.(next);
      }}
    >
      {trigger !== undefined && <BaseAlertDialog.Trigger render={trigger} />}
      <OutsideToolbar>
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
            {(children != null || confirmText !== undefined) && (
              <div {...stylex.props(overlay.body, s.body)}>
                {confirmText !== undefined && (
                  <Field label={`Type “${confirmText}” to confirm`}>
                    <Input
                      value={typed}
                      onValueChange={setTyped}
                      autoComplete="off"
                      autoCapitalize="off"
                      autoCorrect="off"
                      spellCheck={false}
                      onKeyDown={(event) => {
                        if (
                          event.key === "Enter" &&
                          !event.nativeEvent.isComposing &&
                          allowed &&
                          !busy
                        ) {
                          event.preventDefault();
                          void confirm();
                        }
                      }}
                    />
                  </Field>
                )}
                {children}
              </div>
            )}
            <div
              ref={footerRef}
              {...stylex.props(
                overlay.footer,
                children == null &&
                  confirmText === undefined &&
                  overlay.footerAlone,
              )}
            >
              <BaseAlertDialog.Close
                disabled={busy}
                render={<Button variant="secondary">{cancelLabel}</Button>}
              />
              <Button
                variant={tone === "danger" ? "danger" : "primary"}
                loading={busy}
                disabled={!allowed}
                onClick={confirm}
              >
                {confirmLabel}
              </Button>
            </div>
          </BaseAlertDialog.Popup>
        </BaseAlertDialog.Portal>
      </OutsideToolbar>
    </BaseAlertDialog.Root>
  );
}

const s = stylex.create({
  width: { maxWidth: 420 },
  body: { display: "flex", flexDirection: "column", gap: 12 },
});
