import * as stylex from "@stylexjs/stylex";

import { color, radius, shadow, size, text } from "./tokens.stylex.ts";

// The segmented look that SegmentedControl and segmented Tabs share: a sunken
// track holding the options, with a raised thumb behind the chosen one. The
// two differ in meaning, not in look (see decision 0012), so they draw from
// one set of styles and cannot drift apart.

export const segmented = stylex.create({
  track: {
    boxSizing: "border-box",
    gap: 2,
    padding: 2,
    borderRadius: radius.control,
    backgroundColor: color.surfaceSunken,
    boxShadow: `inset 0 0 0 1px ${color.strokeSubtle}`,
  },
  // Position and size come from the component, which knows where the chosen
  // option is.
  thumb: {
    borderRadius: `calc(${radius.control} - 2px)`,
    backgroundColor: color.surfaceRaised,
    boxShadow: `${shadow.raised}, inset 0 0 0 1px ${color.strokeSubtle}`,
  },
});

// Each option is the track's height less its 2px padding, so the whole
// control is exactly as tall as a Button or Input of the same size.
export const segmentedSize = stylex.create({
  sm: {
    minHeight: `calc(${size.controlSm} - 4px)`,
    paddingInline: 8,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    borderRadius: `calc(${radius.control} - 2px)`,
  },
  md: {
    minHeight: `calc(${size.controlMd} - 4px)`,
    paddingInline: 12,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    borderRadius: `calc(${radius.control} - 2px)`,
  },
  lg: {
    minHeight: `calc(${size.controlLg} - 4px)`,
    paddingInline: 14,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    borderRadius: `calc(${radius.control} - 2px)`,
  },
});
