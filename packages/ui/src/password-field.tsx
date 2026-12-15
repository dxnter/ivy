"use client";

import * as stylex from "@stylexjs/stylex";
import { useEffect, useId, useState } from "react";

import { controlButton, controlButtonInset } from "./control.ts";
import {
  iconCircle,
  iconCircleCheck,
  iconEye,
  iconEyeOff,
} from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import { Input } from "./input.tsx";
import type { InputProps } from "./input.tsx";
import { color, text } from "./tokens.stylex.ts";
import { useControlled } from "./use-controlled.ts";
import { visuallyHidden } from "./visually-hidden.ts";

/** One requirement a new password is checked against as it is typed. */
export interface PasswordRule {
  /** What the rule asks for, such as "At least 12 characters". */
  label: string;
  /** Whether the password meets it. */
  test: (value: string) => boolean;
}

export interface PasswordFieldProps extends Omit<
  InputProps,
  | "type"
  | "trailing"
  | "autoComplete"
  | "value"
  | "defaultValue"
  | "onValueChange"
> {
  /** The password. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /**
   * `current` for signing in, `new` for choosing a password. Sets the
   * field's `autocomplete` to `current-password` or `new-password`, so a
   * password manager fills in a saved password or offers a new one.
   * @default "current"
   */
  purpose?: "new" | "current";
  /**
   * Requirements listed under the field, each ticked off as the password
   * meets it. The field is described by the list, and a change is read out
   * once typing pauses.
   */
  rules?: ReadonlyArray<PasswordRule>;
}

// How long typing pauses before a change in the rules is read out.
const settle = 1000;

/**
 * A password input with a button that shows or hides what was typed, and
 * an optional list of requirements that tick off as they are met. Put it
 * inside a `Field` for its label, description and error.
 */
export function PasswordField({
  value,
  defaultValue = "",
  onValueChange,
  purpose = "current",
  rules,
  size = "md",
  disabled,
  "aria-describedby": describedBy,
  ...props
}: PasswordFieldProps) {
  const [password, setPassword] = useControlled(value, defaultValue);
  const [shown, setShown] = useState(false);
  const rulesId = useId();
  const met = (rules ?? []).map((rule) => rule.test(password));
  const spoken = useSettledChanges(
    (rules ?? []).map((rule) => rule.label),
    met,
  );

  const field = (
    <Input
      {...props}
      type={shown ? "text" : "password"}
      autoComplete={purpose === "new" ? "new-password" : "current-password"}
      // Shown, the password is still not words to correct or capitalize.
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      size={size}
      {...(disabled === undefined ? {} : { disabled })}
      {...(rules === undefined && describedBy === undefined
        ? {}
        : {
            "aria-describedby": [describedBy, rules && rulesId]
              .filter(Boolean)
              .join(" "),
          })}
      value={password}
      onValueChange={(next) => {
        setPassword(next);
        onValueChange?.(next);
      }}
      trailing={(state) => (
        <span {...stylex.props(controlButtonInset[size])}>
          <button
            type="button"
            // Its name stays the same, and its pressed state says whether
            // the password shows, as PrivacyToggle does.
            aria-label="Show password"
            aria-pressed={shown}
            disabled={state.disabled}
            // Keeps focus, and a phone's keyboard, in the field.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setShown((current) => !current)}
            {...stylex.props(
              controlButton.base,
              size === "sm" && controlButton.sm,
              state.disabled && s.buttonDisabled,
            )}
          >
            <Icon icon={shown ? iconEye : iconEyeOff} />
          </button>
        </span>
      )}
    />
  );

  if (rules === undefined) {
    return field;
  }
  return (
    <div {...stylex.props(s.root)}>
      {field}
      <ul id={rulesId} {...stylex.props(s.rules)}>
        {rules.map((rule, index) => {
          const done = met[index] === true;
          return (
            <li key={rule.label} {...stylex.props(s.rule, done && s.ruleMet)}>
              <Icon
                icon={done ? iconCircleCheck : iconCircle}
                size="sm"
                xstyle={[s.glyph, done && s.glyphMet]}
              />
              <span>
                {rule.label}
                <span {...stylex.props(visuallyHidden.text)}>
                  {done ? ", met" : ", not met"}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <span role="status" {...stylex.props(visuallyHidden.text)}>
        {spoken}
      </span>
    </div>
  );
}

/**
 * What changed in the rules since they were last read out, once `met` has
 * held still for a moment: a rule met or no longer met, or all of them met.
 * A change undone before typing pauses is never read.
 */
function useSettledChanges(
  labels: ReadonlyArray<string>,
  met: ReadonlyArray<boolean>,
) {
  const [heard, setHeard] = useState(met);
  const [spoken, setSpoken] = useState("");
  const key = met.map(Number).join("");
  const heardKey = heard.map(Number).join("");
  const names = labels.join("\n");
  useEffect(() => {
    if (key === heardKey) {
      return;
    }
    const timer = setTimeout(() => {
      const now = key.split("").map((bit) => bit === "1");
      const was = heardKey.split("").map((bit) => bit === "1");
      const changes = names
        .split("\n")
        .flatMap((label, index) =>
          now[index] === was[index]
            ? []
            : [`${label}: ${now[index] ? "met" : "not met"}.`],
        );
      setSpoken(
        now.length > 0 && now.every(Boolean)
          ? "All requirements met."
          : changes.join(" "),
      );
      setHeard(now);
    }, settle);
    return () => clearTimeout(timer);
  }, [key, heardKey, names]);
  return spoken;
}

const s = stylex.create({
  root: { display: "flex", flexDirection: "column", gap: 8, minWidth: 0 },
  buttonDisabled: {
    backgroundColor: "transparent",
    color: color.textDisabled,
    cursor: "not-allowed",
  },
  rules: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  rule: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
  ruleMet: { color: color.textSecondary },
  glyph: { flexShrink: 0, color: color.textMuted },
  glyphMet: { color: color.successText },
});
