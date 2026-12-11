import {
  converter,
  differenceCiede2000,
  filterDeficiencyDeuter,
  filterDeficiencyProt,
  parse,
} from "culori";
import { describe, expect, it } from "vitest";

import {
  brands,
  chosen,
  dataPalettes,
  divergingPairs,
  neutrals,
  statuses,
} from "./candidates.ts";
import type { Choice, DivergingName } from "./candidates.ts";
import { lightness } from "./scale.ts";
import type { Theme } from "./scale.ts";
import {
  contrastChecks,
  rampSteps,
  ratio,
  semanticTokens,
} from "./semantic.ts";
import type { Tokens } from "./semantic.ts";
import {
  chosenTypeAndShape,
  ramps,
  typeAndShapeVars,
} from "./type-and-shape.ts";

const themes: ReadonlyArray<Theme> = ["light", "dark"];

const failuresOf = (tokens: Tokens) =>
  contrastChecks()
    .map((check) => ({ check, value: ratio(tokens, check) }))
    .filter(({ check, value }) => value < check.minimum)
    .map(
      ({ check, value }) =>
        `${check.label}: ${value.toFixed(2)} < ${check.minimum}`,
    );

const choices: Array<Choice> = [];
for (const neutral of Object.keys(neutrals) as Array<Choice["neutral"]>) {
  for (const brand of Object.keys(brands) as Array<Choice["brand"]>) {
    for (const status of Object.keys(statuses) as Array<Choice["status"]>) {
      for (const data of Object.keys(dataPalettes) as Array<Choice["data"]>) {
        choices.push({
          neutral,
          brand,
          status,
          data,
          diverging: chosen.diverging,
        });
      }
    }
  }
}

describe("every candidate combination meets its contrast minimums", () => {
  for (const choice of choices) {
    for (const theme of themes) {
      it(`${choice.neutral} / ${choice.brand} / ${choice.status} / ${choice.data} / ${theme}`, () => {
        expect(failuresOf(semanticTokens(choice, theme))).toEqual([]);
      });
    }
  }
});

const deltaE = differenceCiede2000();
const deuteranopia = filterDeficiencyDeuter(1);
const protanopia = filterDeficiencyProt(1);
const oklch = converter("oklch");

describe("chart tokens", () => {
  for (const name of Object.keys(divergingPairs) as Array<DivergingName>) {
    for (const theme of themes) {
      const tokens = semanticTokens({ ...chosen, diverging: name }, theme);
      const rise = tokens["data-rise"] as string;
      const fall = tokens["data-fall"] as string;

      it(`${name} / ${theme}: meets every contrast minimum`, () => {
        expect(failuresOf(tokens)).toEqual([]);
      });

      it(`${name} / ${theme}: rise and fall stay apart with color vision deficiency`, () => {
        for (const simulate of [deuteranopia, protanopia]) {
          const [a, b] = [parse(rise), parse(fall)];
          if (!a || !b) {
            throw new Error("tokens must parse as colors");
          }
          expect(deltaE(simulate(a), simulate(b))).toBeGreaterThan(40);
        }
      });
    }
  }

  for (const theme of themes) {
    const tokens = semanticTokens(chosen, theme);

    it(`${theme}: the chosen fall color keeps clear of the brand orange`, () => {
      expect(
        deltaE(tokens["data-fall"] as string, tokens["accent-solid"] as string),
      ).toBeGreaterThan(20);
    });

    it(`${theme}: other is a gray, apart from every series`, () => {
      const other = tokens["data-other"] as string;
      expect(oklch(other)?.c ?? 1).toBeLessThan(0.03);
      for (let n = 1; n <= 6; n++) {
        expect(deltaE(other, tokens[`data-${n}`] as string)).toBeGreaterThan(
          15,
        );
      }
    });

    it(`${theme}: the ramp steps away from the canvas, each step distinct`, () => {
      const canvas = lightness(tokens["surface-canvas"] as string);
      const steps = Array.from({ length: rampSteps }, (_, i) =>
        lightness(tokens[`data-ramp-${i + 1}`] as string),
      );
      const distances = steps.map((l) => Math.abs(l - canvas));
      expect([...distances].sort((a, b) => a - b)).toEqual(distances);
      for (let i = 1; i < rampSteps; i++) {
        expect(
          deltaE(
            tokens[`data-ramp-${i}`] as string,
            tokens[`data-ramp-${i + 1}`] as string,
          ),
        ).toBeGreaterThan(8);
      }
      expect(
        deltaE(
          tokens["data-ramp-1"] as string,
          tokens["surface-selected"] as string,
        ),
      ).toBeGreaterThan(5);
    });
  }

  it("micro text sits between 10px and the caption", () => {
    const vars = typeAndShapeVars(chosenTypeAndShape);
    const micro = Number.parseInt(vars["text-micro-size"] ?? "", 10);
    const [caption] = ramps[chosenTypeAndShape.ramp].sizes.caption;
    expect(micro).toBeGreaterThan(10);
    expect(micro).toBeLessThan(caption);
  });
});
