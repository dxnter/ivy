"use client";

import { Field as BaseField } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { color, text } from "./tokens.stylex.ts";

/** A native constraint a control can fail, as named by `ValidityState`. */
export type Constraint =
  | "valueMissing"
  | "typeMismatch"
  | "patternMismatch"
  | "tooShort"
  | "tooLong"
  | "rangeUnderflow"
  | "rangeOverflow"
  | "stepMismatch"
  | "badInput";

const constraints: ReadonlyArray<Constraint> = [
  "valueMissing",
  "badInput",
  "typeMismatch",
  "patternMismatch",
  "tooShort",
  "tooLong",
  "rangeUnderflow",
  "rangeOverflow",
  "stepMismatch",
];

export interface FieldProps {
  label: ReactNode;
  /** Help that stays visible: format, limits, what the value is used for. */
  description?: ReactNode;
  /**
   * An error from the app's own validation. Without one, a failed native
   * constraint such as `required` shows its message from `messages`, or the
   * browser's, once Base UI validates it (inside a `Form`).
   */
  error?: ReactNode;
  /**
   * What to say when a native constraint fails, in place of the browser's
   * wording: `{ valueMissing: "Enter a project name." }`. A constraint left
   * out falls back to the browser's message. An error a `Form` holds for the
   * field, such as one from the server, still shows as given.
   */
  messages?: Partial<Record<Constraint, ReactNode>>;
  disabled?: boolean;
  /** Identifies the field when its form is submitted. */
  name?: string;
  /** The control: an `Input`, or any Base UI control. */
  children: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

/** A label, a control, and the help and error text that belong to it. */
export function Field({
  label,
  description,
  error,
  messages,
  disabled = false,
  name,
  children,
  xstyle,
}: FieldProps) {
  const invalid = error != null && error !== false;
  return (
    <BaseField.Root
      {...(name === undefined ? {} : { name })}
      disabled={disabled}
      {...(invalid ? { invalid: true } : {})}
      {...stylex.props(s.root, xstyle)}
    >
      <BaseField.Label {...stylex.props(s.label, disabled && s.muted)}>
        {label}
      </BaseField.Label>
      {children}
      {description != null && (
        <BaseField.Description {...stylex.props(s.description)}>
          {description}
        </BaseField.Description>
      )}
      {invalid ? (
        <BaseField.Error match {...stylex.props(s.error)}>
          {error}
        </BaseField.Error>
      ) : (
        <BaseField.Error
          {...stylex.props(s.error)}
          // Base UI's own message is the Form's error for this field, such as
          // one from the server, or else the browser's. A message from
          // `messages` takes the place of the browser's for its constraint.
          {...(messages
            ? {
                render: (props) => (
                  <div {...props}>
                    <BaseField.Validity>
                      {({ validity }) => {
                        const failed = constraints.find(
                          (constraint) =>
                            validity[constraint] &&
                            messages[constraint] != null,
                        );
                        return failed ? messages[failed] : props.children;
                      }}
                    </BaseField.Validity>
                  </div>
                ),
              }
            : {})}
        />
      )}
    </BaseField.Root>
  );
}

const s = stylex.create({
  root: { display: "flex", flexDirection: "column", gap: 6, minWidth: 0 },
  label: {
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    fontWeight: 500,
    color: color.textPrimary,
  },
  muted: { color: color.textDisabled },
  description: {
    margin: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
  error: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.dangerText,
  },
});
