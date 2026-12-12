"use client";

import { NumberField as BaseNumberField } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import type { ComponentProps, KeyboardEvent, Ref } from "react";

import { control, controlSize } from "./control.ts";
import type { ControlSize } from "./control.ts";
import { iconMinus, iconPlus } from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { color, radius, size as sizes } from "./tokens.stylex.ts";
import { useControlled } from "./use-controlled.ts";

type RootProps = ComponentProps<typeof BaseNumberField.Root>;

export interface NumberFieldProps extends Pick<
  RootProps,
  | "min"
  | "max"
  | "smallStep"
  | "largeStep"
  | "snapOnStep"
  | "locale"
  | "disabled"
  | "readOnly"
  | "required"
  | "name"
  | "id"
  | "form"
  | "allowWheelScrub"
> {
  /** The number, or null when the field is empty. */
  value?: number | null;
  defaultValue?: number | null;
  /** Called as the number changes: each step, and each parseable keystroke. */
  onValueChange?: (value: number | null) => void;
  /**
   * Called once a change is finished: on blur after typing, when a button is
   * released, and on each key step.
   */
  onValueCommitted?: (value: number | null) => void;
  /**
   * How far the buttons and arrow keys move the value. Shift moves by
   * `largeStep`, as do Page Up and Page Down; Alt moves by `smallStep`.
   * @default 1
   */
  step?: number;
  /**
   * How the number is written, as `Intl.NumberFormat` options: a unit, a
   * sign, a percentage, a currency. The text stays editable and is read back
   * with the same options.
   */
  format?: Intl.NumberFormatOptions;
  /**
   * Writes the value as any text, such as "1.25×" or "Large". The value is
   * then changed only by the buttons and keys, never typed, since free text
   * could not be read back; the field reports the text to assistive
   * technology as the value.
   */
  formatValue?: (value: number) => string;
  /** Names the control when no `Field` label does. */
  "aria-label"?: string;
  placeholder?: string;
  /**
   * Matches Button's sizes, so controls in a row line up.
   * @default "md"
   */
  size?: ControlSize;
  /** @default "Decrease" */
  decrementLabel?: string;
  /** @default "Increase" */
  incrementLabel?: string;
  /** Reaches the text input. */
  inputRef?: Ref<HTMLInputElement>;
  xstyle?: stylex.StyleXStyles;
}

/**
 * A number with buttons to step it down and up. Arrow keys step, Shift and
 * Page keys take larger steps, and Home and End go to `min` and `max`. Put it
 * inside a `Field` for its label, description and error.
 */
