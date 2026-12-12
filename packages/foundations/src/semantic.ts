/* oxlint-disable ivy/color-literal -- the color engine computes literal colors; it is where tokens come from. */

import {
  brands,
  dataPalettes,
  dataSeries,
  divergingPairs,
  neutrals,
  otherMark,
  sequentialRamp,
  statuses,
  syntaxContrast,
  syntaxRoles,
} from "./candidates.ts";
import type { Choice, DataPaletteName, DivergingName } from "./candidates.ts";
import {
  chromaticScale,
  contrast,
  hex,
  neutralScale,
  solveLightness,
  stepOf,
  textOn,
} from "./scale.ts";
import type { Scale, Theme } from "./scale.ts";

export const statusNames = ["success", "warning", "danger", "info"] as const;
export type StatusKind = (typeof statusNames)[number];

const dataSeriesCount = 6;

export interface Palette {
  readonly neutral: Scale;
  readonly brand: Scale;
  readonly status: Readonly<Record<StatusKind, Scale>>;
}

/** The token named `name`, which the palette always writes. */
function tokenOf(tokens: Tokens, name: string): string {
  const value = tokens[name];
  if (value === undefined) {
    throw new Error(`No token is named ${name}.`);
  }
  return value;
}

export function palette(choice: Choice, theme: Theme): Palette {
  const status = statuses[choice.status].spec;
  const neutral = neutralScale(neutrals[choice.neutral].spec, theme);
  const selected = stepOf(neutral, surfaceSteps[theme].selected);
  return {
    neutral,
    brand: chromaticScale(brands[choice.brand].spec, theme, selected),
    status: {
      success: chromaticScale(status.success, theme, selected),
      warning: chromaticScale(status.warning, theme, selected),
      danger: chromaticScale(status.danger, theme, selected),
      info: chromaticScale(status.info, theme, selected),
    },
  };
}

// Which neutral step each surface takes. Light keeps cards on the canvas
// color and sinks wells below it; dark raises cards and overlays above the
// canvas, with a well beneath it.
const surfaceSteps: Record<
  Theme,
  Record<
    "sunken" | "canvas" | "raised" | "overlay" | "hover" | "selected",
    number
  >
> = {
  light: { sunken: 2, canvas: 1, raised: 1, overlay: 1, hover: 3, selected: 4 },
  dark: { sunken: 1, canvas: 2, raised: 3, overlay: 4, hover: 5, selected: 6 },
};

export type Tokens = Readonly<Record<string, string>>;

/**
 * Semantic tokens for one theme. Each name becomes the CSS custom property
 * `--ivy-<name>`.
 */
export function semanticTokens(choice: Choice, theme: Theme): Tokens {
  const { neutral, brand, status } = palette(choice, theme);
  const ink = stepOf(neutralScale(neutrals[choice.neutral].spec, "light"), 12);
  const surfaces = surfaceSteps[theme];
  const canvas = stepOf(neutral, surfaces.canvas);
  const brandSpec = brands[choice.brand].spec;

  // oxlint-disable-next-line quality/no-known-value-widening -- a custom-property map is open by design: its names are built from scales, and the token writers take any name.
  const tokens: Record<string, string> = {
    "surface-sunken": stepOf(neutral, surfaces.sunken),
    "surface-canvas": canvas,
    "surface-raised": stepOf(neutral, surfaces.raised),
    "surface-overlay": stepOf(neutral, surfaces.overlay),
    "surface-hover": stepOf(neutral, surfaces.hover),
    "surface-selected": stepOf(neutral, surfaces.selected),
    "text-primary": stepOf(neutral, 12),
    "text-secondary": stepOf(neutral, 11),
    "text-muted": stepOf(neutral, 10),
    "text-disabled": stepOf(neutral, 8),
    "stroke-subtle": stepOf(neutral, 6),
    "stroke-default": stepOf(neutral, 7),
    "stroke-strong": stepOf(neutral, 8),
    focus: hex(
      solveLightness(
        3.2,
        stepOf(neutral, surfaces.selected),
        brandSpec.solid.c,
        brandSpec.hue,
        theme,
      ),
      brandSpec.solid.c,
      brandSpec.hue,
    ),
    "accent-solid": stepOf(brand, 9),
    "accent-solid-hover": stepOf(brand, 10),
    "accent-on-solid": textOn(stepOf(brand, 9), "#ffffff", ink),
    "accent-subtle": stepOf(brand, 3),
    "accent-subtle-hover": stepOf(brand, 4),
    "accent-stroke": stepOf(brand, 7),
    "accent-text": stepOf(brand, 11),
  };
  for (const kind of statusNames) {
    const scale = status[kind];
    tokens[`${kind}-solid`] = stepOf(scale, 9);
    tokens[`${kind}-solid-hover`] = stepOf(scale, 10);
    tokens[`${kind}-on-solid`] = textOn(stepOf(scale, 9), "#ffffff", ink);
    tokens[`${kind}-subtle`] = stepOf(scale, 3);
    tokens[`${kind}-stroke`] = stepOf(scale, 7);
    tokens[`${kind}-text`] = stepOf(scale, 11);
  }
  const sunken = tokenOf(tokens, "surface-sunken");
  for (const [role, { hue, chroma }] of Object.entries(syntaxRoles)) {
    tokens[`syntax-${role}`] = hex(
      solveLightness(syntaxContrast[theme], sunken, chroma, hue, theme),
      chroma,
      hue,
    );
  }
  const markSurfaces = chartSurfaces.map((name) => tokenOf(tokens, name));
  // oxlint-disable-next-line quality/no-known-value-widening -- a custom-property map is open by design: its names are built from scales, and the token writers take any name.
  return {
    ...tokens,
    ...dataTokens(choice.data, theme),
    ...chartTokens(choice.diverging, theme, choice.neutral, markSurfaces),
  };
}

