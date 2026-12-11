"use client";

import { Select as BaseSelect } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { useMemo } from "react";
import type { ComponentProps, ReactNode } from "react";

import { control, controlSize } from "./control.ts";
import type { ControlSize } from "./control.ts";
import { focus } from "./focus.ts";
import {
  iconCheck,
  iconChevronDown,
  iconChevronsUpDown,
  iconChevronUp,
} from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { OptionContent, optionIcon } from "./option-content.tsx";
import { flatten, isGrouped } from "./options.ts";
import type { Option, Options, OptionValue } from "./options.ts";
import { offstage, popup } from "./popup.ts";
import { usePortalContainer } from "./theme-scope.tsx";
import { color } from "./tokens.stylex.ts";

type RootProps = ComponentProps<typeof BaseSelect.Root>;

interface SelectBaseProps<V extends OptionValue> extends Pick<
  RootProps,
  | "open"
  | "defaultOpen"
  | "onOpenChange"
  | "onOpenChangeComplete"
  | "disabled"
  | "readOnly"
  | "required"
  | "name"
  | "id"
  | "form"
  | "autoComplete"
  | "inputRef"
  | "modal"
  | "highlightItemOnHover"
> {
  /** The options, flat or in labeled groups. */
  items: Options<V>;
  /** Names the control when no `Field` label does. */
  "aria-label"?: string;
  /** Shown until a value is chosen. */
  placeholder?: string;
  /**
   * Matches Button's sizes, so controls in a row line up.
   * @default "md"
   */
  size?: ControlSize;
  /** Replaces what the trigger shows for the chosen options. */
  renderValue?: (selected: ReadonlyArray<Option<V>>) => ReactNode;
  xstyle?: stylex.StyleXStyles;
}

export interface SingleSelectProps<
  V extends OptionValue,
> extends SelectBaseProps<V> {
  multiple?: false;
  value?: V | null;
  defaultValue?: V | null;
  onValueChange?: (value: V | null) => void;
}

export interface MultipleSelectProps<
  V extends OptionValue,
> extends SelectBaseProps<V> {
  /** Choose any number of options. The list stays open while choosing. */
  multiple: true;
  value?: ReadonlyArray<V>;
  defaultValue?: ReadonlyArray<V>;
  onValueChange?: (value: Array<V>) => void;
}

export type SelectProps<V extends OptionValue = string> =
  | SingleSelectProps<V>
  | MultipleSelectProps<V>;

const itemStyle = (state: BaseSelect.Item.State) =>
  stylex.props(
    popup.item,
    state.highlighted && popup.highlighted,
    state.disabled && popup.disabled,
  );

/**
 * One choice, or several, from a list short enough to scroll. Put it inside a
 * `Field` for its label. For a list long enough to need typing to find
 * things, use `Combobox`. A read-only select shows its value but does not
 * open, as a read-only `DatePicker` does.
 */
