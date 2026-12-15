"use client";

import { Checkbox as BaseCheckbox, Field as BaseField } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import type { ComponentProps, ReactNode } from "react";

import { choice } from "./choice.ts";
import { control } from "./control.ts";
import { focus } from "./focus.ts";
import { iconCheck, iconMinus } from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import { color } from "./tokens.stylex.ts";

export interface CheckboxProps extends Omit<
  ComponentProps<typeof BaseCheckbox.Root>,
  "className" | "style" | "render" | "nativeButton" | "children"
> {
  label: ReactNode;
  description?: ReactNode;
  /** An error from the app's own validation. */
  error?: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

/**
 * A checkbox with its own label. It is a complete field: put it straight in a
 * form or a stack, not inside `Field`. It shows its `error`, or the message
 * for a failed `required` once a `Form` validates it.
 */
export function Checkbox({
  label,
  description,
  error,
  disabled = false,
  name,
  xstyle,
  ...props
}: CheckboxProps) {
  const invalid = error != null && error !== false;
  return (
    <BaseField.Root
      {...(name === undefined ? {} : { name })}
      disabled={disabled}
      {...(invalid ? { invalid: true } : {})}
      {...stylex.props(choice.root, xstyle)}
    >
      <BaseField.Label
        {...stylex.props(
          choice.label,
          props.readOnly === true && choice.labelReadOnly,
          disabled && choice.labelDisabled,
        )}
      >
        <CheckboxBox {...props} />
        {label}
      </BaseField.Label>
      {description != null && (
        <BaseField.Description
          {...stylex.props(choice.description, choice.indentBox)}
        >
          {description}
        </BaseField.Description>
      )}
      {invalid ? (
        <BaseField.Error
          match
          {...stylex.props(choice.error, choice.indentBox)}
        >
          {error}
        </BaseField.Error>
      ) : (
        <BaseField.Error {...stylex.props(choice.error, choice.indentBox)} />
      )}
    </BaseField.Root>
  );
}

type BoxProps = Omit<
  ComponentProps<typeof BaseCheckbox.Root>,
  "className" | "style" | "render" | "nativeButton" | "children"
>;

const boxStyle = (state: BaseCheckbox.Root.State) =>
  stylex.props(
    s.box,
    (state.checked || state.indeterminate) && s.on,
    // Read-only: the sunken box of every read-only control, the mark in
    // the text color, so the value reads but does not look pressable.
    state.readOnly && [control.readOnly, s.readOnlyOn],
    state.disabled && s.disabled,
    state.disabled && (state.checked || state.indeterminate) && s.disabledOn,
    focus.ring,
  );

/**
 * The box alone, with no label or field around it, for places that label it
 * another way: a table row's selection, named with `aria-label`.
 */
export function CheckboxBox(props: BoxProps) {
  return (
    <BaseCheckbox.Root
      {...props}
      className={(state) => boxStyle(state).className}
      style={(state) => boxStyle(state).style}
    >
      <BaseCheckbox.Indicator
        render={(indicatorProps, state) => (
          <span {...indicatorProps} {...stylex.props(s.indicator)}>
            {state.indeterminate ? (
              <Icon icon={iconMinus} size="xs" weight="bold" />
            ) : (
              <Icon icon={iconCheck} size="xs" weight="bold" />
            )}
          </span>
        )}
      />
    </BaseCheckbox.Root>
  );
}

/**
 * The box's look alone, for a row that is the control itself, such as a
 * tree item that carries `aria-checked`. It is hidden from assistive
 * technology and takes no focus or clicks of its own.
 */
export function CheckboxMark({
  checked,
  disabled = false,
}: {
  checked: boolean | "mixed";
  disabled?: boolean;
}) {
  const on = checked !== false;
  return (
    <span
      aria-hidden="true"
      {...stylex.props(
        s.box,
        s.mark,
        on && s.on,
        disabled && s.disabled,
        disabled && on && s.disabledOn,
      )}
    >
      {on && (
        <span {...stylex.props(s.indicator)}>
          <Icon
            icon={checked === "mixed" ? iconMinus : iconCheck}
            size="xs"
            weight="bold"
          />
        </span>
      )}
    </span>
  );
}

const s = stylex.create({
  // A span is content-box; the Base UI root, a button, is border-box.
  mark: { boxSizing: "border-box" },
  box: {
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeStrong,
    backgroundColor: color.surfaceCanvas,
  },
  on: {
    borderColor: color.accentSolid,
    backgroundColor: color.accentSolid,
    color: color.accentOnSolid,
  },
  disabled: {
    borderColor: color.strokeSubtle,
    backgroundColor: color.surfaceSunken,
  },
  readOnlyOn: { color: color.textPrimary },
  disabledOn: { color: color.textDisabled },
  indicator: { display: "grid", placeItems: "center", width: 12, height: 12 },
});
