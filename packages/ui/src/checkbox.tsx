"use client";

import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import { Field as BaseField } from "@base-ui/react/field";
import * as stylex from "@stylexjs/stylex";
import type { ComponentProps, ReactNode } from "react";
import { choice } from "./choice.ts";
import { focus } from "./focus.ts";
import { Icon } from "./icon.tsx";
import { iconCheck, iconMinus } from "./icon-set.ts";
import { color } from "./tokens.stylex.ts";

export interface CheckboxProps
  extends Omit<
    ComponentProps<typeof BaseCheckbox.Root>,
    "className" | "style" | "render" | "nativeButton" | "children"
  > {
  label: ReactNode;
  description?: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

/**
 * A checkbox with its own label. It is a complete field: put it straight in a
 * form or a stack, not inside `Field`.
 */
export function Checkbox({
  label,
  description,
  disabled = false,
  name,
  xstyle,
  ...props
}: CheckboxProps) {
  return (
    <BaseField.Root
      {...(name === undefined ? {} : { name })}
      disabled={disabled}
      {...stylex.props(choice.root, xstyle)}
    >
      <BaseField.Label
        {...stylex.props(choice.label, disabled && choice.labelDisabled)}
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
    </BaseField.Root>
  );
}

type BoxProps = Omit<
  ComponentProps<typeof BaseCheckbox.Root>,
  "className" | "style" | "render" | "nativeButton" | "children"
>;

/**
 * The box alone, with no label or field around it, for places that label it
 * another way: a table row's selection, named with `aria-label`.
 */
export function CheckboxBox(props: BoxProps) {
  const box = (state: BaseCheckbox.Root.State) =>
    stylex.props(
      s.box,
      (state.checked || state.indeterminate) && s.on,
      state.disabled && s.disabled,
      state.disabled && (state.checked || state.indeterminate) && s.disabledOn,
      focus.ring,
    );
  return (
    <BaseCheckbox.Root
      {...props}
      className={(state) => box(state).className}
      style={(state) => box(state).style}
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

const s = stylex.create({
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
  disabledOn: { color: color.textDisabled },
  indicator: { display: "grid", placeItems: "center", width: 12, height: 12 },
});