export function NumberField({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  onValueCommitted,
  step = 1,
  largeStep = 10,
  format,
  formatValue,
  min,
  max,
  disabled,
  readOnly,
  "aria-label": ariaLabel,
  placeholder,
  size = "md",
  decrementLabel = "Decrease",
  incrementLabel = "Increase",
  inputRef,
  xstyle,
  ...rest
}: NumberFieldProps) {
  const [value, setValue] = useControlled(valueProp, defaultValue);
  const shown = formatValue !== undefined;

  const change = (next: number | null) => {
    setValue(next);
    onValueChange?.(next);
  };

  // Base UI steps with Shift and the arrows; Page Up and Page Down take the
  // same large step, as a slider's do.
  const pageStep = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "PageUp" && event.key !== "PageDown") {
      return;
    }
    if (disabled || readOnly) {
      return;
    }
    event.preventDefault();
    const from = value ?? min ?? 0;
    const moved = from + (event.key === "PageUp" ? largeStep : -largeStep);
    const next = Math.min(max ?? moved, Math.max(min ?? moved, moved));
    if (next === value) {
      return;
    }
    change(next);
    onValueCommitted?.(next);
  };

  const group = (state: BaseNumberField.Group.State) =>
    stylex.props(
      control.box,
      controlSize[size],
      s.group,
      state.readOnly && control.readOnly,
      state.valid === false && control.invalid,
      state.disabled && control.disabled,
      control.ringWithin,
      xstyle,
    );
  const button = (state: BaseNumberField.Increment.State) =>
    stylex.props(
      s.button,
      buttonSizes[size],
      state.disabled && s.buttonDisabled,
    );

  return (
    <BaseNumberField.Root
      {...rest}
      value={value}
      onValueChange={change}
      {...(onValueCommitted === undefined
        ? {}
        : {
            onValueCommitted: (next: number | null) => onValueCommitted(next),
          })}
      step={step}
      largeStep={largeStep}
      {...(format === undefined ? {} : { format })}
      {...(min === undefined ? {} : { min })}
      {...(max === undefined ? {} : { max })}
      {...(disabled === undefined ? {} : { disabled })}
      {...(readOnly === undefined ? {} : { readOnly })}
    >
      <BaseNumberField.Group
        className={(state) => group(state).className}
        style={(state) => group(state).style}
      >
        <BaseNumberField.Decrement
          aria-label={decrementLabel}
          className={(state) => button(state).className}
          style={(state) => button(state).style}
        >
          <Icon icon={iconMinus} />
        </BaseNumberField.Decrement>
        <BaseNumberField.Input
          {...(ariaLabel === undefined ? {} : { "aria-label": ariaLabel })}
          {...(placeholder === undefined ? {} : { placeholder })}
          {...(inputRef === undefined ? {} : { ref: inputRef })}
          onKeyDown={pageStep}
          {...(shown
            ? {
                // The text is drawn from the value, so it is not typed: the
                // input reads as a spin button whose value is that text.
                value: value === null ? "" : formatValue(value),
                readOnly: true,
                inputMode: "none" as const,
                role: "spinbutton",
                "aria-roledescription": undefined,
                "aria-valuenow": value ?? undefined,
                "aria-valuetext":
                  value === null ? undefined : formatValue(value),
                "aria-valuemin": min,
                "aria-valuemax": max,
              }
            : {})}
          {...stylex.props(control.bareInput, s.input, shown && s.shown)}
        />
        <BaseNumberField.Increment
          aria-label={incrementLabel}
          className={(state) => button(state).className}
          style={(state) => button(state).style}
        >
          <Icon icon={iconPlus} />
        </BaseNumberField.Increment>
      </BaseNumberField.Group>
    </BaseNumberField.Root>
  );
}

const s = stylex.create({
  group: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    paddingInline: 4,
  },
  input: {
    textAlign: "center",
    fontVariantNumeric: "tabular-nums",
  },
  shown: { cursor: "default", userSelect: "none" },
  button: {
    marginBlock: { default: 0, [media.coarse]: -1 },
    position: "relative",
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: `calc(${radius.control} - 2px)`,
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceSelected,
    },
    color: {
      default: color.textSecondary,
      ":hover": { default: null, [media.hover]: color.textPrimary },
      ":active": color.textPrimary,
    },
    cursor: "pointer",
    userSelect: "none",
    WebkitUserSelect: "none",
    touchAction: "manipulation",
    WebkitTapHighlightColor: "transparent",
  },
  buttonDisabled: {
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: "transparent" },
      ":active": "transparent",
    },
    color: {
      default: color.textDisabled,
      ":hover": { default: null, [media.hover]: color.textDisabled },
      ":active": color.textDisabled,
    },
    cursor: "not-allowed",
  },
});

// Square buttons 4px inside the box: 20, 24 and 28px, and a full 44px on touch.
const buttonSizes = stylex.create({
  sm: {
    width: { default: `calc(${sizes.controlSm} - 8px)`, [media.coarse]: 44 },
    height: { default: `calc(${sizes.controlSm} - 8px)`, [media.coarse]: 44 },
  },
  md: {
    width: { default: `calc(${sizes.controlMd} - 8px)`, [media.coarse]: 44 },
    height: { default: `calc(${sizes.controlMd} - 8px)`, [media.coarse]: 44 },
  },
  lg: {
    width: { default: `calc(${sizes.controlLg} - 8px)`, [media.coarse]: 44 },
    height: { default: `calc(${sizes.controlLg} - 8px)`, [media.coarse]: 44 },
  },
});
