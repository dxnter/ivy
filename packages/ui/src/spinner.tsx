import type * as stylex from "@stylexjs/stylex";

import { defineIcon, Icon } from "./icon.tsx";
import type { IconSize, IconTone } from "./icon.tsx";

// A faint full ring with a quarter arc running round it, on the set's grid.
const ring = defineIcon({
  name: "spinner",
  nodes: [
    ["circle", { cx: 12, cy: 12, r: 9, strokeOpacity: 0.25 }],
    ["path", { d: "M21 12a9 9 0 0 0-9-9" }],
  ],
});

export interface SpinnerProps {
  /**
   * `md` is 16px.
   * @default "md"
   */
  size?: IconSize | number;
  /** @default "inherit" */
  tone?: IconTone;
  /**
   * Names the work for a reader, for a spinner that stands alone. Without one
   * it is decorative, as inside a button that already reports it is busy.
   */
  label?: string;
  xstyle?: stylex.StyleXStyles;
}

/** A small turning ring for work in progress. */
export function Spinner({
  size = "md",
  tone = "inherit",
  label,
  xstyle,
}: SpinnerProps) {
  return (
    <Icon
      icon={ring}
      size={size}
      weight="bold"
      tone={tone}
      spin
      {...(label === undefined ? {} : { label })}
      {...(xstyle === undefined ? {} : { xstyle })}
    />
  );
}
