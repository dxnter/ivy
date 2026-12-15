"use client";

import {
  Toggle as BaseToggle,
  ToggleGroup as BaseToggleGroup,
  Toolbar as BaseToolbar,
} from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { createContext, useContext } from "react";
import type { ComponentProps, ReactNode } from "react";

import { buttonLook } from "./button.tsx";
import type { ControlSize } from "./control.ts";
import { focus } from "./focus.ts";
import { renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { color } from "./tokens.stylex.ts";
import { ToolbarContext } from "./toolbar.tsx";
import { useControlled } from "./use-controlled.ts";

// A toggle is a button that stays pressed, drawn as a ghost Button so it sits
// beside IconButtons in a toolbar. A ToggleGroup holds toggles that may all
// be off, or several on at once, such as bold, italic and underline. For one
// value that is always chosen, outside a toolbar, use SegmentedControl; for
// filters drawn as pills, a ChipGroup (decision 0027).

/** The group's size, or null for a toggle that stands alone. */
const GroupContext = createContext<ControlSize | null>(null);

interface CommonGroupProps {
  /** Names the group for assistive technology, such as "Text style". */
  label: string;
  /**
   * Sets every toggle inside: sm, md and lg are as tall as a Button of the
   * same size.
   * @default "md"
   */
  size?: ControlSize;
  disabled?: boolean;
  /** `Toggle`s. */
  children: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

export interface SingleToggleGroupProps extends CommonGroupProps {
  /** One toggle on at a time, or none. */
  multiple?: false;
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
  /** Keeps one toggle on: pressing the one that is on leaves it on. */
  required?: boolean;
}

export interface MultipleToggleGroupProps extends CommonGroupProps {
  /** Any number of toggles on at once, or none. */
  multiple: true;
  value?: ReadonlyArray<string>;
  defaultValue?: ReadonlyArray<string>;
  onValueChange?: (value: Array<string>) => void;
}

export type ToggleGroupProps =
  | SingleToggleGroupProps
  | MultipleToggleGroupProps;

/**
 * Toggles that share one value: one on at a time, or with `multiple` any
 * number, and none at all unless `required`. Alone it is one tab stop with
 * arrow keys between its toggles; inside a Toolbar its toggles are the
 * toolbar's items.
 */
export function ToggleGroup(props: ToggleGroupProps) {
  const { label, size = "md", disabled = false, xstyle, children } = props;
  const vertical = useContext(ToolbarContext)?.orientation === "vertical";
  const initial: Array<string> = props.multiple
    ? [...(props.defaultValue ?? [])]
    : props.defaultValue == null
      ? []
      : [props.defaultValue];
  const controlled: Array<string> | undefined = props.multiple
    ? props.value === undefined
      ? undefined
      : [...props.value]
    : props.value === undefined
      ? undefined
      : props.value === null
        ? []
        : [props.value];
  const [value, setValue] = useControlled(controlled, initial);

  const change = (next: Array<string>) => {
    if (props.multiple) {
      setValue(next);
      props.onValueChange?.(next);
      return;
    }
    if (next.length === 0 && props.required) {
      return;
    }
    setValue(next);
    props.onValueChange?.(next[0] ?? null);
  };

  return (
    <GroupContext value={size}>
      <BaseToggleGroup
        aria-label={label}
        value={value}
        onValueChange={change}
        multiple={props.multiple ?? false}
        disabled={disabled}
        {...stylex.props(s.group, vertical && s.vertical, xstyle)}
      >
        {children}
      </BaseToggleGroup>
    </GroupContext>
  );
}

type NativeProps = Omit<
  ComponentProps<typeof BaseToggle>,
  | "className"
  | "style"
  | "render"
  | "nativeButton"
  | "children"
  | "value"
  | "pressed"
  | "defaultPressed"
  | "onPressedChange"
  | "aria-label"
>;

interface ToggleBase extends NativeProps {
  /** Names this toggle in its ToggleGroup's value. Required in a group. */
  value?: string;
  /** Whether it is on, for a toggle outside a group. */
  pressed?: boolean;
  defaultPressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  /**
   * sm, md and lg match Button's. Inside a ToggleGroup the group's size wins.
   * @default "md"
   */
  size?: ControlSize;
  xstyle?: stylex.StyleXStyles;
}

interface LabelledToggle extends ToggleBase {
  /** An icon before the label, at the size a Button of this size draws. */
  icon?: IconSlot | undefined;
  /** The visible label. Keep it to a word or two. */
  children: ReactNode;
  label?: never;
}

interface IconToggle extends ToggleBase {
  /** The one icon, for a toggle with no visible label. */
  icon: IconSlot;
  /**
   * The accessible name of a toggle that shows only its icon. Pair it with
   * a Tooltip holding the same words, as an IconButton is.
   */
  label: string;
  children?: undefined;
}

export type ToggleProps = LabelledToggle | IconToggle;

/**
 * A button that stays pressed until pressed again, such as Bold. It shows
 * an icon named by `label`, or a visible label. Put toggles that share a
 * value in a ToggleGroup.
 */
export function Toggle({
  value,
  pressed,
  defaultPressed,
  onPressedChange,
  size: own = "md",
  icon,
  label,
  disabled = false,
  xstyle,
  children,
  ...rest
}: ToggleProps) {
  const group = useContext(GroupContext);
  const inToolbar = useContext(ToolbarContext) !== null;
  const size = group ?? own;
  const iconOnly = children == null;
  const look = (state: BaseToggle.State) =>
    stylex.props(
      buttonLook.base,
      buttonLook.sizes[size],
      buttonLook.ghost,
      !state.disabled && buttonLook.ghostInteractive,
      iconOnly && buttonLook.square,
      state.pressed && s.pressed,
      // Disabled, as a ghost Button is; one that is on keeps the disabled
      // Button's outline, so it still reads as on.
      state.disabled && buttonLook.disabled,
      state.disabled && !state.pressed && buttonLook.disabledGhost,
      focus.ring,
      xstyle,
    );
  const toggle = (
    <BaseToggle
      {...rest}
      {...(value === undefined ? {} : { value })}
      {...(pressed === undefined ? {} : { pressed })}
      {...(defaultPressed === undefined ? {} : { defaultPressed })}
      {...(onPressedChange === undefined
        ? {}
        : { onPressedChange: (next: boolean) => onPressedChange(next) })}
      {...(label === undefined ? {} : { "aria-label": label })}
      disabled={disabled}
      className={(state) => look(state).className}
      style={(state) => look(state).style}
    >
      <span {...stylex.props(buttonLook.label)}>
        {icon != null && (
          <span
            aria-hidden="true"
            {...stylex.props(
              buttonLook.icon,
              buttonLook.iconBoxes[size],
              iconOnly && buttonLook.iconAlone,
            )}
          >
            {renderIcon(icon, buttonLook.iconSizes[size])}
          </span>
        )}
        {children}
      </span>
    </BaseToggle>
  );
  // In a group the group joins the toolbar. A toggle on its own becomes one
  // of the toolbar's items through Base UI's `render`.
  if (inToolbar && group === null) {
    return (
      <BaseToolbar.Button
        disabled={disabled}
        focusableWhenDisabled={false}
        render={toggle}
      />
    );
  }
  return toggle;
}

const s = stylex.create({
  group: { display: "inline-flex", alignItems: "center", gap: 2 },
  vertical: { flexDirection: "column", alignItems: "stretch" },
  // On is a filled, outlined button: the selected surface, a stroke round
  // its edge and the primary text color, so it reads as on by its shape as
  // well as its color. A press lightens it before it lets go.
  pressed: {
    backgroundColor: {
      default: color.surfaceSelected,
      ":active": color.surfaceHover,
    },
    borderColor: color.strokeDefault,
    color: color.textPrimary,
  },
});
