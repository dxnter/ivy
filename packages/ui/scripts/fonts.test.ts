// @vitest-environment node

import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  cssPath,
  fontsCss,
  latinExport,
  latinFile,
  readMetrics,
  webFaces,
} from "./fonts.ts";

const fontsFile = readFileSync(cssPath, "utf8");
const tokensFile = readFileSync(
  new URL("../src/tokens.css", import.meta.url),
  "utf8",
);

/** The family names a font-family value lists, quoted or not. */
const families = (value: string) =>
  value.split(",").map((name) => name.trim().replaceAll(/^"|"$/g, ""));

const declared = new Set(
  [...fontsFile.matchAll(/font-family:\s*"([^"]+)"/g)].map(
    ([, name = ""]) => name,
  ),
);

describe("fonts.css", () => {
  it("matches scripts/font-metrics.json; run `node scripts/fonts.ts` in packages/ui", () => {
    expect(fontsFile).toBe(fontsCss(readMetrics()));
  });

  const tokens = [
    ...tokensFile.matchAll(/--ivy-(font-[a-z]+):\s*([^;]+);/g),
  ].map(([, name = "", value = ""]) => [name, families(value)] as const);

  it("has a font token for each face", () => {
    expect(tokens.map(([name]) => name)).toEqual(["font-sans", "font-mono"]);
  });

  for (const [name, stack] of tokens) {
    it(`--ivy-${name} names a fallback face fonts.css defines, right after its web face`, () => {
      const [web, fallback] = stack;
      expect(web).toMatch(/ Variable$/);
      expect(declared).toContain(fallback);
      // Every fallback the token names is defined, and none is left out.
      const named = stack.filter((family) => family.includes(" Fallback"));
      const prefix = (web ?? "").replace(/ Variable$/, " Fallback");
      expect(named).toEqual(
        [...declared].filter((family) => family.startsWith(prefix)),
      );
    });
  }

  it("draws every fallback from fonts on the reader's device", () => {
    const rules = fontsFile
      .split("@font-face")
      .filter((rule) => /font-family: "[^"]+ Fallback/.test(rule));
    expect(rules.length).toBeGreaterThan(0);
    for (const rule of rules) {
      expect(rule).toMatch(/src: local\("[^"]+"\)(, local\("[^"]+"\))*;/);
      expect(rule).not.toMatch(/url\(/);
    }
  });
});

// A package.json export: a path, or a path per condition.
type Exports = Record<string, string | Record<string, string>>;

describe("the Latin files", () => {
  const manifest = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  ) as {
    exports: Exports;
    publishConfig: { exports: Exports };
    scripts: { build: string };
  };

  for (const face of webFaces) {
    const path = latinFile(face);
    const exported = latinExport(face);
    it(`exports ${path} as ${exported} from source and from the build, and fonts.css loads it`, () => {
      expect(manifest.exports[`./${exported}`]).toBe(`./src/${path}`);
      expect(manifest.publishConfig.exports[`./${exported}`]).toBe(
        `./dist/${path}`,
      );
      expect(
        readFileSync(new URL(`../src/${path}`, import.meta.url)).length,
      ).toBeGreaterThan(0);
      expect(fontsFile).toContain(`url("./${path}")`);
    });
  }

  it("copies the files, not the links to them, into the build", () => {
    expect(manifest.scripts.build).toContain("cp -RL src/fonts dist/");
  });
});
