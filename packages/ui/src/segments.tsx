"use client";

import { Field as BaseField } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { useRef, useState } from "react";
import type {
  ChangeEvent,
  KeyboardEvent,
  PointerEvent,
  ReactNode,
} from "react";

import { control, controlSize } from "./control.ts";
import type { ControlSize } from "./control.ts";
import { color, radius } from "./tokens.stylex.ts";

// Typed segments, shared by TimeField and DurationField. A field is a control
// box, the height of an Input, holding a row of segments: each a spin button
// that takes digits or a word from the keyboard and steps with the arrow
// keys. A segment collects digits until it is complete or no further digit
// could fit, then moves focus to the next segment, so typing 4, 3, 0 into a
// time fills 4:30. Each segment is a text input, so a phone opens its
// keyboard: numeric for digits, text for a word such as AM or PM.

/**
 * A field's segments as state, kept in step with a string value. While the
 * value is controlled, a new value from outside resets the segments unless
 * they already write it, so a half-typed field that writes `null` keeps its
 * digits when its owner passes the `null` back.
 */
export function useSegmentState<S>(
  value: string | null | undefined,
  defaultValue: string | null,
  read: (value: string | null) => S,
  write: (segments: S) => string | null,
  onValueChange: ((value: string | null) => void) | undefined,
): [S, (next: S) => void] {
  const [segments, setSegments] = useState(() =>
    read(value === undefined ? defaultValue : value),
  );
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (value !== undefined && write(segments) !== value) {
      setSegments(read(value));
    }
  }
  const update = (next: S) => {
    const before = write(segments);
    const after = write(next);
    setSegments(next);
    if (after !== before) {
      onValueChange?.(after);
    }
  };
  return [segments, update];
}

/** What a segment is drawn with, from the field around it. */
export interface SegmentGroupState {
  disabled: boolean;
  invalid: boolean;
}

export interface SegmentGroupProps {
  size: ControlSize;
  disabled: boolean;
  readOnly: boolean;
  /** Invalid by the field's own rule, such as a time outside its range. */
  invalid: boolean;
  "aria-label": string | undefined;
  /** Submits `hiddenValue` under this name, or the surrounding Field's. */
  name: string | undefined;
  hiddenValue: string;
  xstyle: stylex.StyleXStyles | undefined;
  children: (state: SegmentGroupState) => ReactNode;
}

/**
 * The control box around the segments: a group named by the Field's label,
 * or `aria-label`, and described by its description and error. It takes the
 * Field's disabled state and validity, and shows the focus ring while any
 * segment has focus.
 */
export function SegmentGroup({
  size,
  disabled,
  readOnly,
  invalid,
  "aria-label": ariaLabel,
  name,
  hiddenValue,
  xstyle,
  children,
}: SegmentGroupProps) {
  return (
    <BaseField.Control
      disabled={disabled}
      {...(name === undefined ? {} : { name })}
      {...(ariaLabel === undefined ? {} : { "aria-label": ariaLabel })}
      render={(props, state) => {
        const {
          disabled: _disabled,
          name: fieldName,
          value: _value,
          defaultValue: _defaultValue,
          autoFocus: _autoFocus,
          "aria-invalid": _invalid,
          ...group
          // The control's props are typed as an element's, but carry an
          // input's: what a div must not take is dropped here.
        } = props as typeof props & {
          disabled?: boolean;
          name?: string;
          value?: unknown;
        };
        const off = state.disabled;
        const bad = invalid || state.valid === false;
        return (
          <div
            {...group}
            role="group"
            {...(off ? { "aria-disabled": true } : {})}
            {...stylex.props(
              control.box,
              controlSize[size],
              s.group,
              groupPadding[size],
              readOnly && control.readOnly,
              bad && control.invalid,
              off && control.disabled,
              control.ringWithin,
              xstyle,
            )}
            onPointerDown={off ? undefined : focusFirst}
          >
            {children({ disabled: off, invalid: bad })}
            {fieldName !== undefined && (
              <input
                type="hidden"
                name={fieldName}
                value={hiddenValue}
                disabled={off}
              />
            )}
          </div>
        );
      }}
    />
  );
}

