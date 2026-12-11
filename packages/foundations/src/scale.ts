/* oxlint-disable ivy/color-literal -- the color engine computes literal colors; it is where tokens come from. */

import { clampChroma, converter, formatHex, wcagContrast } from "culori";

/**
 * Twelve-step color scales in OKLCH, generated rather than hand-picked so
 * every candidate follows the same contract per step:
 *
 *  1–7   backgrounds and quiet strokes, at fixed lightness per theme
 *  8     strong stroke: 3:1 against the reference surface
 *  9     solid: the scale's signature color (an accent's fill)
 *  10    solid hover (chromatic) or icon (neutral)
 *  11    text: 4.5:1 for chromatic, 7:1 for neutral secondary text
 *  12    high-contrast text
 *
 * Steps 8–12 are solved for contrast against a reference surface rather than
 * set by lightness, so a candidate can never ship a step that fails its job.
 */

export type Theme = "light" | "dark";
export type Scale = ReadonlyArray<string>;

/** Step `n` (1-based) of a scale, which has every step it is asked for. */
export function stepOf(scale: Scale, n: number): string {
  const color = scale[n - 1];
  if (color === undefined) {
    throw new Error(`The scale has no step ${n}.`);
  }
  return color;
}

const toOklch = converter("oklch");

/** A color in OKLCH, pulled into sRGB by lowering chroma only. */
export function hex(l: number, c: number, h: number): string {
  return formatHex(clampChroma({ mode: "oklch", l, c, h }, "oklch"));
}

export function lightness(value: string): number {
  return toOklch(value)?.l ?? 0;
}

export function contrast(a: string, b: string): number {
  return wcagContrast(a, b);
}

/**
 * The lightness closest to `background` that still reaches `target` contrast
 * against it: darker than the background in light, lighter in dark. Returns
 * the extreme when the target cannot be reached.
 */
export function solveLightness(
  target: number,
  background: string,
  c: number,
  h: number,
  theme: Theme,
): number {
  const start = lightness(background);
  let lo = theme === "light" ? 0 : start;
  let hi = theme === "light" ? start : 1;
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2;
    const passes = contrast(hex(mid, c, h), background) >= target;
    if (theme === "light") {
      if (passes) {
        lo = mid;
      } else {
        hi = mid;
      }
    } else if (passes) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return theme === "light" ? lo : hi;
}

export interface NeutralSpec {
  readonly hue: number;
  readonly chroma: number;
}

export interface ChromaticSpec {
  readonly hue: number;
  /** Lightness and chroma of step 9, the solid fill. */
  readonly solid: { readonly l: number; readonly c: number };
}

// Steps 1–7. Light: 1 is the canvas, 2 the sunken well, 3–5 hover, selected
// and pressed, 6–7 strokes. Dark: 1 is the sunken well below the canvas (2),
// then raised (3), overlay (4), hover (5), and 6–7 strokes.
const neutralLightness: Record<Theme, ReadonlyArray<number>> = {
  light: [0.995, 0.975, 0.955, 0.935, 0.915, 0.895, 0.86],
  dark: [0.15, 0.178, 0.21, 0.238, 0.265, 0.3, 0.345],
};

/**
 * The surface every solved neutral step is measured against: the selected
 * row, the busiest surface text sits on.
 */
export const referenceStep: Record<Theme, number> = { light: 4, dark: 6 };

const neutralTargets = { 8: 3, 9: 3.8, 10: 4.6, 11: 7.5, 12: 14 } as const;

export function neutralScale(spec: NeutralSpec, theme: Theme): Scale {
  const fixed = neutralLightness[theme].map((l) =>
    hex(l, spec.chroma, spec.hue),
  );
  const reference = stepOf(fixed, referenceStep[theme]);
  const solved = Object.values(neutralTargets).map((target) =>
    hex(
      solveLightness(target, reference, spec.chroma, spec.hue, theme),
      spec.chroma,
      spec.hue,
    ),
  );
  return [...fixed, ...solved];
}

// Steps 1–8 of a chromatic scale: tints whose chroma rises as they approach
// the solid, so step 3 reads as a tinted surface and step 7 as a colored
// stroke.
const tintLightness: Record<Theme, ReadonlyArray<number>> = {
  light: [0.993, 0.98, 0.96, 0.935, 0.905, 0.87, 0.82, 0.76],
  dark: [0.165, 0.195, 0.235, 0.27, 0.305, 0.345, 0.4, 0.47],
};
const tintChroma: Record<Theme, ReadonlyArray<number>> = {
  light: [0.02, 0.05, 0.1, 0.17, 0.25, 0.33, 0.43, 0.55],
  dark: [0.1, 0.14, 0.22, 0.3, 0.38, 0.46, 0.55, 0.66],
};

/**
 * `surface` is the neutral surface the scale's text must also read on (the
 * selected row); steps 11 and 12 clear both it and the scale's own tint.
 */
export function chromaticScale(
  spec: ChromaticSpec,
  theme: Theme,
  surface: string,
): Scale {
  const { hue, solid } = spec;
  const lightnesses = tintLightness[theme];
  const chromas = tintChroma[theme];
  const tints = lightnesses.map((l, i) =>
    hex(l, solid.c * (chromas[i] ?? 0), hue),
  );
  const tintedSurface = stepOf(tints, 3);
  const fill = hex(solid.l, solid.c, hue);
  // Hover moves away from the label color, so the label only gains contrast.
  const hoverShift =
    textOn(fill, "#ffffff", "#000000") === "#ffffff" ? -0.04 : 0.04;
  const textStep = (target: number, c: number): string => {
    const candidates = [tintedSurface, surface].map((background) =>
      solveLightness(target, background, c, hue, theme),
    );
    const l =
      theme === "light" ? Math.min(...candidates) : Math.max(...candidates);
    return hex(l, c, hue);
  };
  return [
    ...tints,
    fill,
    hex(solid.l + hoverShift, solid.c, hue),
    textStep(4.6, solid.c * 0.9),
    textStep(11, solid.c * 0.6),
  ];
}

/** Whichever of the two text colors reads better on `fill`. */
export function textOn(fill: string, light: string, dark: string): string {
  return contrast(light, fill) >= contrast(dark, fill) ? light : dark;
}
