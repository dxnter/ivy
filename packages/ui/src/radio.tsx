"use client";

import { Field as BaseField } from "@base-ui/react/field";
import { Fieldset as BaseFieldset } from "@base-ui/react/fieldset";
import { Radio as BaseRadio } from "@base-ui/react/radio";
import { RadioGroup as BaseRadioGroup } from "@base-ui/react/radio-group";
import * as stylex from "@stylexjs/stylex";
import type { ComponentProps, ReactNode } from "react";
import { choice } from "./choice.ts";
import { focus } from "./focus.ts";
import { color, text } from "./tokens.stylex.ts";

export interface RadioGroupProps
  extends Omit<
    ComponentProps<typeof BaseRadioGroup>,
    "className" | "style" | "render" | "children"
  > {
  /** Names the group, as a fieldset legend. */
  label: ReactNode;
  description?: ReactNode;
  /** An error from the app's own validation. */
  error?: ReactNode;
  /** `Radio` options. */
  children: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

/** One choice from a short list, every option visible. */
export function RadioGroup({
  label,
  description,
  error,
  disabled = false,
  name,
  children,
  xstyle,
  ...props
}: RadioGroupProps) {
  const invalid = error != null && error !== false;
  return (
    <BaseField.Root
      {...(name === undefined ? {} : { name })}
      disabled={disabled}
      {...(invalid ? { invalid: true } : {})}
      {...stylex.props(s.root, xstyle)}
    >
      <BaseFieldset.Root
        render={<BaseRadioGroup {...props} disabled={disabled} />}
        {...stylex.props(s.fieldset)}
      >
        <BaseFieldset.Legend
          {...stylex.props(s.legend, disabled && s.legendDisabled)}
        >
          {label}
        </BaseFieldset.Legend>
        {description != null && (
          <BaseField.Description {...stylex.props(choice.description)}>
            {description}
          </BaseField.Description>
        )}
        <div {...stylex.props(s.options)}>{children}</div>
      </BaseFieldset.Root>
      {invalid ? (
        <BaseField.Error match {...stylex.props(choice.error)}>
          {error}
        </BaseField.Error>
      ) : (
        <BaseField.Error {...stylex.props(choice.error)} />
      )}
    </BaseField.Root>
  );
}

export interface RadioProps
  extends Omit<
    ComponentProps<typeof BaseRadio.Root>,
    "className" | "style" | "render" | "nativeButton" | "children"
  > {
  label: ReactNode;
  description?: ReactNode;
}

/** One option in a `RadioGroup`. */
export function Radio({ label, description, ...props }: RadioProps) {
  const row = (state: BaseField.Label.State) =>
    stylex.props(choice.label, state.disabled && choice.labelDisabled);
  const dot = (state: BaseRadio.Indicator.State) =>
    stylex.props(s.dot, state.disabled && s.dotDisabled);
  const circle = (state: BaseRadio.Root.State) =>
    stylex.props(
      s.circle,
      state.checked && s.on,
      state.disabled && s.disabled,
      focus.ring,
    );
  return (
    <BaseField.Item
      {...(props.disabled === undefined ? {} : { disabled: props.disabled })}
      {...stylex.props(choice.root)}
    >
      <BaseField.Label
        className={(state) => row(state).className}
        style={(state) => row(state).style}
      >
        <BaseRadio.Root
          {...props}
          className={(state) => circle(state).className}
          style={(state) => circle(state).style}
        >
          <BaseRadio.Indicator
            className={(state) => dot(state).className}
            style={(state) => dot(state).style}
          />
        </BaseRadio.Root>
        {label}
      </BaseField.Label>
      {description != null && (
        <span {...stylex.props(choice.description, choice.indentBox)}>
          {description}
        </span>
      )}
    </BaseField.Item>
  );
}

const s = stylex.create({
  root: { display: "flex", flexDirection: "column", gap: 6, minWidth: 0 },
  fieldset: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    margin: 0,
    padding: 0,
    borderWidth: 0,
    minWidth: 0,
  },
  legend: {
    padding: 0,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    fontWeight: 500,
    color: color.textPrimary,
  },
  legendDisabled: { color: color.textDisabled },
  options: { display: "flex", flexDirection: "column", gap: 6, marginTop: 2 },
  circle: {
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    width: 16,
    height: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeStrong,
    backgroundColor: color.surfaceCanvas,
  },
  on: { borderColor: color.accentSolid, backgroundColor: color.accentSolid },
  disabled: {
    borderColor: color.strokeSubtle,
    backgroundColor: color.surfaceSunken,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: color.accentOnSolid,
  },
  dotDisabled: { backgroundColor: color.textDisabled },
});
