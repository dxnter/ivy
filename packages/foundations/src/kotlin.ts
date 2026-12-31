import { converter, parse } from "culori";

import type { Tokens } from "./semantic.ts";

// Ivy's tokens for a native app written in Kotlin with Compose. Colors become
// sRGB `Color` literals for both themes; CSS pixels become sp for type and dp
// for shape and space, one to one; tracking stays in em; durations become
// milliseconds and the easing a `CubicBezierEasing`. Shadows, the control
// heights and the font stacks stay on the web: Compose draws elevation its own
// way, a native app sizes its controls for its own input, and it bundles its
// fonts as resources (docs/design/decisions/0021-kotlin-tokens.md). The
// layout is ktfmt's, so the file passes a Kotlin project's format check as is.

const toRgb = converter("rgb");

const byte = (channel: number) =>
  Math.round(Math.min(1, Math.max(0, channel)) * 255)
    .toString(16)
    .toUpperCase()
    .padStart(2, "0");

/** A CSS color as a Compose `Color(0xAARRGGBB)` literal. */
export function composeColor(css: string): string {
  const parsed = parse(css);
  if (parsed === undefined) {
    throw new Error(`Not a color: ${css}`);
  }
  const { r, g, b, alpha = 1 } = toRgb(parsed);
  return `Color(0x${[alpha, r, g, b].map(byte).join("")})`;
}

const camel = (name: string) =>
  name.replaceAll(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());

const pixels = (value: string, unit: "dp" | "sp") => {
  const match = /^(\d+(?:\.\d+)?)px$/.exec(value);
  if (match === null) {
    throw new Error(`Not a pixel length: ${value}`);
  }
  return `${match[1]}.${unit}`;
};

const ems = (value: string) => {
  const match = /^(-?\d*\.?\d+)em$/.exec(value);
  if (match === null) {
    throw new Error(`Not an em length: ${value}`);
  }
  const number = match[1] ?? "";
  return number.startsWith("-") ? `(${number}).em` : `${number}.em`;
};

const millis = (value: string) => {
  const match = /^(\d+)ms$/.exec(value);
  if (match === null) {
    throw new Error(`Not a duration in milliseconds: ${value}`);
  }
  return match[1] ?? "";
};

const easing = (value: string) => {
  const match = /^cubic-bezier\(([^)]*)\)$/.exec(value);
  const points = (match?.[1] ?? "").split(",").map((point) => point.trim());
  if (
    match === null ||
    points.length !== 4 ||
    points.some((p) => !/^-?\d*\.?\d+$/.test(p))
  ) {
    throw new Error(`Not a cubic-bezier easing: ${value}`);
  }
  return `CubicBezierEasing(${points.map((point) => `${Number(point)}f`).join(", ")})`;
};

const groupNames = ["IvyText", "IvyRadius", "IvySpace", "IvyMotion"] as const;
type Group = (typeof groupNames)[number];

// Each theme-free property's place in the Kotlin file, or null for one that
// stays on the web. A property with no rule fails the build, so a new token
// is placed on purpose.
function place(
  name: string,
  value: string,
): [group: Group, key: string, literal: string] | null {
  if (name === "tracking-heading") {
    return ["IvyText", "trackingHeading", ems(value)];
  }
  if (name.startsWith("text-")) {
    return ["IvyText", camel(name.slice(5)), pixels(value, "sp")];
  }
  if (name.startsWith("radius-")) {
    return ["IvyRadius", camel(name.slice(7)), pixels(value, "dp")];
  }
  if (name.startsWith("space-")) {
    return ["IvySpace", `s${name.slice(6)}`, pixels(value, "dp")];
  }
  if (name === "motion-ease") {
    return ["IvyMotion", "ease", easing(value)];
  }
  if (name.startsWith("motion-")) {
    return ["IvyMotion", camel(name.slice(7)), millis(value)];
  }
  if (
    name.startsWith("font-") ||
    name.startsWith("control-") ||
    name === "row"
  ) {
    return null;
  }
  throw new Error(`--ivy-${name} has no place in the Kotlin tokens`);
}

const groupDocs: Record<Group, (face: string) => string> = {
  IvyText: (face) =>
    `/** Sizes and leading for ${face}. Headings use \`trackingHeading\`. */`,
  IvyRadius: () =>
    "/** Corner radii: a control, a card inside a screen, a frame around one. */",
  IvySpace: () =>
    "/** Spacing on a 4 dp base: `s4` is `--ivy-space-4`, 16 dp. */",
  IvyMotion: () =>
    "/** Durations in milliseconds, for a color change, an entrance and a panel, and their easing. */",
};

export interface KotlinOptions {
  /** The first line of the file, a comment that says where it comes from. */
  readonly header: string;
  readonly packageName: string;
  /** The sans-serif face the type ramp was set in, for the documentation. */
  readonly face: string;
}

/**
 * A Kotlin file of Ivy's tokens: `IvyColors.Light` and `IvyColors.Dark`, then
 * `IvyText`, `IvyRadius`, `IvySpace` and `IvyMotion`. A property keeps its web name in
 * camel case, so `--ivy-text-primary` is `textPrimary`.
 */
export function kotlinTokens(
  light: Tokens,
  dark: Tokens,
  rest: Readonly<Record<string, string>>,
  options: KotlinOptions,
): string {
  if (Object.keys(light).join() !== Object.keys(dark).join()) {
    throw new Error("Light and dark tokens differ in their names");
  }
  const names = Object.keys(light).filter(
    (name) => !name.startsWith("shadow-"),
  );

  const colors = (theme: Tokens) =>
    names
      .map(
        (name) =>
          `                ${camel(name)} = ${composeColor(theme[name] ?? "")},`,
      )
      .join("\n");

  const groups: Record<Group, Array<string>> = {
    IvyText: [],
    IvyRadius: [],
    IvySpace: [],
    IvyMotion: [],
  };
  for (const [name, value] of Object.entries(rest)) {
    const placed = place(name, value);
    if (placed === null) {
      continue;
    }
    const [group, key, literal] = placed;
    groups[group].push(`    val ${key} = ${literal}`);
  }

  return `${[
    options.header,
    `package ${options.packageName}`,
    [
      "import androidx.compose.animation.core.CubicBezierEasing",
      "import androidx.compose.ui.graphics.Color",
      "import androidx.compose.ui.unit.dp",
      "import androidx.compose.ui.unit.em",
      "import androidx.compose.ui.unit.sp",
    ].join("\n"),
    [
      "/** Ivy's colors for each theme, in sRGB. `--ivy-text-primary` is `textPrimary`. */",
      "class IvyColors",
      "private constructor(",
      names.map((name) => `    val ${camel(name)}: Color,`).join("\n"),
      ") {",
      "    companion object {",
      `        val Light =\n            IvyColors(\n${colors(light)}\n            )`,
      "",
      `        val Dark =\n            IvyColors(\n${colors(dark)}\n            )`,
      "    }",
      "}",
    ].join("\n"),
    ...groupNames.map(
      (group) =>
        `${groupDocs[group](options.face)}\nobject ${group} {\n${groups[group].join("\n")}\n}`,
    ),
  ].join("\n\n")}\n`;
}
