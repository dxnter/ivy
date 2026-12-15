"use client";

import { Field as BaseField } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { choice } from "./choice.ts";
import { color, text } from "./tokens.stylex.ts";

export interface SettingRowProps {
  /**
   * Names the setting. It also names a control that takes a `Field` label,
   * such as a Select, an Input or a SegmentedControl.
   */
  label: ReactNode;
  /** What the setting does or when it applies, under the label. */
  description?: ReactNode;
  /**
   * Dims the label and disables a control that takes a `Field` label. A
   * Button takes its own `disabled`.
   */
  disabled?: boolean;
  /** The control, at the end of the row. */
  children: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

/**
 * One setting with a control other than a switch: a label and description
 * at the start, and a Select, a SegmentedControl or a Button at the end. It
 * is laid out as a Switch is, so the two line up in one Section.
 */
export function SettingRow({
  label,
  description,
  disabled = false,
  children,
  xstyle,
}: SettingRowProps) {
  // A Field underneath, so a control that takes a Field label is named by
  // the label and described by the description, as inside `Field`.
  return (
    <BaseField.Root disabled={disabled} {...stylex.props(s.row, xstyle)}>
      <div {...stylex.props(choice.root, s.text)}>
        <BaseField.Label
          {...stylex.props(s.label, disabled && choice.labelDisabled)}
        >
          {label}
        </BaseField.Label>
        {description != null && (
          <BaseField.Description {...stylex.props(choice.description)}>
            {description}
          </BaseField.Description>
        )}
      </div>
      <div {...stylex.props(s.control)}>{children}</div>
    </BaseField.Root>
  );
}

const s = stylex.create({
  // The control sits beside the text while the text keeps 200px; on a row
  // too narrow for both, as on a phone with a wide control, it wraps under
  // the text.
  row: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 16,
    rowGap: 8,
    minWidth: 0,
  },
  text: { flexGrow: 1, flexBasis: 200 },
  // Switch's label type, without its 44px touch height and its pointer: this
  // label is not the thing pressed.
  label: {
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    color: color.textPrimary,
  },
  control: { display: "flex", flexShrink: 0, maxWidth: "100%", minWidth: 0 },
});
