"use client";

import * as stylex from "@stylexjs/stylex";
import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";

import { IconButton } from "./button.tsx";
import type { ControlSize } from "./control.ts";
import { iconCheck, iconPencil, iconX } from "./icon-set.ts";
import { Input } from "./input.tsx";
import { color, text } from "./tokens.stylex.ts";
import { useControlled } from "./use-controlled.ts";

export interface InlineEditProps {
  /** The text as it is saved now. */
  value: string;
  /**
   * Saves the new text, trimmed. Return a promise to keep the field busy
   * until it settles; a rejection keeps it open, showing the error's message.
   * Not called when the text is unchanged.
   */
  onSave: (value: string) => void | Promise<void>;
  /** Names the field while editing: "Device name". */
  label: string;
  /**
   * Names the button that starts editing.
   * @default "Rename"
   */
  editLabel?: string;
  /** Whether the field is open. Leave it out to let the edit button open it. */
  editing?: boolean;
  defaultEditing?: boolean;
  onEditingChange?: (editing: boolean) => void;
  /**
   * Shows the pencil button beside the text. Turn it off when something else
   * opens the field, such as a Rename item in the row's menu.
   * @default true
   */
  editButton?: boolean;
  maxLength?: number;
  placeholder?: string;
  /** Lets the text be saved empty. Off by default: a name needs a name. */
  allowEmpty?: boolean;
  /**
   * What reads in place of the field when it is closed. Defaults to the
   * value as text; pass a heading where the text heads a section.
   */
  children?: ReactNode;
  /**
   * The field's size, matching the buttons beside it.
   * @default "md"
   */
  size?: ControlSize;
  /** @default "Save" */
  saveLabel?: string;
  /** @default "Cancel" */
  cancelLabel?: string;
  /** Words for a rejection. Defaults to an Error's message. */
  errorMessage?: (error: unknown) => ReactNode;
  xstyle?: stylex.StyleXStyles;
}

const defaultMessage = (error: unknown): ReactNode =>
  error instanceof Error && error.message
    ? error.message
    : "Could not save. Try again.";

/**
 * Text that is edited where it is read, such as a device's name in its row:
 * the pencil opens a field in its place, Enter or the check saves, Escape or
 * the cross puts it back. While a save runs the field holds still; if it
 * fails the field stays open with the reason under it. Focus returns to the
 * pencil when the field closes.
 */
export function InlineEdit({
  value,
  onSave,
  label,
  editLabel = "Rename",
  editing: editingProp,
  defaultEditing = false,
  onEditingChange,
  editButton = true,
  maxLength,
  placeholder,
  allowEmpty = false,
  children,
  size = "md",
  saveLabel = "Save",
  cancelLabel = "Cancel",
  errorMessage = defaultMessage,
  xstyle,
}: InlineEditProps) {
  const [editing, setEditing] = useControlled(editingProp, defaultEditing);
  const [draft, setDraft] = useState(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ReactNode>(null);
  const input = useRef<HTMLInputElement>(null);
  const pencil = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(editing);
  const errorId = useId();

  // Opening starts from the saved text, all of it selected to type over;
  // closing hands focus back to the pencil, where the edit began.
  useEffect(() => {
    if (editing && !wasEditing.current) {
      setDraft(value);
      setError(null);
      input.current?.focus();
      input.current?.select();
    }
    if (!editing && wasEditing.current) {
      pencil.current?.focus();
    }
    wasEditing.current = editing;
  }, [editing, value]);

  const change = (next: boolean) => {
    setEditing(next);
    onEditingChange?.(next);
  };

  const trimmed = draft.trim();
  const blocked = !allowEmpty && trimmed === "";

  const save = async () => {
    if (busy || blocked) {
      return;
    }
    if (trimmed === value) {
      return change(false);
    }
    try {
      const result = onSave(trimmed);
      if (result instanceof Promise) {
        setBusy(true);
        await result;
        setBusy(false);
      }
    } catch (error_) {
      setBusy(false);
      setError(errorMessage(error_));
      input.current?.focus();
      return;
    }
    change(false);
  };

  const keys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      void save();
    }
    if (event.key === "Escape" && !busy) {
      // The field's Escape, not the sheet's or the dialog's around it.
      event.preventDefault();
      event.stopPropagation();
      change(false);
    }
  };

  if (!editing) {
    return (
      <span {...stylex.props(s.view, xstyle)}>
        <span {...stylex.props(s.text)}>{children ?? value}</span>
        {editButton && (
          <IconButton
            ref={pencil}
            label={editLabel}
            icon={iconPencil}
            size="sm"
            onClick={() => change(true)}
            xstyle={s.pencil}
          />
        )}
      </span>
    );
  }

  return (
    <span {...stylex.props(s.edit, xstyle)}>
      <span {...stylex.props(s.row)}>
        <Input
          ref={input}
          aria-label={label}
          value={draft}
          onValueChange={(next) => {
            setDraft(next);
            setError(null);
          }}
          onKeyDown={keys}
          readOnly={busy}
          size={size}
          autoComplete="off"
          enterKeyHint="done"
          {...(maxLength === undefined ? {} : { maxLength })}
          {...(placeholder === undefined ? {} : { placeholder })}
          {...(error == null
            ? {}
            : { "aria-invalid": true, "aria-describedby": errorId })}
          xstyle={[s.input, error != null && s.invalid]}
        />
        <IconButton
          label={saveLabel}
          icon={iconCheck}
          variant="primary"
          size={size}
          loading={busy}
          disabled={blocked}
          onClick={() => void save()}
        />
        <IconButton
          label={cancelLabel}
          icon={iconX}
          size={size}
          disabled={busy}
          onClick={() => change(false)}
        />
      </span>
      {error != null && (
        <span id={errorId} role="alert" {...stylex.props(s.error)}>
          {error}
        </span>
      )}
    </span>
  );
}

const s = stylex.create({
  view: {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    minWidth: 0,
    maxWidth: "100%",
  },
  text: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  pencil: { flexShrink: 0, color: color.textMuted },
  edit: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    width: "100%",
    minWidth: 0,
  },
  row: { display: "flex", alignItems: "center", gap: 6, minWidth: 0 },
  input: { flexGrow: 1 },
  invalid: { borderColor: color.dangerSolid },
  error: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.dangerText,
  },
});
