import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { test } from "node:test";

import { remarkOnlyExamples } from "../lib/remark-examples.ts";
import {
  fontProblems,
  hydrationProblems,
  widthProblems,
  workbenchGroups,
} from "./sweep.ts";

const pages = ["components", "charts"].flatMap((folder) =>
  readdirSync(new URL(`../content/docs/${folder}/`, import.meta.url))
    .filter((file) => file.endsWith(".mdx"))
    .map((file) =>
      file === "index.mdx" ? `/${folder}` : `/${folder}/${file.slice(0, -4)}`,
    ),
);

await test("every component and chart with examples appears once", () => {
  const groups = workbenchGroups(pages);
  const expected = pages.flatMap((page) =>
    page === "/charts/formatting"
      ? []
      : [page === "/charts" ? "charts/index" : page.slice(1)],
  );
  assert.deepEqual([...groups.values()].flat().sort(), expected.sort());
});

await test("a new component missing from the sidebar fails the sweep", () => {
  assert.throws(
    () => workbenchGroups([...pages, "/components/new-control"]),
    /sidebar/,
  );
});

await test("workbench compilation keeps imports and live examples without article content", () => {
  const setup = { type: "mdxjsEsm" };
  const example = {
    type: "mdxJsxFlowElement",
    name: "Example",
    children: [{ type: "mdxJsxFlowElement", name: "Button" }],
  };
  const tree = {
    type: "root",
    children: [
      setup,
      { type: "paragraph" },
      example,
      { type: "code" },
      { type: "mdxJsxFlowElement", name: "Props" },
    ],
  };
  remarkOnlyExamples()(tree);
  assert.deepEqual(tree.children, [setup, example]);
});

const at = (text: string, top: number) => ({
  text,
  top,
  where: `<span> "${text}"`,
});

const settled = (text: string, top: number) => ({
  ...at(text, top),
  textNow: text,
  topNow: top,
});

await test("the hydration check fails on text that changes, moves or goes", () => {
  assert.deepEqual(
    hydrationProblems(
      [settled("Orders", 100), { ...settled("Theo Park", 140), topNow: 140.8 }],
      [],
    ),
    [],
  );
  const [changed] = hydrationProblems(
    [{ ...settled("Ctrl", 20), textNow: "⌘" }],
    [],
  );
  assert.match(changed ?? "", /changes its words/);
  const [moved] = hydrationProblems(
    [{ ...settled("Button", 2400), topNow: 248 }],
    [],
  );
  assert.match(moved ?? "", /moves.*2152px up/);
  const replaced = { ...settled("Ctrl", 20), textNow: null, topNow: null };
  assert.match(hydrationProblems([replaced], [])[0] ?? "", /disappears/);
  assert.deepEqual(hydrationProblems([replaced], [at("Ctrl", 20)]), []);
  assert.match(
    hydrationProblems([replaced], [at("⌘", 20)])[0] ?? "",
    /disappears/,
  );
});

await test("the hydration check fails on text that moves across or appears", () => {
  const across = { ...settled("Sort", 40), left: 200, leftNow: 300.4 };
  assert.match(
    hydrationProblems([across], [])[0] ?? "",
    /1 text element moves.*100.4px right/,
  );
  assert.deepEqual(hydrationProblems([{ ...across, leftNow: 200.8 }], []), []);
  const orders = settled("Orders", 100);
  assert.match(
    hydrationProblems([orders], [at("Orders", 100), at("Share", 100)])[0] ?? "",
    /1 text element appears.*"Share"/,
  );
  // A chart's labels and text no one sees may appear once it has measured.
  assert.deepEqual(
    hydrationProblems(
      [orders],
      [
        at("Orders", 100),
        { ...at("100 ms", 300), quiet: true },
        { ...at("Use the arrow keys", 300), quiet: true },
      ],
    ),
    [],
  );
  // Text React replaced in place is not new.
  assert.deepEqual(
    hydrationProblems(
      [{ ...orders, textNow: null, topNow: null }],
      [at("Orders", 100)],
    ),
    [],
  );
});

await test("the font check fails on text a pixel apart or different", () => {
  const fallback = [at("Northwind", 40), at("Order #1042", 64)];
  assert.deepEqual(
    fontProblems(fallback, [at("Northwind", 40), at("Order #1042", 64.9)]),
    [],
  );
  assert.match(
    fontProblems(fallback, [at("Northwind", 40), at("Order #1042", 65.2)])[0] ??
      "",
    /1 text element moves/,
  );
  assert.match(
    fontProblems(fallback, [at("Northwind", 40)])[0] ?? "",
    /different text/,
  );
});

await test("the font check fails on a fallback more than 1% off in width", () => {
  assert.deepEqual(
    widthProblems({ "sans 400": 1.006, "mono 400": 0.9997 }),
    [],
  );
  assert.deepEqual(widthProblems({ "sans 500": 0.979 }), [
    "the page's text runs 2.1% narrower in the sans 500 fallback than in the web face",
  ]);
});
