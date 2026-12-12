"use client";

import * as stylex from "@stylexjs/stylex";
import { useRef } from "react";

import { controlButton } from "./control.ts";
import { iconSearch, iconX } from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import { Input } from "./input.tsx";
import type { InputProps } from "./input.tsx";
import { media } from "./media.stylex.ts";
import { Spinner } from "./spinner.tsx";
import { useControlled } from "./use-controlled.ts";
import { useDismissKeyboard } from "./use-dismiss-keyboard.ts";

export interface SearchFieldProps extends Omit<
  InputProps,
  "type" | "leading" | "trailing" | "value" | "defaultValue" | "onValueChange"
> {
  /** The text in the field. */
  value?: string;
  defaultValue?: string;
  /** Called as the text changes, and with "" when it is cleared. */
  onValueChange?: (value: string) => void;
  /** Called after the clear button or Escape empties the field. */
  onClear?: () => void;
  /**
   * Shows a spinner at the end of the field while results load, and marks the
   * field busy.
   */
  loading?: boolean;
  /**
   * The clear button's accessible name.
   * @default "Clear search"
   */
  clearLabel?: string;
  /**
   * On a touch screen, put the keyboard away when its Search key is pressed
   * or when a finger drags anywhere else on the page, so the results it
   * covered can be read, as iOS's own search fields do.
   * @default true
   */
  dismissKeyboard?: boolean;
}

/**
 * A text field for searching: a search icon, the text, and a clear button
 * once there is text. Escape clears it, and on a phone the keyboard's return
 * key reads Search. Inside a `form`, Enter or that key submits it, and on a
 * touch screen the keyboard then goes away. Put it inside a `Field` for a
 * visible label, or give it an `aria-label`.
 */
export function SearchField({
  value,
  defaultValue = "",
  onValueChange,
  onClear,
  loading = false,
  clearLabel = "Clear search",
  dismissKeyboard = true,
  size = "md",
  disabled,
  readOnly,
  enterKeyHint = "search",
  onKeyDown,
  onFocus,
  onBlur,
  xstyle,
  ref,
  ...props
}: SearchFieldProps) {
  const [text, setText] = useControlled(value, defaultValue);
  const input = useRef<HTMLInputElement | null>(null);
  const editable = !disabled && !readOnly;
  const keyboard = useDismissKeyboard(dismissKeyboard);

  const change = (next: string) => {
    setText(next);
    onValueChange?.(next);
  };
  const clear = () => {
    change("");
    onClear?.();
  };

  return (
    <Input
      {...props}
      ref={(node: HTMLElement | null) => {
        input.current = node instanceof HTMLInputElement ? node : null;
        if (typeof ref === "function") {
          return ref(node);
        }
        if (ref) {
          ref.current = node;
        }
      }}
      type="search"
      enterKeyHint={enterKeyHint}
      size={size}
      {...(disabled === undefined ? {} : { disabled })}
      {...(readOnly === undefined ? {} : { readOnly })}
      {...(loading ? { "aria-busy": true } : {})}
      value={text}
      onValueChange={(next) => change(next)}
      onFocus={(event) => {
        keyboard.onFocus(event);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        keyboard.onBlur();
        onBlur?.(event);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (keyboard.onEnter(event)) {
          return;
        }
        // Escape empties the field first; with nothing left to clear it
        // passes on, so it can still close a dialog around the field.
        if (
          event.key !== "Escape" ||
          event.defaultPrevented ||
          text === "" ||
          !editable
        ) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        clear();
      }}
      leading={<Icon icon={iconSearch} size={size === "sm" ? "sm" : "md"} />}
      trailing={(state) => {
        const clearable = text !== "" && !state.disabled && !state.readOnly;
        if (!loading && !clearable) {
          return null;
        }
        return (
          <span {...stylex.props(s.end, pull[size])}>
            {loading && (
              <span {...stylex.props(s.spinner, size === "sm" && s.spinnerSm)}>
                <Spinner size={size === "sm" ? "sm" : "md"} />
              </span>
            )}
            {clearable && (
              <button
                type="button"
                // Escape does the same from the field, so the button stays
                // out of the tab order.
                tabIndex={-1}
                aria-label={clearLabel}
                onClick={() => {
                  clear();
                  input.current?.focus();
                }}
                {...stylex.props(
                  controlButton.base,
                  size === "sm" && controlButton.sm,
                )}
              >
                <Icon icon={iconX} />
              </button>
            )}
          </span>
        );
      }}
      {...(xstyle === undefined ? {} : { xstyle })}
    />
  );
}

const s = stylex.create({
  end: { display: "flex", alignItems: "center", gap: 2 },
  // The spinner takes the clear button's box, so the two line up.
  spinner: {
    display: "grid",
    placeItems: "center",
    width: { default: 24, [media.coarse]: 44 },
    marginBlock: { default: 0, [media.coarse]: -1 },
    height: { default: 24, [media.coarse]: 44 },
  },
  spinnerSm: {
    width: { default: 20, [media.coarse]: 44 },
    height: { default: 20, [media.coarse]: 44 },
  },
});

// The clear button sits 4px from the box's end, as in Combobox and
// Autocomplete, so the end slot reaches into the box's padding.
const pull = stylex.create({
  sm: { marginInlineEnd: -4 },
  md: { marginInlineEnd: -6 },
  lg: { marginInlineEnd: -8 },
});
