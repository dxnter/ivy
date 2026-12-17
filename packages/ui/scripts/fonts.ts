// Writes src/fonts.css: for each face Ivy's tokens name, fallback faces made
// from fonts a reader already has, resized to the web face's average width
// and given its ascent and descent, so text takes the same room before the
// web face arrives as after. The browser draws in a fallback until the web
// face loads, then swaps; a fallback that matches moves nothing.
//
//   node scripts/fonts.ts measure [--fonts <dir>]
//     reads the font files and writes scripts/font-metrics.json
//   node scripts/fonts.ts
//     writes src/fonts.css from scripts/font-metrics.json
//
// A width is the mean advance, in ems, of the characters of `sample`: a
// paragraph of interface text, so the letters weigh as they do on a screen.
// size-adjust scales the fallback to the web face's width at each weight,
// and the overrides give the scaled fallback the web face's ascent, descent
// and line gap, as next/font and Capsize do.
//
// The web faces are read from the @fontsource-variable packages, variable
// widths at each weight included. Arial, Menlo and Courier New are read from
// macOS. DejaVu, Liberation and Roboto are open fonts: pass the folder they
// are in with --fonts (from github.com/dejavu-fonts/dejavu-fonts,
// github.com/liberationfonts/liberation-fonts and github.com/google/fonts,
// ofl/roboto). Consolas is not free to download: its advance, 1126 of 2048
// units like every glyph of a monospaced face, is its published value.
// Run it from packages/ui.

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { readFont } from "./font-files.ts";

export const sample =
  "Save changes before you leave this page. Ana Lima shared the Northwind " +
  "report with Theo Park on March 4, 2026, at 9:05 AM. Order #1042 came to " +
  "$86.40 and ships in 3 to 5 days. Search, filter and sort 128 rows, then " +
  "export them as a file. Settings, Profile, Billing and Notifications. " +
  "Could not connect to the server; check your network and try again. The " +
  "quick brown fox jumps over the lazy dog. View all (24) Delete draft? " +
  "Components, Theming, Getting started, Charts, Patterns, GitHub, Light, Dark. " +
  "A button acts in place: it saves, sends, opens or deletes something. Use " +
  "a link to go somewhere else instead, and keep the label to a verb and the " +
  "thing it acts on. A field shows its error under the input, in a sentence " +
  "that says what went wrong and how to put it right.";

/** A web face's metrics, in ems, and its width at each weight a fallback
 * stands in for. */
interface WebMetrics {
  file: string;
  ascent: number;
  descent: number;
  lineGap: number;
  width: Record<string, number>;
}

/** A fallback font's width in ems and where it was read. */
interface FallbackMetrics {
  width: number;
  source: string;
}

interface Metrics {
  sample: string;
  web: Record<string, WebMetrics>;
  fallback: Record<string, FallbackMetrics>;
}

/** A font a fallback face may use: its local() names, and where to read its
 * width: a file, or a published advance for a monospaced font. */
interface Font {
  local: ReadonlyArray<string>;
  file?: string;
  /** The face's PostScript name, in a collection. */
  name?: string;
  published?: { unitsPerEm: number; advance: number; from: string };
}

/** One fallback family: a font for the regular weights and one for bold,
 * each a list of fonts with the same widths, the first found wins. */
interface Family {
  family: string;
  regular: ReadonlyArray<Font>;
  bold: ReadonlyArray<Font>;
}

interface WebFace {
  family: string;
  file: string;
  /** Weight ranges, each stood in for by the regular or the bold fallback,
   * and the web face's weight the range is sized to. */
  ranges: ReadonlyArray<{
    weights: [number, number];
    sizedTo: number;
    fallback: "regular" | "bold";
  }>;
  fallbacks: ReadonlyArray<Family>;
}

const fontsource = (name: string) =>
  fileURLToPath(
    import.meta.resolve(
      `@fontsource-variable/${name}/files/${name}-latin-wght-normal.woff2`,
    ),
  );

const consolas = {
  unitsPerEm: 2048,
  advance: 1126,
  from: "published advance, 1126 of 2048 units",
};

