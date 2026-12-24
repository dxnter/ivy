"use client";

import { NumberField as BaseNumberField } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { useId, useMemo, useRef, useState } from "react";
import type {
  ComponentProps,
  KeyboardEvent,
  MouseEvent,
  ReactNode,
  Ref,
} from "react";

import { assignRef } from "./assign-ref.ts";
import { control, controlSize } from "./control.ts";
import type { ControlSize } from "./control.ts";
import { iconChevronDown, iconMinus, iconPlus } from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { Menu, MenuRadioGroup, MenuRadioItem } from "./menu.tsx";
import { color, radius, size as sizes } from "./tokens.stylex.ts";
import { useControlled } from "./use-controlled.ts";

/** A unit the number can be shown and typed in, from a NumberField's menu. */
export interface NumberFieldUnit {
  /** Names the unit in `unit`, `defaultUnit` and `onUnitChange`: "lb". */
  value: string;
  /** What the field shows after the number. Defaults to `value`. */
  label?: string;
  /**
   * How many of the base unit one of this unit is. The base unit has a
   * factor of 1, and `value`, `min` and `max` are always in it: with the
   * kilogram as the base, a pound is 0.45359237.
   */
  factor: number;
}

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
  /**
   * The unit, drawn after the number and outside the typed text: "kg",
   * "%". With `units`, the `value` of the one chosen.
   */
  unit?: string;
  /** With `units`, the unit chosen at first. Defaults to the first. */
  defaultUnit?: string;
  /**
   * Units the number can be shown in, chosen from a menu after it. Choosing
   * one converts the number shown by the units' factors; `value`, `min`
   * and `max` stay in the base unit, and `step` moves the number shown.
   */
  units?: ReadonlyArray<NumberFieldUnit>;
  /** Called with the unit's `value` when one is chosen from the menu. */
  onUnitChange?: (unit: string) => void;
  /**
   * Names the units menu's button, before the chosen unit.
   * @default "Unit"
   */
  unitLabel?: string;
  xstyle?: stylex.StyleXStyles;
}

/**
 * A currency format split in two: the symbol, drawn beside the number on the
 * side the locale writes it, and a format for the number alone, which is
 * what is typed and read back.
 */
function splitCurrency(
  locale: Intl.LocalesArgument,
  format: Intl.NumberFormatOptions | undefined,
): {
  symbol: string;
  before: boolean;
  number: Intl.NumberFormatOptions;
} | null {
  if (format?.style !== "currency" || format.currency === undefined) {
    return null;
  }
  const formatter = new Intl.NumberFormat(locale, format);
  const parts = formatter.formatToParts(1);
  const symbolAt = parts.findIndex((part) => part.type === "currency");
  const numberAt = parts.findIndex((part) => part.type === "integer");
  const resolved = formatter.resolvedOptions();
  const {
    style: _style,
    currency,
    currencyDisplay: _display,
    currencySign: _sign,
    ...number
  } = format;
  return {
    symbol: parts[symbolAt]?.value ?? currency,
    before: symbolAt < numberAt,
    number: {
      ...number,
      ...(resolved.minimumFractionDigits === undefined
        ? {}
        : { minimumFractionDigits: resolved.minimumFractionDigits }),
      ...(resolved.maximumFractionDigits === undefined
        ? {}
        : { maximumFractionDigits: resolved.maximumFractionDigits }),
    },
  };
}