export function Select<V extends OptionValue = string>(props: SelectProps<V>) {
  const {
    items,
    placeholder,
    size = "md",
    renderValue,
    xstyle,
    multiple,
    value,
    defaultValue,
    onValueChange,
    onOpenChange,
    readOnly = false,
    "aria-label": ariaLabel,
    ...rest
  } = props;
  const container = usePortalContainer();
  const byValue = useMemo(
    () => new Map(flatten(items).map((option) => [option.value, option])),
    [items],
  );
  const chosen = (selected: unknown): Array<Option<V>> =>
    (Array.isArray(selected) ? selected : selected == null ? [] : [selected])
      .map((v: V) => byValue.get(v))
      .filter((option): option is Option<V> => option !== undefined);

  const trigger = (state: BaseSelect.Trigger.State) =>
    stylex.props(
      control.box,
      controlSize[size],
      s.trigger,
      state.open && s.triggerOpen,
      state.readOnly && [control.readOnly, s.triggerReadOnly],
      state.valid === false && control.invalid,
      state.disabled && [control.disabled, s.triggerDisabled],
      focus.ring,
      xstyle,
    );
  const surface = (state: BaseSelect.Popup.State) =>
    stylex.props(
      popup.surface,
      s.surface,
      offstage(state.transitionStatus) && popup.hidden,
    );
  const renderItem = (option: Option<V>) => (
    <BaseSelect.Item
      key={option.value}
      value={option.value}
      label={option.label}
      {...(option.disabled ? { disabled: true } : {})}
      className={(state) => itemStyle(state).className}
      style={(state) => itemStyle(state).style}
    >
      <BaseSelect.ItemIndicator {...stylex.props(popup.check)}>
        <Icon icon={iconCheck} />
      </BaseSelect.ItemIndicator>
      <OptionContent
        option={option}
        label={<BaseSelect.ItemText>{option.label}</BaseSelect.ItemText>}
      />
    </BaseSelect.Item>
  );

  // Base UI types value and callbacks by `multiple`; this component's own
  // props already keep the two shapes apart.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Base UI keys its value types by `multiple`; this component's props keep the two shapes apart
  const valueProps = {
    multiple: multiple === true,
    ...(value === undefined ? {} : { value }),
    ...(defaultValue === undefined ? {} : { defaultValue }),
    ...(onValueChange === undefined ? {} : { onValueChange }),
  } as Pick<RootProps, "multiple" | "value" | "defaultValue" | "onValueChange">;

  return (
    <BaseSelect.Root
      {...rest}
      {...valueProps}
      readOnly={readOnly}
      // Read-only locks the value and keeps the list shut: there is nothing
      // to do in it, as in a read-only DatePicker.
      onOpenChange={(next, details) => {
        if (next && readOnly) {
          details.cancel();
          return;
        }
        onOpenChange?.(next, details);
      }}
      items={items}
    >
      <BaseSelect.Trigger
        {...(ariaLabel === undefined ? {} : { "aria-label": ariaLabel })}
        className={(state) => trigger(state).className}
        style={(state) => trigger(state).style}
      >
        <BaseSelect.Value
          className={(state) =>
            stylex.props(s.value, state.placeholder && control.placeholder)
              .className
          }
        >
          {(selected: unknown) => {
            const options = chosen(selected);
            if (options.length === 0) {
              return placeholder ?? "";
            }
            if (renderValue) {
              return renderValue(options);
            }
            const [first, ...others] = options;
            return (
              <span {...stylex.props(s.chosen)}>
                {others.length === 0 && first?.icon != null && (
                  <span {...stylex.props(s.chosenIcon)}>
                    {optionIcon(first.icon)}
                  </span>
                )}
                <span {...stylex.props(s.value)}>
                  {others.length === 0
                    ? first?.label
                    : `${first?.label} +${others.length}`}
                </span>
              </span>
            );
          }}
        </BaseSelect.Value>
        <BaseSelect.Icon {...stylex.props(s.icon)}>
          <Icon icon={iconChevronsUpDown} />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal {...(container ? { container } : {})}>
        <BaseSelect.Positioner
          sideOffset={4}
          alignItemWithTrigger={false}
          // Fixed, so a scope with hidden or scrolling overflow cannot clip it.
          positionMethod={container ? "fixed" : "absolute"}
          {...stylex.props(popup.positioner)}
        >
          <BaseSelect.Popup
            className={(state) => surface(state).className}
            style={(state) => surface(state).style}
          >
            <BaseSelect.ScrollUpArrow
              {...stylex.props(popup.scrollArrow, popup.scrollUp)}
            >
              <Icon icon={iconChevronUp} />
            </BaseSelect.ScrollUpArrow>
            <BaseSelect.List {...stylex.props(popup.list)}>
              {isGrouped(items)
                ? items.map((group) => (
                    <BaseSelect.Group
                      key={group.label}
                      {...stylex.props(popup.group)}
                    >
                      <BaseSelect.GroupLabel
                        {...stylex.props(popup.groupLabel)}
                      >
                        {group.label}
                      </BaseSelect.GroupLabel>
                      {group.items.map(renderItem)}
                    </BaseSelect.Group>
                  ))
                : items.map(renderItem)}
            </BaseSelect.List>
            <BaseSelect.ScrollDownArrow
              {...stylex.props(popup.scrollArrow, popup.scrollDown)}
            >
              <Icon icon={iconChevronDown} />
            </BaseSelect.ScrollDownArrow>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}

const s = stylex.create({
  trigger: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingInlineEnd: 6,
    backgroundColor: {
      default: color.surfaceCanvas,
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
    textAlign: "start",
    cursor: "pointer",
    userSelect: "none",
    WebkitTapHighlightColor: "transparent",
  },
  triggerOpen: { backgroundColor: color.surfaceHover },
  triggerDisabled: {
    backgroundColor: {
      default: color.surfaceSunken,
      ":hover": color.surfaceSunken,
    },
  },
  triggerReadOnly: {
    backgroundColor: {
      default: color.surfaceSunken,
      ":hover": color.surfaceSunken,
      ":active": color.surfaceSunken,
    },
    cursor: "default",
  },
  value: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  icon: { display: "grid", flexShrink: 0, color: color.textMuted },
  chosen: { display: "flex", alignItems: "center", gap: 8, minWidth: 0 },
  chosenIcon: { display: "grid", placeItems: "center", flexShrink: 0 },
  surface: { position: "relative" },
});
