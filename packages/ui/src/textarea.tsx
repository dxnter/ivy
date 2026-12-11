"use client";

import { Field as BaseField } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import type { ComponentProps } from "react";

import { control } from "./control.ts";
import { focus } from "./focus.ts";
import { media } from "./media.stylex.ts";
import { color, radius, text } from "./tokens.stylex.ts";

export interface TextareaProps extends Omit<
  ComponentProps<typeof BaseField.Control>,
  "className" | "style" | "render" | "type"
> {
  /** Visible lines before it scrolls. The person can drag it taller. */
  rows?: number;
  xstyle?: stylex.StyleXStyles;
}

/**
 * Multi-line text. Inside a `Field` it takes the field's label, description,
 * disabled state and validity, as `Input` does, and it looks read-only when
 * `readOnly`, as `Input` does.
 */
export function Textarea({ rows = 3, xstyle, ...props }: TextareaProps) {
  const styled = (state: BaseField.Control.State) =>
    stylex.props(
      s.textarea,
      props.readOnly && control.readOnly,
      state.valid === false && s.invalid,
      state.disabled && s.disabled,
      focus.ring,
      xstyle,
    );
  return (
    <BaseField.Control
      {...props}
      render={<textarea rows={rows} />}
      className={(state) => styled(state).className}
      style={(state) => styled(state).style}
    />
  );
}

const s = stylex.create({
  textarea: {
    display: "block",
    boxSizing: "border-box",
    width: "100%",
    minWidth: 0,
    paddingBlock: 6,
    paddingInline: 10,
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeStrong,
    backgroundColor: color.surfaceCanvas,
    color: color.textPrimary,
    fontFamily: "inherit",
    fontSize: {
      default: text.bodySize,
      [media.coarse]: 16,
    },
    lineHeight: text.bodyLeading,
    resize: "vertical",
    "::placeholder": { color: color.textMuted },
  },
  invalid: { borderColor: color.dangerSolid },
  disabled: {
    backgroundColor: color.surfaceSunken,
    borderColor: color.strokeSubtle,
    color: color.textDisabled,
    cursor: "not-allowed",
    resize: "none",
  },
});
