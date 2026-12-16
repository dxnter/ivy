"use client";

import { Radio, RadioGroup } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";

import { focus } from "./focus.ts";
import { iconCheck } from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { color } from "./tokens.stylex.ts";
import { useControlled } from "./use-controlled.ts";

/**
 * A color a person can give a label or a category: one of the six data
 * colors charts use, or `dataOther`, their gray. Each is the name of a
 * token in `color`, so an app stores the name and draws the label with that
 * token, which follows the theme.
 */
export type SwatchSlot =
  | "data1"
  | "data2"
  | "data3"
  | "data4"
  | "data5"
  | "data6"
  | "dataOther";

/** Every slot, in the charts' order, with the gray last. */
export const swatchSlots: ReadonlyArray<SwatchSlot> = [
  "data1",
  "data2",
  "data3",
  "data4",
  "data5",
  "data6",
  "dataOther",
];

// The name each swatch is announced by, in plain words.
const names: Readonly<Record<SwatchSlot, string>> = {
  data1: "Blue",
  data2: "Green",
  data3: "Purple",
  data4: "Teal",
  data5: "Gold",
  data6: "Pink",
  dataOther: "Gray",
};

export interface SwatchPickerProps {
  /**
   * Names the group for assistive technology, such as "Label color". Inside
   * a `Field`, the field's label names it instead.
   */
  label?: string;
  /** The chosen slot. */
  value?: SwatchSlot | null;
  defaultValue?: SwatchSlot | null;
  onValueChange?: (value: SwatchSlot) => void;
  /**
   * The slots to offer, in order. Leave out a color that would clash with
   * the meaning of something nearby.
   * @default swatchSlots
   */
  slots?: ReadonlyArray<SwatchSlot>;
  /**
   * `sm` is 20px swatches for a menu or a dense form, `md` 24px.
   * @default "md"
   */
  size?: "sm" | "md";
  disabled?: boolean;
  xstyle?: stylex.StyleXStyles;
}

/**
 * A choice of color for a label or a category, from the data colors charts
 * use, so whatever a person picks keeps its contrast in light and dark. It
 * is a radio group: Tab reaches the chosen swatch, the arrow keys move the
 * choice, and each swatch is announced by its color's name.
 */
export function SwatchPicker({
  label,
  value: valueProp,
  defaultValue = null,
  onValueChange,
  slots = swatchSlots,
  size = "md",
  disabled = false,
  xstyle,
}: SwatchPickerProps) {
  const [value, setValue] = useControlled<SwatchSlot | null>(
    valueProp,
    defaultValue,
  );
  return (
    <RadioGroup
      {...(label === undefined ? {} : { "aria-label": label })}
      value={value}
      onValueChange={(next) => {
        if (typeof next !== "string" || !isSlot(next)) {
          return;
        }
        setValue(next);
        onValueChange?.(next);
      }}
      disabled={disabled}
      {...stylex.props(s.group, gaps[size], xstyle)}
    >
      {slots.map((slot) => (
        <Radio.Root
          key={slot}
          value={slot}
          aria-label={names[slot]}
          {...stylex.props(
            s.swatch,
            sizes[size],
            fills[slot],
            disabled && s.disabled,
            value === slot && s.chosen,
            focus.ring,
          )}
        >
          <Radio.Indicator {...stylex.props(s.indicator)}>
            <Icon
              icon={iconCheck}
              size={size === "sm" ? "xs" : "sm"}
              weight="bold"
            />
          </Radio.Indicator>
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}

function isSlot(value: string): value is SwatchSlot {
  return Object.hasOwn(names, value);
}

const s = stylex.create({
  group: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    // Room for the chosen swatch's ring and the focus ring, 4px outside it.
    padding: 4,
    margin: -4,
  },
  swatch: {
    position: "relative",
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    boxSizing: "border-box",
    padding: 0,
    borderWidth: 0,
    borderRadius: 999,
    cursor: "pointer",
    // The colors are the point: a forced-colors theme keeps them.
    forcedColorAdjust: "none",
    WebkitTapHighlightColor: "transparent",
    // On a touch screen the swatch answers across 44px; the gap between
    // swatches keeps those areas apart.
    "::before": {
      content: '""',
      position: "absolute",
      inset: { default: 0, [media.coarse]: "calc((100% - 44px) / 2)" },
      borderRadius: 999,
    },
    // The chosen swatch's ring: its own color, 2px clear of it, where the
    // focus ring also draws, so a focused swatch shows the focus color.
    "::after": {
      content: '""',
      position: "absolute",
      inset: -4,
      borderRadius: 999,
      borderWidth: 2,
      borderStyle: "solid",
      // A mouse over a swatch not chosen draws the ring in a quiet gray,
      // and so does a press.
      borderColor: {
        default: "transparent",
        ":hover": { default: null, [media.hover]: color.strokeStrong },
        ":active": color.strokeStrong,
      },
      pointerEvents: "none",
    },
  },
  chosen: { "::after": { borderColor: "currentColor" } },
  // Checked, the swatch is cut out in the canvas color: at least 3.3:1
  // against every slot in light, and 3.4:1 in dark.
  indicator: {
    display: "grid",
    placeItems: "center",
    color: color.surfaceCanvas,
  },
  // Faded, and no ring answers the pointer.
  disabled: {
    cursor: "not-allowed",
    opacity: 0.5,
    "::after": { borderColor: "transparent" },
  },
});

const sizes = stylex.create({
  sm: { width: 20, height: 20 },
  md: { width: 24, height: 24 },
});

// 8px apart with a mouse, and a 44px pitch on a touch screen.
const gaps = stylex.create({
  sm: { gap: { default: 8, [media.coarse]: 24 } },
  md: { gap: { default: 8, [media.coarse]: 20 } },
});

// The swatch's text color is its fill, so the ring takes it as currentColor.
const fills = stylex.create({
  data1: { backgroundColor: color.data1, color: color.data1 },
  data2: { backgroundColor: color.data2, color: color.data2 },
  data3: { backgroundColor: color.data3, color: color.data3 },
  data4: { backgroundColor: color.data4, color: color.data4 },
  data5: { backgroundColor: color.data5, color: color.data5 },
  data6: { backgroundColor: color.data6, color: color.data6 },
  dataOther: { backgroundColor: color.dataOther, color: color.dataOther },
});
