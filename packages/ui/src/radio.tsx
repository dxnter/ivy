"use client";

import {
  Field as BaseField,
  Fieldset as BaseFieldset,
  Radio as BaseRadio,
  RadioGroup as BaseRadioGroup,
} from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { createContext, useContext } from "react";
import type { ComponentProps, ReactNode } from "react";

import { choice } from "./choice.ts";
import { control } from "./control.ts";
import { focus } from "./focus.ts";
import { color, text } from "./tokens.stylex.ts";

export interface RadioGroupProps extends Omit<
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

// Whether the group is read-only, for its options' labels: Base UI tells
// each radio, but not the label around it.
const GroupReadOnly = createContext(false);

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
        <GroupReadOnly value={props.readOnly === true}>
          <div {...stylex.props(s.options)}>{children}</div>
        </GroupReadOnly>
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

export interface RadioProps extends Omit<
  ComponentProps<typeof BaseRadio.Root>,
  "className" | "style" | "render" | "nativeButton" | "children"
> {
  label: ReactNode;
  description?: ReactNode;
}

const rowStyle = (state: BaseField.Label.State, readOnly: boolean) =>
  stylex.props(
    choice.label,
    readOnly && choice.labelReadOnly,
    state.disabled && choice.labelDisabled,
  );

const dotStyle = (state: BaseRadio.Indicator.State) =>
  stylex.props(
    s.dot,
    state.readOnly && s.dotReadOnly,
    state.disabled && s.dotDisabled,
  );

// Read-only: the sunken box of every read-only control, the dot in the text
// color, so the choice reads but does not look pressable.
const circleStyle = (state: BaseRadio.Root.State) =>
  stylex.props(
    s.circle,
    state.checked && s.on,
    state.readOnly && control.readOnly,
    state.disabled && s.disabled,
    focus.ring,
  );

/** One option in a `RadioGroup`. */
export function Radio({ label, description, ...props }: RadioProps) {
  const readOnly = useContext(GroupReadOnly) || props.readOnly === true;
  return (
    <BaseField.Item
      {...(props.disabled === undefined ? {} : { disabled: props.disabled })}
      {...stylex.props(choice.root)}
    >
      <BaseField.Label
        className={(state) => rowStyle(state, readOnly).className}
        style={(state) => rowStyle(state, readOnly).style}
      >
        <BaseRadio.Root
          {...props}
          className={(state) => circleStyle(state).className}
          style={(state) => circleStyle(state).style}
        >
          <BaseRadio.Indicator
            className={(state) => dotStyle(state).className}
            style={(state) => dotStyle(state).style}
          />
        </BaseRadio.Root>
        {label}
      </BaseField.Label>
      {description != null && (
        <BaseField.Description
          {...stylex.props(choice.description, choice.indentBox)}
        >
          {description}
        </BaseField.Description>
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
  dotReadOnly: { backgroundColor: color.textPrimary },
  dotDisabled: { backgroundColor: color.textDisabled },
});