export const webFaces: ReadonlyArray<WebFace> = [
  {
    family: "IBM Plex Sans",
    file: "ibm-plex-sans",
    // Arial has a regular and a bold, Plex every weight between: each
    // range is sized to the weight Ivy uses in it.
    ranges: [
      { weights: [100, 449], sizedTo: 400, fallback: "regular" },
      { weights: [450, 549], sizedTo: 500, fallback: "regular" },
      { weights: [550, 649], sizedTo: 600, fallback: "bold" },
      { weights: [650, 900], sizedTo: 700, fallback: "bold" },
    ],
    fallbacks: [
      {
        // Windows and macOS have Arial; Liberation Sans, on most Linux
        // desktops, has its widths.
        family: "IBM Plex Sans Fallback",
        regular: [
          { local: ["Arial", "ArialMT"], file: "Arial.ttf" },
          {
            local: ["Liberation Sans", "LiberationSans"],
            file: "LiberationSans-Regular.ttf",
          },
        ],
        bold: [
          { local: ["Arial Bold", "Arial-BoldMT"], file: "Arial Bold.ttf" },
          {
            local: ["Liberation Sans Bold", "LiberationSans-Bold"],
            file: "LiberationSans-Bold.ttf",
          },
        ],
      },
      {
        // Android.
        family: "IBM Plex Sans Fallback Roboto",
        regular: [
          {
            local: ["Roboto", "Roboto Regular", "Roboto-Regular"],
            file: "Roboto[wdth,wght].ttf",
          },
        ],
        bold: [
          {
            local: ["Roboto Bold", "Roboto-Bold"],
            file: "Roboto[wdth,wght].ttf",
          },
        ],
      },
      {
        // Linux without Liberation.
        family: "IBM Plex Sans Fallback DejaVu",
        regular: [
          { local: ["DejaVu Sans", "DejaVuSans"], file: "DejaVuSans.ttf" },
        ],
        bold: [
          {
            local: ["DejaVu Sans Bold", "DejaVuSans-Bold"],
            file: "DejaVuSans-Bold.ttf",
          },
        ],
      },
    ],
  },
  {
    family: "Geist Mono",
    file: "geist-mono",
    // Every weight of a monospaced face has the same advance.
    ranges: [
      { weights: [100, 549], sizedTo: 400, fallback: "regular" },
      { weights: [550, 900], sizedTo: 700, fallback: "bold" },
    ],
    fallbacks: [
      {
        // macOS has Menlo; DejaVu Sans Mono, on most Linux desktops, is the
        // face Menlo was made from and has its advance.
        family: "Geist Mono Fallback",
        regular: [
          {
            local: ["Menlo Regular", "Menlo-Regular", "Menlo"],
            file: "Menlo.ttc",
            name: "Menlo-Regular",
          },
          {
            local: ["DejaVu Sans Mono", "DejaVuSansMono"],
            file: "DejaVuSansMono.ttf",
          },
        ],
        bold: [
          {
            local: ["Menlo Bold", "Menlo-Bold"],
            file: "Menlo.ttc",
            name: "Menlo-Bold",
          },
          {
            local: ["DejaVu Sans Mono Bold", "DejaVuSansMono-Bold"],
            file: "DejaVuSansMono-Bold.ttf",
          },
        ],
      },
      {
        // Windows.
        family: "Geist Mono Fallback Consolas",
        regular: [{ local: ["Consolas"], published: consolas }],
        bold: [
          { local: ["Consolas Bold", "Consolas-Bold"], published: consolas },
        ],
      },
      {
        // Courier New is everywhere Microsoft's core fonts are; Liberation
        // Mono has its advance.
        family: "Geist Mono Fallback Courier",
        regular: [
          { local: ["Courier New", "CourierNewPSMT"], file: "Courier New.ttf" },
          {
            local: ["Liberation Mono", "LiberationMono"],
            file: "LiberationMono-Regular.ttf",
          },
        ],
        bold: [
          {
            local: ["Courier New Bold", "CourierNewPS-BoldMT"],
            file: "Courier New Bold.ttf",
          },
          {
            local: ["Liberation Mono Bold", "LiberationMono-Bold"],
            file: "LiberationMono-Bold.ttf",
          },
        ],
      },
    ],
  },
];

