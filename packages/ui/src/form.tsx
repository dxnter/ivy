"use client";

import { Form as BaseForm } from "@base-ui/react/form";
import * as stylex from "@stylexjs/stylex";
import type { ComponentProps } from "react";

export interface FormProps
  extends Omit<
    ComponentProps<typeof BaseForm>,
    "className" | "style" | "render"
  > {
  xstyle?: stylex.StyleXStyles;
}

/**
 * A form that validates its fields: on submit, each invalid field shows its
 * message and the first one takes focus. `errors` maps field names to
 * messages from the server.
 */
export function Form({ xstyle, ...props }: FormProps) {
  return <BaseForm {...props} {...stylex.props(s.form, xstyle)} />;
}

const s = stylex.create({
  form: { display: "flex", flexDirection: "column", gap: 16 },
});