// A press on the box outside the segments focuses the first empty segment,
// or else the first, as a press beside the text of an input focuses it.
function focusFirst(event: PointerEvent<HTMLDivElement>) {
  const target = event.target;
  if (!(target instanceof Element) || target.closest("[data-segment]")) {
    return;
  }
  const segments = [
    ...event.currentTarget.querySelectorAll<HTMLInputElement>("[data-segment]"),
  ];
  const first = segments.find((segment) => segment.value === "") ?? segments[0];
  if (!first) {
    return;
  }
  event.preventDefault();
  first.focus();
}

// Moves focus to the segment before or after this one in the group.
function move(from: HTMLInputElement, by: 1 | -1) {
  const group = from.closest('[role="group"]');
  if (!group) {
    return;
  }
  const segments = [
    ...group.querySelectorAll<HTMLInputElement>("[data-segment]"),
  ];
  segments[segments.indexOf(from) + by]?.focus();
}

/** Text between segments, such as a time's colon or a duration's unit. */
export function SegmentLiteral({
  children,
  unit = false,
  apart = false,
}: {
  children: ReactNode;
  /** A unit after its number, set close to it. */
  unit?: boolean;
  /** Leaves room before the next segment. */
  apart?: boolean;
}) {
  return (
    <span
      aria-hidden
      {...stylex.props(s.literal, unit && s.unit, apart && s.apart)}
    >
      {children}
    </span>
  );
}

export interface SegmentProps {
  /** Names the spin button, such as "Hours". */
  label: string;
  /** What the segment shows; empty while it holds nothing. */
  text: string;
  /** Shown while the segment is empty. */
  placeholder: string;
  /**
   * The widest text the segment shows, so it keeps its width as it fills.
   * Without it the segment is as wide as its text.
   */
  widest?: string;
  /** The segment's number, for assistive technology. */
  value: number | null;
  min: number;
  max: number;
  /** What a screen reader says for the value. */
  valueText: string;
  /**
   * Makes a segment of digits: typed digits build a number from `min` to
   * `max`, which this receives.
   */
  onType?: (value: number) => void;
  /**
   * Makes a segment of words, such as AM and PM: receives each typed
   * character, and returns true when it set the segment.
   */
  onLetter?: (letter: string) => boolean;
  /** Up Arrow and Down Arrow. */
  onStep: (direction: 1 | -1) => void;
  /** Backspace and Delete. */
  onClear: () => void;
  disabled: boolean;
  readOnly: boolean;
  invalid: boolean;
}

