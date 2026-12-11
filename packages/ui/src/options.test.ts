// @vitest-environment node
import { describe, expect, it } from "vitest";

import { flatten, isGrouped, matchRange, searchText } from "./options.ts";

describe("matchRange", () => {
  it("finds the query ignoring case", () => {
    expect(matchRange("Search index", "INDEX")).toEqual([7, 12]);
  });

  it("finds the query ignoring accents, in the original's positions", () => {
    expect(matchRange("Zürich", "zur")).toEqual([0, 3]);
    expect(matchRange("São Paulo", "sao p")).toEqual([0, 5]);
  });

  it("is null for no match or an empty query", () => {
    expect(matchRange("Tokyo", "osaka")).toBeNull();
    expect(matchRange("Tokyo", "  ")).toBeNull();
  });
});

describe("option lists", () => {
  const flat = [
    { value: "a", label: "Alpha", keywords: ["first"] },
    { value: "b", label: "Beta" },
  ];
  const grouped = [{ label: "Letters", items: flat }];

  it("tells grouped lists from flat ones and flattens them", () => {
    expect(isGrouped(flat)).toBe(false);
    expect(isGrouped(grouped)).toBe(true);
    expect(flatten(grouped).map((o) => o.value)).toEqual(["a", "b"]);
  });

  it("searches an option by label and keywords", () => {
    expect(searchText(flat[0] ?? { value: "", label: "" })).toEqual([
      "Alpha",
      "first",
    ]);
  });
});
