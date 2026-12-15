"use client";

import { Input as BaseInput } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import type { ComponentProps, PointerEvent, ReactNode } from "react";

import { control, controlSize } from "./control.ts";
import type { ControlSize } from "./control.ts";
import { focus } from "./focus.ts";
import { color } from "./tokens.stylex.ts";

/** What a slot is drawn with, so it can follow the field's state. */
export interface InputSlotState {
  disabled: boolean;
  readOnly: boolean;
}

type Slot = ReactNode | ((state: InputSlotState) => ReactNode);

export interface InputProps extends Omit<
  ComponentProps<typeof BaseInput>,
  "className" | "style" | "render" | "size"
> {
  /**
   * Matches Button's sizes, so controls in a row line up.
   * @default "md"
   */
  size?: ControlSize;
  /**
   * Shown inside the box before the text, such as an icon. Pressing it
   * focuses the input. A function receives the field's state, such as
   * whether a surrounding `Field` disabled it.
   */
  leading?: Slot;
  /**
   * Shown inside the box after the text, such as a unit or a button. A
   * function receives the field's state.
   */
  trailing?: Slot;
  /** Styles the box: the input, or with a slot the group around it. */
  xstyle?: stylex.StyleXStyles;
}

/**
 * A single-line text input. Inside a `Field` it takes the field's label,
 * description, disabled state and validity. With `leading` or `trailing` the
 * box holds them beside the text, and shows the focus ring around all three.
 */
export function Input({
  size = "md",
  leading,
  trailing,
  xstyle,
  ...props
}: InputProps) {
  if (leading == null && trailing == null) {
    const styled = (state: BaseInput.State) =>
      stylex.props(
        control.box,
        controlSize[size],
        s.input,
        s.native,
        props.readOnly && control.readOnly,
        state.valid === false && control.invalid,
        state.disabled && control.disabled,
        focus.ring,
        xstyle,
      );
    return (
      <BaseInput
        {...props}
        className={(state) => styled(state).className}
        style={(state) => styled(state).style}
      />
    );
  }

  const group = (state: BaseInput.State) =>
    stylex.props(
      control.box,
      controlSize[size],
      s.group,
      props.readOnly && control.readOnly,
      state.valid === false && control.invalid,
      state.disabled && control.disabled,
      control.ringWithin,
      xstyle,
    );
  return (
    <BaseInput
      {...props}
      render={(inputProps, state) => {
        const slotState = {
          disabled: state.disabled,
          readOnly: props.readOnly === true,
        };
        const start =
          typeof leading === "function" ? leading(slotState) : leading;
        const end =
          typeof trailing === "function" ? trailing(slotState) : trailing;
        return (
          <div
            {...group(state)}
            onPointerDown={state.disabled ? undefined : focusFromSlot}
          >
            {start != null && start !== false && (
              <span {...stylex.props(s.leading)}>{start}</span>
            )}
            <input
              {...inputProps}
              {...stylex.props(control.bareInput, s.native)}
            />
            {end != null && end !== false && (
              <span {...stylex.props(s.trailing)}>{end}</span>
            )}
          </div>
        );
      }}
    />
  );
}

// A press on the box outside the text and its buttons moves focus to the
// text, as it would in a plain input.
export function focusFromSlot(event: PointerEvent<HTMLDivElement>) {
  const target = event.target;
  if (
    !(target instanceof Element) ||
    target.closest("input, button, a, [tabindex]")
  ) {
    return;
  }
  const input = event.currentTarget.querySelector("input");
  if (!input) {
    return;
  }
  event.preventDefault();
  input.focus();
}

const s = stylex.create({
  input: { "::placeholder": { color: color.textMuted } },
  // A search input draws no clear button or inset of its own; SearchField
  // draws Ivy's.
  native: {
    "::-webkit-search-cancel-button": { appearance: "none", display: "none" },
    "::-webkit-search-decoration": { appearance: "none" },
  },
  group: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    cursor: "text",
  },
  leading: {
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    color: color.textMuted,
  },
  trailing: {
    display: "flex",
    alignItems: "center",
    gap: 2,
    flexShrink: 0,
    color: color.textMuted,
  },
});