/** One typed segment: a spin button inside a SegmentGroup. */
export function Segment({
  label,
  text,
  placeholder,
  widest,
  value,
  min,
  max,
  valueText,
  onType,
  onLetter,
  onStep,
  onClear,
  disabled,
  readOnly,
  invalid,
}: SegmentProps) {
  // The digits typed since the segment took focus, and what to show for them
  // while they are not yet a number the segment takes, such as the 0 of 04
  // in an hour from 1 to 12.
  const typed = useRef("");
  const [pending, setPending] = useState<string | null>(null);
  const digits = String(max).length;
  const shown = pending ?? text;

  const reset = () => {
    typed.current = "";
    setPending(null);
  };

  const type = (input: HTMLInputElement, char: string) => {
    if (onType && /^\d$/.test(char)) {
      let run = typed.current + char;
      if (Number(run) > max) {
        run = char;
      }
      const number = Number(run);
      // Complete at its full width, or when another digit could only pass
      // `max`: a 4 in an hour from 0 to 23 is 4, not the start of 40.
      const done = run.length >= digits || number * 10 > max;
      typed.current = done ? "" : run;
      if (number >= min) {
        setPending(null);
        onType(number);
        if (done) {
          move(input, 1);
        }
      } else {
        setPending(done ? null : run);
      }
      return;
    }
    if (onLetter) {
      if (onLetter(char)) {
        move(input, 1);
      }
      return;
    }
    // A colon, a space or a unit's letter after a number moves on early.
    if (shown !== "") {
      reset();
      move(input, 1);
    }
  };

  const clear = (input: HTMLInputElement, back: boolean) => {
    if (shown === "") {
      if (back) {
        move(input, -1);
      }
      return;
    }
    reset();
    onClear();
  };

  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const input = event.currentTarget;
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowRight": {
        event.preventDefault();
        reset();
        const rtl = getComputedStyle(input).direction === "rtl";
        move(input, (event.key === "ArrowRight") === rtl ? -1 : 1);
        return;
      }
      case "ArrowUp":
      case "ArrowDown": {
        event.preventDefault();
        reset();
        if (!readOnly) {
          onStep(event.key === "ArrowUp" ? 1 : -1);
        }
        return;
      }
      case "Backspace":
      case "Delete": {
        event.preventDefault();
        if (!readOnly) {
          clear(input, event.key === "Backspace");
        }
        return;
      }
    }
    if (event.key.length === 1) {
      event.preventDefault();
      if (!readOnly) {
        type(input, event.key);
      }
    }
  };

  // A phone's keyboard may send no key to keydown, so its characters arrive
  // here instead. The input stays controlled: the text it would have taken
  // is read for the character, then replaced by the segment's own.
  const change = (event: ChangeEvent<HTMLInputElement>) => {
    if (readOnly) {
      return;
    }
    const native = event.nativeEvent;
    const kind = "inputType" in native ? String(native.inputType) : "";
    if (kind.startsWith("delete")) {
      clear(event.currentTarget, true);
      return;
    }
    const data =
      "data" in native && typeof native.data === "string"
        ? native.data
        : event.currentTarget.value;
    const char = data.at(-1);
    if (char !== undefined) {
      type(event.currentTarget, char);
    }
  };

  return (
    <span {...stylex.props(s.cell)}>
      <span aria-hidden {...stylex.props(s.text, s.sizer)}>
        {widest ?? (shown === "" ? placeholder : shown)}
      </span>
      <input
        data-segment=""
        type="text"
        role="spinbutton"
        aria-label={label}
        {...(value === null || pending !== null
          ? {}
          : { "aria-valuenow": value })}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuetext={
          pending === null ? (text === "" ? "Empty" : valueText) : pending
        }
        {...(invalid ? { "aria-invalid": true } : {})}
        inputMode={onType ? "numeric" : "text"}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        value={shown}
        placeholder={placeholder}
        disabled={disabled}
        readOnly={readOnly}
        onKeyDown={keyDown}
        onChange={change}
        onFocus={reset}
        onBlur={reset}
        {...stylex.props(
          s.text,
          s.input,
          onLetter !== undefined && s.word,
          disabled && s.disabled,
        )}
      />
    </span>
  );
}

const s = stylex.create({
  group: {
    display: "flex",
    alignItems: "center",
    flexWrap: "nowrap",
    overflow: "hidden",
    cursor: "text",
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },
  // The hidden sizer holds the widest text, so the cell is as wide as it,
  // and the input lies over the cell.
  // At least 24px each way, the smallest target a pointer is given.
  cell: {
    position: "relative",
    display: "inline-block",
    flexShrink: 0,
    minWidth: 24,
  },
  text: {
    display: "block",
    boxSizing: "border-box",
    minHeight: 24,
    paddingBlock: 2,
    paddingInline: 2,
    fontFamily: "inherit",
    fontSize: "inherit",
    lineHeight: "inherit",
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "pre",
  },
  sizer: { visibility: "hidden" },
  input: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    minWidth: 0,
    margin: 0,
    borderWidth: 0,
    borderRadius: `calc(${radius.control} - 2px)`,
    outlineStyle: "none",
    backgroundColor: {
      default: "transparent",
      ":focus": color.surfaceSelected,
    },
    color: "inherit",
    caretColor: "transparent",
    textAlign: "end",
    cursor: "default",
    touchAction: "manipulation",
    WebkitTapHighlightColor: "transparent",
    "::placeholder": { color: color.textMuted, opacity: 1 },
    "::selection": { backgroundColor: "transparent" },
  },
  word: { textAlign: "center" },
  disabled: {
    color: color.textDisabled,
    WebkitTextFillColor: color.textDisabled,
    opacity: 1,
    cursor: "not-allowed",
    "::placeholder": { color: color.textDisabled },
  },
  literal: { flexShrink: 0, color: color.textMuted, whiteSpace: "pre" },
  // A duration's unit sits close to its number and apart from the next.
  unit: { paddingInlineStart: 2 },
  apart: { paddingInlineEnd: 8 },
});

// Two pixels less than the box's own padding, which the segments' own
// padding makes up, so a field's first digit lines up with an Input's text.
const groupPadding = stylex.create({
  sm: { paddingInline: 6 },
  md: { paddingInline: 8 },
  lg: { paddingInline: 10 },
});
