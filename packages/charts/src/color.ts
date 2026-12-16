// Chart colors come only from Ivy's tokens. Marks are drawn by Recharts and
// by hand in SVG, where a color is an attribute rather than a StyleX style,
// so they name the custom properties directly: decision 0007 keeps those
// names stable for exactly this.

/**
 * A slot in Ivy's data palette: the six categorical series colors, used in
 * order and never cycled, or `"other"`, the reserved gray for whatever does
 * not get a slot of its own.
 */
export type DataSlot = 1 | 2 | 3 | 4 | 5 | 6 | "other";

/**
 * Any color a chart may draw a mark in: a data slot, the diverging pair for
 * a change that is neither good nor bad, `"muted"` for context such as a
 * previous period, or a semantic status color.
 */
export type ChartColor =
  | DataSlot
  | "rise"
  | "fall"
  | "muted"
  | "warning"
  | "danger"
  | "success";

const numberedSlots = [
  1, 2, 3, 4, 5, 6,
] as const satisfies ReadonlyArray<DataSlot>;

/** The number of categorical slots before `"other"`. */
export const slotCount = numberedSlots.length;

const custom = (name: string) => `var(--ivy-${name})`;

/** The CSS color for a chart color, as a `var()` reference. */
export function chartColor(value: ChartColor): string {
  switch (value) {
    case "other":
      return custom("data-other");
    case "rise":
      return custom("data-rise");
    case "fall":
      return custom("data-fall");
    case "muted":
      return custom("text-muted");
    case "warning":
    case "danger":
    case "success":
      return custom(`${value}-text`);
    default:
      return custom(`data-${value}`);
  }
}

/**
 * The slot for the item at `index` (from zero) in a fixed order: slots one
 * to six, then `"other"` for the rest. Colors never repeat, so two items
 * never share a color by accident.
 */
export function slotAt(index: number): DataSlot {
  return numberedSlots[index] ?? "other";
}

/** A step of the sequential ramp, 1 to 5, for heatmaps. */
export function rampColor(step: number): string {
  return custom(`data-ramp-${Math.min(5, Math.max(1, Math.round(step)))}`);
}

/** Interface colors a chart draws with, as `var()` references. */
export const ink = {
  // The surface a chart usually sits on: a card. Rings around markers and
  // gaps between slices take it, so marks stay apart where they touch.
  surface: custom("surface-raised"),
  selected: custom("surface-selected"),
  hover: custom("surface-hover"),
  text: custom("text-primary"),
  secondary: custom("text-secondary"),
  muted: custom("text-muted"),
  grid: custom("stroke-subtle"),
  axis: custom("stroke-default"),
  strong: custom("stroke-strong"),
  focus: custom("focus"),
} as const;
