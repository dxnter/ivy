// @vitest-environment node

import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { tokenFiles, tokenPaths } from "./tokens.ts";

describe("generated tokens", () => {
  const files = tokenFiles();
  for (const key of ["css", "stylex", "kotlin"] as const) {
    it(`${key} matches @dxnter/foundations; run \`pnpm --filter @dxnter/ui tokens\``, () => {
      expect(readFileSync(tokenPaths[key], "utf8")).toBe(files[key]);
    });
  }
});
