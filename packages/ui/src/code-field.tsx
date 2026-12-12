"use client";

import { OTPField } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { useId } from "react";
import type { ComponentProps } from "react";

import { media } from "./media.stylex.ts";
import { motion, color, font, radius } from "./tokens.stylex.ts";

type RootProps = ComponentProps<typeof OTPField.Root>;

export interface CodeFieldProps extends Pick<
  RootProps,
  | "value"
  | "defaultValue"
  | "disabled"
  | "readOnly"
  | "required"
  | "name"
  | "id"
  | "form"
  | "autoSubmit"
  | "validationType"
  | "inputMode"
  | "autoComplete"
  | "mask"
  | "aria-describedby"
> {
  /** How many characters the code has. */
  length: number;
  /**
   * The slots in groups, as the code is printed where the person reads it:
   * `[3, 3, 3]` for "418 207 935". The groups add up to `length`. One group
   * by default.
   */
  groups?: ReadonlyArray<number>;
  /** Called with the code as it changes: each keystroke, paste and autofill. */
  onValueChange?: (value: string) => void;
  /** Called once every slot is filled, by typing, a paste or autofill. */
  onValueComplete?: (value: string) => void;
  /**
   * `md` in a form among other fields; `lg` as the one thing on a page.
   * @default "md"
   */
  size?: "md" | "lg";
  /** Focuses the first slot on mount, for a page that exists to take a code. */
  autoFocus?: boolean;
  /**
   * Marks every slot invalid, such as after the code was refused. Inside a
   * `Field`, its `error` does the same.
   */
  invalid?: boolean;
  /** Names the field when no `Field` or `<label>` does. */
  "aria-label"?: string;
  /**
   * Names each slot after the first, which takes the field's label. Defaults
   * to "Digit 2 of 9" for a numeric code, "Character 2 of 9" otherwise.
   */
  slotLabel?: (index: number, length: number) => string;
  xstyle?: stylex.StyleXStyles;
}

/**
 * A one-time code, a slot per character: a code a TV or an email shows. It
 * takes the numeric keyboard on a phone for a numeric code and offers the
 * code iOS and Android read from a message (`autocomplete="one-time-code"`).
 * Typing moves to the next slot, Backspace to the one before, and a paste
 * or an autofill anywhere fills every slot, dropping spaces and dashes.
 * Inside a `Field` it takes the field's label and error.
 */