/** Where a font is stood in for: its first local() name. */
const keyOf = (font: Font) => font.local[0] ?? "";

const systemFolders = [
  "/System/Library/Fonts",
  "/System/Library/Fonts/Supplemental",
  "/Library/Fonts",
];

function findFile(name: string, folders: ReadonlyArray<string>) {
  for (const folder of folders) {
    const direct = join(folder, name);
    if (existsSync(direct)) {
      return direct;
    }
    for (const entry of readdirSync(folder, { recursive: true })) {
      if (String(entry).endsWith(`/${name}`)) {
        return join(folder, String(entry));
      }
    }
  }
  return undefined;
}

function averageWidth(
  advance: (char: string) => number | undefined,
  unitsPerEm: number,
  what: string,
): number {
  let sum = 0;
  let count = 0;
  for (const char of sample) {
    count++;
    const width = advance(char);
    if (width === undefined) {
      throw new Error(`${what} has no glyph for "${char}"`);
    }
    sum += width;
  }
  return sum / count / unitsPerEm;
}

const round = (value: number, places = 5) =>
  Math.round(value * 10 ** places) / 10 ** places;

/** Reads every font and returns the metrics fonts.css is written from. */
export function measure(folders: ReadonlyArray<string>): Metrics {
  const metrics: Metrics = { sample, web: {}, fallback: {} };
  for (const face of webFaces) {
    const file = fontsource(face.file);
    const font = readFont(new Uint8Array(readFileSync(file)));
    const em = font.unitsPerEm;
    metrics.web[face.family] = {
      file: `@fontsource-variable/${face.file}, latin`,
      ascent: round(font.ascent / em),
      descent: round(font.descent / em),
      lineGap: round(font.lineGap / em),
      width: Object.fromEntries(
        face.ranges.map(({ sizedTo }) => [
          String(sizedTo),
          round(
            averageWidth(
              (char) => font.advance(char, sizedTo),
              em,
              `${face.family} at ${sizedTo}`,
            ),
          ),
        ]),
      ),
    };
    for (const family of face.fallbacks) {
      for (const [weight, fonts] of [
        [400, family.regular],
        [700, family.bold],
      ] as const) {
        for (const entry of fonts) {
          const path =
            entry.file === undefined
              ? undefined
              : findFile(entry.file, folders);
          let width: number;
          let source: string;
          if (entry.published !== undefined) {
            width = entry.published.advance / entry.published.unitsPerEm;
            source = entry.published.from;
          } else if (path !== undefined) {
            const font = readFont(
              new Uint8Array(readFileSync(path)),
              entry.name,
            );
            width = averageWidth(
              (char) => font.advance(char, weight),
              font.unitsPerEm,
              font.name,
            );
            source = `${entry.file ?? ""} (${font.name}) at ${weight}`;
          } else {
            throw new Error(
              `Could not find ${entry.file ?? keyOf(entry)}; pass its folder with --fonts`,
            );
          }
          metrics.fallback[keyOf(entry)] = { width: round(width), source };
        }
      }
    }
  }
  return metrics;
}

const percent = (value: number) => `${(value * 100).toFixed(2)}%`;

/** The fallback faces as CSS, from measured metrics. Fails when fonts that
 * share a face differ in width by more than 0.1%. */
