import { describe, expect, it } from "vitest";

import { elevations, levels } from "./elevation.ts";
import type { ElevationName } from "./elevation.ts";

const strength = (layers: ReadonlyArray<ReadonlyArray<number>>) =>
  layers.reduce((sum, [, , , alpha = 0]) => sum + alpha, 0);

describe("elevation candidates", () => {
  for (const name of Object.keys(elevations) as Array<ElevationName>) {
    const { light, dark } = elevations[name];
    it(`${name}: each level stands at least as far off as the one below`, () => {
      for (const stack of [light, dark]) {
        const steps = levels.map((level) => strength(stack[level]));
        expect([...steps].sort((a, b) => a - b)).toEqual(steps);
      }
    });
    it(`${name}: dark shadows are stronger than light ones`, () => {
      for (const level of levels) {
        expect(strength(dark[level])).toBeGreaterThanOrEqual(
          strength(light[level]),
        );
      }
    });
  }
});
