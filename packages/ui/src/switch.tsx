"use client";

import { Field as BaseField } from "@base-ui/react/field";
import { Switch as BaseSwitch } from "@base-ui/react/switch";
import * as stylex from "@stylexjs/stylex";
import type { ComponentProps, ReactNode } from "react";
import { choice } from "./choice.ts";
import { focus } from "./focus.ts";
import { media } from "./media.stylex.ts";
import { color } from "./tokens.stylex.ts";

export interface SwitchProps
  extends Omit<
    ComponentProps<typeof BaseSwitch.Root>,
    "className" | "style" | "render" | "nativeButton" | "children"
  > {
  label: ReactNode;
  description?: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

/**
 * An on/off setting that takes effect immediately. For a choice that is only
 * applied when a form is submitted, use `Checkbox`.
 */
export function Switch({
  label,
  description,
  disabled = false,
  name,
  xstyle,
  ...props
}: SwitchProps) {
  const track = (state: BaseSwitch.Root.State) =>
    stylex.props(
      s.track,
      state.checked && s.trackOn,
      state.disabled && s.trackDisabled,
      focus.ring,
    );
  const thumb = (state: BaseSwitch.Root.State) =>
    stylex.props(
      s.thumb,
      state.checked && s.thumbOn,
      state.disabled && s.thumbDisabled,
    );
  return (
    <BaseField.Root
      {...(name === undefined ? {} : { name })}
      disabled={disabled}
      {...stylex.props(choice.root, xstyle)}
    >
      <BaseField.Label
        {...stylex.props(choice.label, disabled && choice.labelDisabled)}
      >
        <BaseSwitch.Root
          {...props}
          className={(state) => track(state).className}
          style={(state) => track(state).style}
        >
          <BaseSwitch.Thumb
            className={(state) => thumb(state).className}
            style={(state) => thumb(state).style}
          />
        </BaseSwitch.Root>
        {label}
      </BaseField.Label>
      {description != null && (
        <BaseField.Description
          {...stylex.props(choice.description, choice.indentSwitch)}
        >
          {description}
        </BaseField.Description>
      )}
    </BaseField.Root>
  );
}

const s = stylex.create({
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
      default: "120ms",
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
      default: "120ms",
      [media.reducedMotion]: "0s",
    },
  },
  thumbOn: {
    transform: "translateX(14px)",
    backgroundColor: color.accentOnSolid,
  },
  thumbDisabled: { backgroundColor: color.strokeSubtle },
});
