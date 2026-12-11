import type { ChromaticSpec, NeutralSpec } from "./scale.ts";

// The options on the color page. Each is a starting point to judge by eye,
// not a final value; the chosen ones become Ivy's tokens.

export const neutrals = {
  cool: { label: "Cool", spec: { hue: 255, chroma: 0.01 } },
  slate: { label: "Slate", spec: { hue: 258, chroma: 0.02 } },
  pure: { label: "Pure", spec: { hue: 0, chroma: 0 } },
  warm: { label: "Warm", spec: { hue: 70, chroma: 0.008 } },
} as const satisfies Record<string, { label: string; spec: NeutralSpec }>;

// "Current" is the personal site's primary-500. "Deep" is dark enough to carry
// white text; the other two carry dark text.
export const brands = {
  current: {
    label: "Current",
    spec: { hue: 47.6, solid: { l: 0.705, c: 0.187 } },
  },
  deep: { label: "Deep", spec: { hue: 44, solid: { l: 0.575, c: 0.19 } } },
  bright: { label: "Bright", spec: { hue: 55, solid: { l: 0.76, c: 0.165 } } },
} as const satisfies Record<string, { label: string; spec: ChromaticSpec }>;

const success: ChromaticSpec = { hue: 152, solid: { l: 0.66, c: 0.15 } };
const info: ChromaticSpec = { hue: 252, solid: { l: 0.62, c: 0.17 } };

// Two ways to keep warning and danger clear of the orange: amber and red sit
// closer to it; yellow and crimson move both further away.
export const statuses = {
  amberRed: {
    label: "Amber and red",
    spec: {
      success,
      warning: { hue: 75, solid: { l: 0.79, c: 0.16 } },
      danger: { hue: 27, solid: { l: 0.58, c: 0.21 } },
      info,
    },
  },
  yellowCrimson: {
    label: "Yellow and crimson",
    spec: {
      success,
      warning: { hue: 95, solid: { l: 0.85, c: 0.17 } },
      danger: { hue: 14, solid: { l: 0.58, c: 0.21 } },
      info,
    },
  },
} as const satisfies Record<
  string,
  {
    label: string;
    spec: Record<"success" | "warning" | "danger" | "info", ChromaticSpec>;
  }
>;

export type NeutralName = keyof typeof neutrals;
export type BrandName = keyof typeof brands;
export type StatusName = keyof typeof statuses;

export interface Choice {
  readonly neutral: NeutralName;
  readonly brand: BrandName;
  readonly status: StatusName;
  readonly data: DataPaletteName;
  readonly diverging: DivergingName;
}

// The choice recorded in docs/design/decisions/0006-color-scales.md.
export const chosen: Choice = {
  neutral: "cool",
  brand: "current",
  status: "yellowCrimson",
  data: "brandReserved",
  diverging: "blueGold",
};

// Categorical series colors, at one lightness and chroma per theme so no
// series outweighs another. "Brand first" spends the orange on the first
// series on purpose; "Brand reserved" leaves it out so a series never reads as
// the accent.
export const dataPalettes = {
  brandFirst: { label: "Brand first", hues: [47, 252, 168, 305, 95, 345] },
  brandReserved: {
    label: "Brand reserved",
    hues: [252, 168, 305, 205, 95, 345],
  },
} as const;

export type DataPaletteName = keyof typeof dataPalettes;

export const dataSeries = {
  light: { l: 0.62, c: 0.15 },
  dark: { l: 0.72, c: 0.14 },
} as const;

// Two hues for a change either way that is neither good nor bad, such as a
// share that rose or fell against last year. They sit at the series'
// lightness and chroma, so a bar either side weighs the same. Each pairs a
// blue with a warm hue: the blue and yellow axis is the one that survives
// protanopia and deuteranopia, and green against red would read as good and
// bad. They differ in how far the warm side keeps from the brand orange.
export const divergingPairs = {
  blueGold: { label: "Blue and gold", rise: 252, fall: 85 },
  indigoOchre: { label: "Indigo and ochre", rise: 270, fall: 78 },
  blueAmber: { label: "Blue and amber", rise: 252, fall: 68 },
} as const satisfies Record<
  string,
  { label: string; rise: number; fall: number }
>;

export type DivergingName = keyof typeof divergingPairs;

// "Other": the categories past the sixth slot, or ones a chart lumps
// together. The neutral's hue at a little more chroma, solved to the
// least contrast a mark may have, so it reads as quieter than every series
// without dropping below 3:1.
export const otherMark = { chroma: 0.02, contrast: 3.2 } as const;

// A sequential ramp for heatmaps: five steps of the first series' hue, from
// a tint just off the surface to a deep fill. An empty cell is not a step;
// it takes the selected surface.
export const sequentialRamp = {
  hue: 252,
  light: {
    l: [0.88, 0.78, 0.67, 0.56, 0.45],
    c: [0.04, 0.08, 0.12, 0.15, 0.14],
  },
  dark: {
    l: [0.36, 0.46, 0.57, 0.68, 0.8],
    c: [0.06, 0.09, 0.12, 0.14, 0.12],
  },
} as const;

// Syntax colors for code. Each role is a hue and chroma, solved to a
// contrast on the sunken surface code sits on, so every role reads at the
// same weight. Keywords take the brand orange; strings, functions, constants,
// types and properties take hues near Ivy's status and data colors, far
// enough apart to tell at a glance. Comments, punctuation and names take the
// text colors.
export const syntaxRoles = {
  keyword: { hue: 47, chroma: 0.16 },
  string: { hue: 152, chroma: 0.13 },
  function: { hue: 252, chroma: 0.15 },
  constant: { hue: 305, chroma: 0.14 },
  type: { hue: 195, chroma: 0.11 },
  property: { hue: 85, chroma: 0.12 },
} as const satisfies Record<string, { hue: number; chroma: number }>;

// Dark code needs more contrast than light to read as clearly.
export const syntaxContrast = { light: 5, dark: 7 } as const;
