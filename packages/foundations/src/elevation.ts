/* oxlint-disable ivy/color-literal -- the color engine computes literal colors; it is where tokens come from. */

import type { Theme } from "./scale.ts";

// The elevation options on the workbench's elevation page: how far raised
// cards, overlays such as menus and select lists, and modal dialogs stand off
// the page. Light shadows are tinted with the neutral's hue so they read as
// the same material; dark ones are black and much stronger, since a dark page
// leaves a shadow little to darken. The chosen one becomes Ivy's tokens, under
// the --ivy-* names that elevationVars writes.

export const levels = ["raised", "overlay", "modal"] as const;
export type Level = (typeof levels)[number];

export const levelUse: Record<Level, string> = {
  raised: "A card lifted off the page, such as one being dragged",
  overlay: "Menus, select lists, popovers and tooltips",
  modal: "Dialogs, over a scrim that dims the page",
};

/** One shadow layer: y offset, blur and spread in px, then opacity. */
type Layer = readonly [y: number, blur: number, spread: number, alpha: number];
type Stack = Readonly<Record<Level, ReadonlyArray<Layer>>>;

export interface ElevationSpec {
  label: string;
  light: Stack;
  dark: Stack;
}

export const elevations = {
  flat: {
    label: "Flat",
    light: { raised: [], overlay: [], modal: [[0, 16, 40, 0.12]] },
    dark: { raised: [], overlay: [], modal: [[0, 16, 40, 0.5]] },
  },
  crisp: {
    label: "Crisp",
    light: {
      raised: [[1, 2, 0, 0.07]],
      overlay: [
        [2, 4, 0, 0.06],
        [6, 16, 0, 0.08],
      ],
      modal: [
        [4, 8, 0, 0.06],
        [16, 40, 0, 0.14],
      ],
    },
    dark: {
      raised: [[1, 2, 0, 0.45]],
      overlay: [
        [2, 4, 0, 0.3],
        [8, 20, 0, 0.4],
      ],
      modal: [
        [4, 8, 0, 0.3],
        [20, 48, 0, 0.55],
      ],
    },
  },
  soft: {
    label: "Soft",
    light: {
      raised: [
        [1, 1, 0, 0.03],
        [2, 4, 0, 0.04],
        [4, 10, 0, 0.04],
      ],
      overlay: [
        [1, 2, 0, 0.04],
        [4, 8, 0, 0.05],
        [12, 28, 0, 0.1],
      ],
      modal: [
        [2, 4, 0, 0.04],
        [12, 24, 0, 0.07],
        [32, 72, 0, 0.18],
      ],
    },
    dark: {
      raised: [
        [1, 2, 0, 0.3],
        [4, 10, 0, 0.3],
      ],
      overlay: [
        [2, 4, 0, 0.3],
        [12, 28, 0, 0.45],
        [24, 48, 0, 0.3],
      ],
      modal: [
        [4, 8, 0, 0.3],
        [24, 56, 0, 0.5],
        [48, 96, 0, 0.4],
      ],
    },
  },
  deep: {
    label: "Deep",
    light: {
      raised: [
        [2, 4, 0, 0.08],
        [8, 20, -4, 0.16],
      ],
      overlay: [
        [4, 8, 0, 0.08],
        [16, 40, -4, 0.24],
      ],
      modal: [
        [8, 16, 0, 0.1],
        [32, 80, -8, 0.36],
      ],
    },
    dark: {
      raised: [
        [2, 4, 0, 0.5],
        [8, 20, -4, 0.6],
      ],
      overlay: [
        [4, 8, 0, 0.5],
        [16, 40, -4, 0.7],
      ],
      modal: [
        [8, 16, 0, 0.55],
        [32, 80, -8, 0.8],
      ],
    },
  },
} as const satisfies Record<string, ElevationSpec>;

export type ElevationName = keyof typeof elevations;

export const chosenElevation: ElevationName = "soft";

const shadowColor = (theme: Theme, hue: number, alpha: number) =>
  theme === "light"
    ? `oklch(0.25 0.02 ${hue} / ${alpha})`
    : `oklch(0 0 0 / ${alpha})`;

/**
 * The shadows and scrim for one theme, as --ivy-* names without the prefix.
 * `hue` is the neutral's, which tints the light shadows and scrim.
 */
export function elevationVars(
  name: ElevationName,
  theme: Theme,
  hue: number,
): Record<string, string> {
  const stack: Stack = elevations[name][theme];
  const vars: Record<string, string> = {};
  for (const level of levels) {
    const layers = stack[level];
    vars[`shadow-${level}`] =
      layers.length === 0
        ? "none"
        : layers
            .map(
              ([y, blur, spread, alpha]) =>
                `0 ${y}px ${blur}px${spread === 0 ? "" : ` ${spread}px`} ${shadowColor(theme, hue, alpha)}`,
            )
            .join(", ");
  }
  vars.scrim =
    theme === "light" ? `oklch(0.25 0.02 ${hue} / 0.32)` : "oklch(0 0 0 / 0.6)";
  // oxlint-disable-next-line quality/no-known-value-widening -- a custom-property map is open by design: its names are built from scales, and the token writers take any name.
  return vars;
}