export function CodeField({
  length,
  groups = [length],
  onValueChange,
  onValueComplete,
  size = "md",
  autoFocus = false,
  invalid = false,
  validationType = "numeric",
  "aria-label": label,
  slotLabel = (index, total) =>
    `${validationType === "numeric" ? "Digit" : "Character"} ${index + 1} of ${total}`,
  xstyle,
  ...root
}: CodeFieldProps) {
  const labelId = useId();
  // Grouped, a group's slots join into one box, the way the code is printed:
  // a phone has room for nine joined slots where nine apart are too narrow.
  const joined = groups.length > 1;
  const spans: Array<{ start: number; size: number }> = [];
  let at = 0;
  for (const group of groups) {
    spans.push({ start: at, size: group });
    at += group;
  }
  const slot = (state: OTPField.Input.State, place?: stylex.StyleXStyles) =>
    stylex.props(
      s.slot,
      slotSizes[size],
      place,
      state.filled && s.filled,
      (invalid || state.valid === false) && s.invalid,
      state.disabled && s.disabled,
      state.readOnly && s.readOnly,
    );
  return (
    <>
      {label !== undefined && (
        <span id={labelId} hidden>
          {label}
        </span>
      )}
      <OTPField.Root
        {...root}
        length={length}
        validationType={validationType}
        // Spaces and dashes are how a code is printed, not part of it.
        normalizeValue={(value) => value.replaceAll(/[\s-]/g, "")}
        {...(onValueChange ? { onValueChange: (v) => onValueChange(v) } : {})}
        {...(onValueComplete
          ? { onValueComplete: (v) => onValueComplete(v) }
          : {})}
        {...(label === undefined ? {} : { "aria-labelledby": labelId })}
        {...stylex.props(s.root, xstyle)}
      >
        {spans.map(({ start, size: count }, group) => (
          <span
            // oxlint-disable-next-line react/no-array-index-key -- a group is its place.
            key={group}
            {...stylex.props(
              joined ? s.group : s.loose,
              // As wide as its slots at their widest, so the space between
              // groups stays the printed space on a wide page.
              s.span(count * slotWidths[size] + (joined ? 0 : (count - 1) * 6)),
            )}
          >
            {Array.from({ length: count }, (_, offset) => {
              const index = start + offset;
              const place = !joined
                ? undefined
                : count === 1
                  ? undefined
                  : offset === 0
                    ? s.first
                    : offset === count - 1
                      ? s.last
                      : s.middle;
              return (
                <OTPField.Input
                  key={index}
                  // The first slot is named by the field's label, or
                  // `aria-label` through the root; the rest say where they are.
                  {...(index > 0
                    ? { "aria-label": slotLabel(index, length) }
                    : label === undefined
                      ? {}
                      : { "aria-labelledby": labelId })}
                  {...(index === 0 && autoFocus ? { autoFocus: true } : {})}
                  {...(invalid ? { "aria-invalid": true } : {})}
                  className={(state) => slot(state, place).className}
                  style={(state) => slot(state, place).style}
                />
              );
            })}
          </span>
        ))}
      </OTPField.Root>
    </>
  );
}

const s = stylex.create({
  root: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    width: "100%",
    minWidth: 0,
  },
  // The gap between groups is the space the printed code has.
  group: { display: "flex", flexGrow: 1, flexShrink: 1, minWidth: 0 },
  span: (maxWidth: number) => ({ maxWidth }),
  loose: {
    display: "flex",
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    gap: 6,
  },
  // Joined slots share their borders: each after the first draws over the
  // one before's right edge, and the focused one rises above both.
  first: { borderEndEndRadius: 0, borderStartEndRadius: 0 },
  middle: { borderRadius: 0, marginInlineStart: -1 },
  last: {
    borderEndStartRadius: 0,
    borderStartStartRadius: 0,
    marginInlineStart: -1,
  },
  slot: {
    boxSizing: "border-box",
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    margin: 0,
    padding: 0,
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeStrong,
    backgroundColor: color.surfaceCanvas,
    color: color.textPrimary,
    caretColor: color.accentSolid,
    fontFamily: font.mono,
    fontVariantNumeric: "tabular-nums",
    textAlign: "center",
    position: "relative",
    zIndex: { default: 0, ":focus": 1 },
    // Focus shows on any focus, not only the keyboard's: the slot that takes
    // the next character must be plain to a finger too.
    outlineStyle: { default: "none", ":focus": "solid" },
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: 1,
    transitionProperty: "border-color, background-color",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
  },
  filled: { borderColor: color.strokeDefault },
  invalid: {
    borderColor: color.dangerSolid,
    outlineColor: color.dangerSolid,
  },
  disabled: {
    backgroundColor: color.surfaceSunken,
    borderColor: color.strokeSubtle,
    color: color.textDisabled,
    cursor: "not-allowed",
  },
  readOnly: {
    backgroundColor: color.surfaceSunken,
    borderColor: color.strokeDefault,
  },
});

const slotWidths = { md: 40, lg: 48 } as const;

// 16px or more at every size, so iOS does not zoom into a slot on focus.
const slotSizes = stylex.create({
  md: {
    maxWidth: 40,
    height: { default: 40, [media.coarse]: 44 },
    fontSize: 18,
  },
  lg: {
    maxWidth: 48,
    height: { default: 52, [media.coarse]: 56 },
    fontSize: 24,
  },
});
