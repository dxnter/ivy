"use client";

import { Field as BaseField } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { ReactNode, RefObject } from "react";

import { color, text } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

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

export interface CharacterCountProps {
  /** Counted with the same rule as the field's validation. */
  count: number;
  limit: number;
  /** Remaining characters at which to warn. Defaults to ten percent. */
  warningThreshold?: number;
}

/** A running count that only speaks when the user crosses a limit. */
export function CharacterCount({
  count,
  limit,
  warningThreshold = Math.ceil(limit / 10),
}: CharacterCountProps) {
  const left = limit - count;
  const zone =
    left < 0
      ? "over"
      : left === 0
        ? "full"
        : left <= warningThreshold
          ? "near"
          : "safe";
  const message = left < 0 ? `${Math.abs(left)} over` : `${left} left`;
  const [spoken, setSpoken] = useState({ zone, message: "" });
  if (spoken.zone !== zone) {
    setSpoken({ zone, message });
  }
  useEffect(() => {
    if (!spoken.message) {
      return;
    }
    // Clear the old crossing so returning to the field reads only the current count.
    const timer = setTimeout(
      () => setSpoken({ zone: spoken.zone, message: "" }),
      1500,
    );
    return () => clearTimeout(timer);
  }, [spoken]);
  return (
    <span
      {...stylex.props(
        s.count,
        zone === "near" && s.warning,
        zone === "over" && s.error,
      )}
    >
      {message}
      <span role="status" {...stylex.props(visuallyHidden.text)}>
        {spoken.message}
      </span>
    </span>
  );
}

const FieldActions =
  createContext<RefObject<BaseField.Root.Actions | null> | null>(null);

/**
 * Validates the surrounding Field again, for a control whose validity
 * changes without its text changing, as TagInput's does when an entry is
 * removed. Does nothing outside a Field.
 */
export function useValidateField() {
  const actions = useContext(FieldActions);
  return useCallback(() => actions?.current?.validate(), [actions]);
}

export interface FieldProps {
  label: ReactNode;
  /** Help that stays visible: format, limits, what the value is used for. */
  description?: ReactNode;
  /** At the end of the help line, usually a CharacterCount. */
  counter?: ReactNode;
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
  counter,
  error,
  messages,
  disabled = false,
  name,
  children,
  xstyle,
}: FieldProps) {
  const invalid = error != null && error !== false;
  const actions = useRef<BaseField.Root.Actions>(null);
  return (
    <BaseField.Root
      actionsRef={actions}
      {...(name === undefined ? {} : { name })}
      disabled={disabled}
      {...(invalid ? { invalid: true } : {})}
      {...stylex.props(s.root, xstyle)}
    >
      <BaseField.Label {...stylex.props(s.label, disabled && s.muted)}>
        {label}
      </BaseField.Label>
      <FieldActions value={actions}>{children}</FieldActions>
      {(description != null || counter != null) && (
        <BaseField.Description
          {...stylex.props(s.description, counter != null && s.help)}
        >
          {description}
          {counter}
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
  help: { display: "flex", alignItems: "baseline", flexWrap: "wrap", gap: 8 },
  count: {
    marginInlineStart: "auto",
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
    fontSize: text.smallSize,
    color: color.textMuted,
  },
  warning: { color: color.warningText },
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