export function fontsCss(metrics: Metrics): string {
  const rules: Array<string> = [];
  for (const face of webFaces) {
    const web = metrics.web[face.family];
    if (web === undefined) {
      throw new Error(`No metrics for ${face.family}`);
    }
    for (const family of face.fallbacks) {
      for (const { weights, sizedTo, fallback } of face.ranges) {
        const fonts = family[fallback];
        const widths = fonts.map((font) => {
          const measured = metrics.fallback[keyOf(font)];
          if (measured === undefined) {
            throw new Error(`No metrics for ${keyOf(font)}`);
          }
          return measured.width;
        });
        const [width = 0] = widths;
        if (widths.some((other) => Math.abs(other / width - 1) > 0.001)) {
          throw new Error(
            `${fonts.map(keyOf).join(" and ")} differ in width: ${widths.join(", ")}`,
          );
        }
        const target = web.width[String(sizedTo)];
        if (target === undefined) {
          throw new Error(`No width for ${face.family} at ${sizedTo}`);
        }
        const size = target / width;
        rules.push(
          [
            "@font-face {",
            `  font-family: "${family.family}";`,
            "  font-style: normal;",
            `  font-weight: ${weights[0]} ${weights[1]};`,
            `  src: ${fonts.flatMap((font) => font.local.map((name) => `local("${name}")`)).join(", ")};`,
            `  size-adjust: ${percent(size)};`,
            `  ascent-override: ${percent(web.ascent / size)};`,
            `  descent-override: ${percent(web.descent / size)};`,
            `  line-gap-override: ${percent(web.lineGap / size)};`,
            "}",
          ].join("\n"),
        );
      }
    }
  }
  return `/*
 * Generated by scripts/fonts.ts from scripts/font-metrics.json. Do not edit.
 *
 * The Latin part of each face, from a file in this package an app can
 * preload: @dxnter/ui/fonts/ibm-plex-sans-latin.woff2 and
 * @dxnter/ui/fonts/geist-mono-latin.woff2. Declared after the faces
 * @fontsource adds, these are the ones the browser loads for Latin text, so
 * a preload of the same file is the file the page uses.
 */

${webFaces.map(latinFace).join("\n\n")}

/*
 * Fallbacks for the faces Ivy's tokens name, made from fonts a reader
 * already has: Arial or Liberation Sans, Roboto or DejaVu Sans for IBM Plex
 * Sans; Menlo or DejaVu Sans Mono, Consolas, or Courier New or Liberation
 * Mono for Geist Mono. Each is resized to the web face's average width at
 * the weights it stands in for and given the web face's ascent and descent,
 * so text takes the same room before the web face arrives as after.
 */

${rules.join("\n\n")}
`;
}

/** The path, in this package, of a face's Latin file. It has the name of
 * @fontsource's file, which holds the same bytes: a bundler writes the two
 * once, named after the one it meets first, so with one name the file an
 * app's build writes is named the same whichever that is. */
export const latinFile = (face: WebFace) =>
  `fonts/${face.file}-latin-wght-normal.woff2`;

/** The path a face's Latin file is exported at, for preloading. */
export const latinExport = (face: WebFace) => `fonts/${face.file}-latin.woff2`;

/** A face's Latin @font-face as @fontsource declares it, from this
 * package's copy of the file. */
function latinFace(face: WebFace): string {
  const css = readFileSync(
    fileURLToPath(
      import.meta.resolve(`@fontsource-variable/${face.file}/index.css`),
    ),
    "utf8",
  );
  const rule = new RegExp(
    String.raw`/\* ${face.file}-latin-wght-normal \*/\s*@font-face \{([^}]*)\}`,
  ).exec(css)?.[1];
  const read = (property: string) =>
    new RegExp(String.raw`${property}:\s*([^;]+);`).exec(rule ?? "")?.[1];
  const weight = read("font-weight");
  const range = read("unicode-range");
  if (weight === undefined || range === undefined) {
    throw new Error(`Could not read the Latin face of ${face.file}`);
  }
  return [
    "@font-face {",
    `  font-family: "${face.family} Variable";`,
    "  font-style: normal;",
    "  font-display: swap;",
    `  font-weight: ${weight};`,
    `  src: url("./${latinFile(face)}") format("woff2-variations");`,
    `  unicode-range: ${range};`,
    "}",
  ].join("\n");
}

export const metricsPath = new URL("font-metrics.json", import.meta.url);
export const cssPath = new URL("../src/fonts.css", import.meta.url);

/** The metrics file as written. */
export function readMetrics(): Metrics {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the file is the JSON measure() writes.
  return JSON.parse(readFileSync(metricsPath, "utf8")) as Metrics;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  if (args[0] === "measure") {
    const at = args.indexOf("--fonts");
    const extra = at === -1 ? [] : [args[at + 1] ?? ""];
    const folders = [...extra, ...systemFolders].filter((folder) =>
      existsSync(folder),
    );
    writeFileSync(
      metricsPath,
      `${JSON.stringify(measure(folders), null, 2)}\n`,
    );
  }
  writeFileSync(cssPath, fontsCss(readMetrics()));
}