// A converted number carries float noise, such as 150.00000000000003 for
// 150 pounds read back from kilograms. Twelve significant digits drop it.
const clean = (n: number) => Number(n.toPrecision(12));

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
  unit: unitProp,
  defaultUnit,
  units,
  onUnitChange,
  unitLabel = "Unit",
  xstyle,
  ...rest
}: NumberFieldProps) {
  const [value, setValue] = useControlled(valueProp, defaultValue);
  const shown = formatValue !== undefined;
  const [unit, setUnit] = useControlled(
    unitProp,
    defaultUnit ?? units?.[0]?.value,
  );
  const chosen =
    units === undefined
      ? undefined
      : (units.find((option) => option.value === unit) ?? units[0]);
  // The value and its limits are in the base unit; the field shows, steps
  // and reads back the number in the chosen one.
  const factor = chosen?.factor ?? 1;
  const toShown = (base: number) =>
    factor === 1 ? base : clean(base / factor);
  const toBase = (number: number) =>
    factor === 1 ? number : clean(number * factor);
  const shownValue = value === null ? null : toShown(value);
  const shownMin = min === undefined ? undefined : toShown(min);
  const shownMax = max === undefined ? undefined : toShown(max);

  const currency = useMemo(
    () => splitCurrency(rest.locale, format),
    [rest.locale, format],
  );
  const numberFormat = currency?.number ?? format;
  const writer = useMemo(
    () => new Intl.NumberFormat(rest.locale, numberFormat),
    [rest.locale, numberFormat],
  );

  // The number read back in the base unit. A converted limit is rounded to
  // the digits shown, so a number written as the limit is the limit itself.
  const fromShown = (next: number) => {
    if (factor === 1) {
      return next;
    }
    const written = writer.format(next);
    if (min !== undefined && written === writer.format(toShown(min))) {
      return min;
    }
    if (max !== undefined && written === writer.format(toShown(max))) {
      return max;
    }
    return toBase(next);
  };
  const change = (next: number | null) => {
    const base = next === null ? null : fromShown(next);
    setValue(base);
    onValueChange?.(base);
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
    const from = shownValue ?? shownMin ?? 0;
    const moved = from + (event.key === "PageUp" ? largeStep : -largeStep);
    const next = Math.min(
      shownMax ?? Infinity,
      Math.max(shownMin ?? -Infinity, moved),
    );
    if (next === shownValue) {
      return;
    }
    change(next);
    onValueCommitted?.(fromShown(next));
  };

  // The number and what is drawn around it: the currency's symbol, the unit
  // or the units menu. The input is as wide as its text, so the group sits
  // centered between the buttons and reads as one value, "12.5 kg".
  const unitText =
    chosen === undefined ? unitProp : (chosen.label ?? chosen.value);
  const before = currency?.before === true ? currency.symbol : undefined;
  const after =
    [currency?.before === false ? currency.symbol : undefined, unitText]
      .filter(Boolean)
      .join(" ") || undefined;
  const adorned =
    before !== undefined || after !== undefined || units !== undefined;
  const ownInput = useRef<HTMLInputElement | null>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const written =
    shownValue === null
      ? (placeholder ?? "")
      : shown
        ? formatValue(shownValue)
        : writer.format(shownValue);
  const sizer =
    typed !== null && typed.length > written.length ? typed : written;
  const id = useId();
  const beforeId = `${id}-before`;
  const afterId = `${id}-after`;
  const described = [
    before === undefined ? null : beforeId,
    after === undefined ? null : afterId,
  ]
    .filter(Boolean)
    .join(" ");
  // A press on the symbol or the unit puts the caret in the number.
  const focusNumber = (event: MouseEvent<HTMLElement>) => {
    if (
      !(event.target instanceof Element) ||
      event.target === ownInput.current ||
      event.target.closest("button") !== null
    ) {
      return;
    }
    event.preventDefault();
    ownInput.current?.focus();
  };
  const setInput = (node: HTMLInputElement | null) => {
    assignRef(ownInput, node);
    assignRef(inputRef, node);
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

  const input = (
    <BaseNumberField.Input
      {...(ariaLabel === undefined ? {} : { "aria-label": ariaLabel })}
      {...(placeholder === undefined ? {} : { placeholder })}
      {...(adorned
        ? {
            ref: setInput,
            onInput: (event: { currentTarget: HTMLInputElement }) =>
              setTyped(event.currentTarget.value),
            onBlur: () => setTyped(null),
            ...(described === "" ? {} : { "aria-describedby": described }),
          }
        : inputRef === undefined
          ? {}
          : { ref: inputRef })}
      onKeyDown={pageStep}
      {...(shown
        ? {
            // The text is drawn from the value, so it is not typed: the
            // input reads as a spin button whose value is that text.
            value: shownValue === null ? "" : formatValue(shownValue),
            readOnly: true,
            inputMode: "none" as const,
            role: "spinbutton",
            "aria-roledescription": undefined,
            "aria-valuenow": shownValue ?? undefined,
            "aria-valuetext":
              shownValue === null ? undefined : formatValue(shownValue),
            "aria-valuemin": shownMin,
            "aria-valuemax": shownMax,
          }
        : {})}
      {...stylex.props(
        control.bareInput,
        s.input,
        shown && s.shown,
        adorned && s.sizedInput,
      )}
    />
  );

  return (
    <BaseNumberField.Root
      {...rest}
      value={shownValue}
      onValueChange={change}
      {...(onValueCommitted === undefined
        ? {}
        : {
            onValueCommitted: (next: number | null) =>
              onValueCommitted(next === null ? null : fromShown(next)),
          })}
      step={step}
      largeStep={largeStep}
      {...(numberFormat === undefined ? {} : { format: numberFormat })}
      {...(shownMin === undefined ? {} : { min: shownMin })}
      {...(shownMax === undefined ? {} : { max: shownMax })}
      {...(disabled === undefined ? {} : { disabled })}
      {...(readOnly === undefined ? {} : { readOnly })}
    >
      <BaseNumberField.Group
        className={(state) => group(state).className}
        style={(state) => group(state).style}
        render={(props, state) => (
          <div {...props}>
            <BaseNumberField.Decrement
              aria-label={decrementLabel}
              className={(buttonState) => button(buttonState).className}
              style={(buttonState) => button(buttonState).style}
            >
              <Icon icon={iconMinus} />
            </BaseNumberField.Decrement>
            {adorned ? (
              // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- a press beside the number only moves focus into it; the input itself takes keys
              <div
                onMouseDown={focusNumber}
                {...stylex.props(s.value, state.disabled && s.valueDisabled)}
              >
                {before !== undefined && (
                  <span id={beforeId} {...stylex.props(s.adornment)}>
                    {before}
                  </span>
                )}
                <span {...stylex.props(s.sizer)}>
                  <span aria-hidden="true" {...stylex.props(s.mirror)}>
                    {sizer}
                  </span>
                  {input}
                </span>
                {units === undefined
                  ? after !== undefined && (
                      <span id={afterId} {...stylex.props(s.adornment)}>
                        {after}
                      </span>
                    )
                  : chosen !== undefined && (
                      <UnitMenu
                        units={units}
                        chosen={chosen}
                        label={unitLabel}
                        textId={afterId}
                        text={after ?? chosen.value}
                        disabled={state.disabled}
                        onChoose={(next) => {
                          setUnit(next);
                          onUnitChange?.(next);
                        }}
                      />
                    )}
              </div>
            ) : (
              input
            )}
            <BaseNumberField.Increment
              aria-label={incrementLabel}
              className={(buttonState) => button(buttonState).className}
              style={(buttonState) => button(buttonState).style}
            >
              <Icon icon={iconPlus} />
            </BaseNumberField.Increment>
          </div>
        )}
      />
    </BaseNumberField.Root>
  );
}

// The chosen unit after the number, as a button that opens the units. Its
// text is also the input's description, so the number is read with its unit.
function UnitMenu({
  units,
  chosen,
  label,
  textId,
  text,
  disabled,
  onChoose,
}: {
  units: ReadonlyArray<NumberFieldUnit>;
  chosen: NumberFieldUnit;
  label: string;
  textId: string;
  text: ReactNode;
  disabled: boolean;
  onChoose: (unit: string) => void;
}) {
  return (
    <Menu
      align="end"
      trigger={
        <button
          type="button"
          disabled={disabled}
          aria-label={`${label}: ${chosen.label ?? chosen.value}`}
          {...stylex.props(s.unitButton)}
        >
          <span id={textId}>{text}</span>
          <Icon icon={iconChevronDown} size="sm" />
        </button>
      }
    >
      <MenuRadioGroup
        label={label}
        value={chosen.value}
        onValueChange={(next: string) => onChoose(next)}
      >
        {units.map((option) => (
          <MenuRadioItem key={option.value} value={option.value} closeOnClick>
            {option.label ?? option.value}
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
    </Menu>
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
  // The number, its symbol and its unit, centered between the buttons.
  value: {
    flexGrow: 1,
    alignSelf: "stretch",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    minWidth: 0,
    overflow: "hidden",
    cursor: "text",
  },
  valueDisabled: { cursor: "not-allowed" },
  // The input lies over a hidden copy of its text, which alone sizes them:
  // an input's own width would not shrink to its text.
  sizer: {
    position: "relative",
    alignSelf: "stretch",
    display: "flex",
    alignItems: "center",
    minWidth: "1ch",
    maxWidth: "100%",
  },
  mirror: {
    visibility: "hidden",
    whiteSpace: "pre",
    overflow: "hidden",
    fontVariantNumeric: "tabular-nums",
    // Room for the caret after the last digit.
    paddingInlineEnd: 2,
  },
  sizedInput: { position: "absolute", inset: 0, width: "100%" },
  adornment: {
    flexShrink: 0,
    color: color.textMuted,
    whiteSpace: "nowrap",
  },
  unitButton: {
    position: "relative",
    flexShrink: 0,
    display: "inline-flex",
    alignItems: "center",
    gap: 2,
    marginInlineEnd: -2,
    paddingBlock: 0,
    paddingInline: 4,
    height: `calc(100% - 8px)`,
    borderWidth: 0,
    borderRadius: `calc(${radius.control} - 2px)`,
    // The field draws the focus ring around both the number and this
    // button; the button shows it holds the focus with a tint.
    outlineStyle: "none",
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":focus-visible": color.surfaceHover,
      ":active": color.surfaceSelected,
      ":disabled": "transparent",
    },
    color: {
      default: color.textSecondary,
      ":hover": { default: null, [media.hover]: color.textPrimary },
      ":focus-visible": color.textPrimary,
      ":disabled": color.textDisabled,
    },
    fontFamily: "inherit",
    fontSize: "inherit",
    lineHeight: "inherit",
    whiteSpace: "nowrap",
    cursor: { default: "pointer", ":disabled": "not-allowed" },
    touchAction: "manipulation",
    WebkitTapHighlightColor: "transparent",
    // A 44px target for a finger.
    "::before": {
      content: '""',
      position: "absolute",
      insetInline: 0,
      top: "50%",
      height: { default: "100%", [media.coarse]: 44 },
      transform: "translateY(-50%)",
    },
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
