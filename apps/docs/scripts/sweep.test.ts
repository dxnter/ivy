import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { test } from "node:test";

import { remarkOnlyExamples } from "../lib/remark-examples.ts";
import { workbenchGroups } from "./sweep.ts";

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