// The surfaces a chart's marks are drawn on, each held to 3:1.
const chartSurfaces = [
  "surface-canvas",
  "surface-raised",
  "surface-sunken",
] as const;

/** Ivy's sequential ramp has this many steps, `data-ramp-1` to `-5`. */
export const rampSteps = 5;

export interface ContrastCheck {
  readonly label: string;
  readonly foreground: string;
  readonly background: string;
  readonly minimum: number;
}

const textSurfaces = [
  "surface-sunken",
  "surface-canvas",
  "surface-raised",
  "surface-overlay",
  "surface-hover",
  "surface-selected",
] as const;

/** Every pairing Ivy promises, with its WCAG minimum. */
export function contrastChecks(): ReadonlyArray<ContrastCheck> {
  const checks: Array<ContrastCheck> = [];
  const add = (foreground: string, background: string, minimum: number) =>
    checks.push({
      label: `${foreground} on ${background}`,
      foreground,
      background,
      minimum,
    });
  for (const surface of textSurfaces) {
    add("focus", surface, 3);
    add("text-primary", surface, 4.5);
    add("text-secondary", surface, 4.5);
    add("text-muted", surface, 4.5);
    add("accent-text", surface, 4.5);
  }
  add("stroke-strong", "surface-canvas", 3);
  add("accent-on-solid", "accent-solid", 4.5);
  add("accent-on-solid", "accent-solid-hover", 4.5);
  add("accent-text", "accent-subtle", 4.5);
  for (const kind of statusNames) {
    add(`${kind}-text`, `${kind}-subtle`, 4.5);
    add(`${kind}-text`, "surface-canvas", 4.5);
    add(`${kind}-on-solid`, `${kind}-solid`, 4.5);
    add(`${kind}-on-solid`, `${kind}-solid-hover`, 4.5);
  }
  // Code sits on the sunken surface; a code block's bar and the page
  // around it are the canvas.
  for (const role of Object.keys(syntaxRoles)) {
    add(`syntax-${role}`, "surface-sunken", 4.5);
    add(`syntax-${role}`, "surface-canvas", 4.5);
  }
  // Chart marks are graphical objects: 3:1 against the surfaces charts sit on.
  // The ramp's lighter steps are fills read against each other, so only its
  // deepest step is held to it.
  const marks = [
    ...Array.from({ length: dataSeriesCount }, (_, i) => `data-${i + 1}`),
    "data-rise",
    "data-fall",
    "data-other",
    `data-ramp-${rampSteps}`,
  ];
  for (const mark of marks) {
    for (const surface of chartSurfaces) {
      add(mark, surface, 3);
    }
  }
  return checks;
}

export function ratio(tokens: Tokens, check: ContrastCheck): number {
  return contrast(
    tokenOf(tokens, check.foreground),
    tokenOf(tokens, check.background),
  );
}

/** Categorical chart series for one theme, as `data-1` to `data-6`. */
export function dataTokens(name: DataPaletteName, theme: Theme): Tokens {
  const { l, c } = dataSeries[theme];
  return Object.fromEntries(
    dataPalettes[name].hues.map((hue, i) => [`data-${i + 1}`, hex(l, c, hue)]),
  );
}

/**
 * The chart colors besides the categorical series: the diverging pair
 * (`data-rise`, `data-fall`), the reserved `data-other`, and the sequential
 * ramp `data-ramp-1` to `data-ramp-5`. `surfaces` are the colors marks must
 * clear 3:1 against; `data-other` is solved to just clear them.
 */
export function chartTokens(
  diverging: DivergingName,
  theme: Theme,
  neutral: Choice["neutral"],
  surfaces: ReadonlyArray<string>,
): Tokens {
  const { l, c } = dataSeries[theme];
  const pair = divergingPairs[diverging];
  const hue = neutrals[neutral].spec.hue;
  const solved = surfaces.map((surface) =>
    solveLightness(otherMark.contrast, surface, otherMark.chroma, hue, theme),
  );
  const otherL = theme === "light" ? Math.min(...solved) : Math.max(...solved);
  const ramp = sequentialRamp[theme];
  // oxlint-disable-next-line quality/no-known-value-widening -- a custom-property map is open by design: its names are built from scales, and the token writers take any name.
  return {
    "data-rise": hex(l, c, pair.rise),
    "data-fall": hex(l, c, pair.fall),
    "data-other": hex(otherL, otherMark.chroma, hue),
    ...Object.fromEntries(
      ramp.l.map((lightness, i) => [
        `data-ramp-${i + 1}`,
        hex(lightness, ramp.c[i] ?? 0, sequentialRamp.hue),
      ]),
    ),
  };
}
