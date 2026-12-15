"use client";

import { Field as BaseField, Switch as BaseSwitch } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import type { ComponentProps, ReactNode } from "react";

import { choice } from "./choice.ts";
import { control } from "./control.ts";
import { focus } from "./focus.ts";
import { media } from "./media.stylex.ts";
import { motion, color } from "./tokens.stylex.ts";

export interface SwitchProps extends Omit<
  ComponentProps<typeof BaseSwitch.Root>,
  "className" | "style" | "render" | "nativeButton" | "children"
> {
  label: ReactNode;
  description?: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

const trackStyle = (state: BaseSwitch.Root.State) =>
  stylex.props(
    s.track,
    state.checked && s.trackOn,
    // Read-only: the sunken box of every read-only control, the thumb in
    // the text color when on, so the setting reads but does not look live.
    state.readOnly && control.readOnly,
    state.disabled && s.trackDisabled,
    focus.ring,
  );

const thumbStyle = (state: BaseSwitch.Root.State) =>
  stylex.props(
    s.thumb,
    state.checked && s.thumbOn,
    state.readOnly && (state.checked ? s.thumbReadOnlyOn : s.thumbReadOnly),
    state.disabled && s.thumbDisabled,
  );

/**
 * An on/off setting that takes effect immediately, drawn as a row: the label
 * and description at the start, the track at the end. For a choice that is
 * only applied when a form is submitted, use `Checkbox`.
 */
export function Switch({
  label,
  description,
  disabled = false,
  name,
  xstyle,
  ...props
}: SwitchProps) {
  return (
    <BaseField.Root
      {...(name === undefined ? {} : { name })}
      disabled={disabled}
      {...stylex.props(s.row, xstyle)}
    >
      <div {...stylex.props(choice.root)}>
        <BaseField.Label
          {...stylex.props(
            choice.label,
            props.readOnly === true && choice.labelReadOnly,
            disabled && choice.labelDisabled,
          )}
        >
          {label}
        </BaseField.Label>
        {description != null && (
          <BaseField.Description {...stylex.props(choice.description)}>
            {description}
          </BaseField.Description>
        )}
      </div>
      <BaseSwitch.Root
        {...props}
        className={(state) => trackStyle(state).className}
        style={(state) => trackStyle(state).style}
      >
        <BaseSwitch.Thumb
          className={(state) => thumbStyle(state).className}
          style={(state) => thumbStyle(state).style}
        />
      </BaseSwitch.Root>
    </BaseField.Root>
  );
}

const s = stylex.create({
  // The label and description at the start and the track at the end,
  // centered on the text, as a SettingRow sets its control, so switches and
  // other settings line up in one list.
  row: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    alignItems: "center",
    columnGap: 16,
    minWidth: 0,
  },
  track: {
    display: "flex",
    alignItems: "center",
    flexShrink: 0,
    width: 32,
    height: 18,
    padding: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: "transparent",
    backgroundColor: color.strokeStrong,
    transitionProperty: "background-color",
    transitionDuration: {
      default: motion.fast,
      [media.reducedMotion]: "0s",
    },
  },
  trackOn: { backgroundColor: color.accentSolid },
  trackDisabled: {
    backgroundColor: color.surfaceSunken,
    borderColor: color.strokeSubtle,
  },
  thumb: {
    width: 14,
    height: 14,
    borderRadius: 999,
    backgroundColor: color.surfaceCanvas,
    transform: "translateX(0)",
    transitionProperty: "transform",
    transitionDuration: {
      default: motion.fast,
      [media.reducedMotion]: "0s",
    },
  },
  thumbOn: {
    transform: "translateX(14px)",
    backgroundColor: color.accentOnSolid,
  },
  thumbReadOnly: { backgroundColor: color.strokeStrong },
  thumbReadOnlyOn: { backgroundColor: color.textPrimary },
  thumbDisabled: { backgroundColor: color.strokeSubtle },
});
