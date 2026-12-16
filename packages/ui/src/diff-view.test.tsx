import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { DiffView } from "./diff-view.tsx";
import { diffLines, diffSequences, diffWords, splitLines } from "./diff.ts";

afterEach(cleanup);

const lines = (count: number, prefix = "line") =>
  Array.from({ length: count }, (_, at) => `${prefix} ${at + 1}`);

/** Applies an edit script to `a`, which must give `b`. */
function apply<T>(a: Array<T>, b: Array<T>) {
  const steps = diffSequences(a, b);
  const out: Array<T> = [];
  let i = 0;
  let j = 0;
  for (const step of steps) {
    if (step === "equal") {
      expect(a[i]).toBe(b[j]);
      out.push(a[i] as T);
      i += 1;
      j += 1;
    } else if (step === "remove") {
      i += 1;
    } else {
      out.push(b[j] as T);
      j += 1;
    }
  }
  return { out, steps };
}

describe("diffSequences", () => {
  it("finds the shortest edit script", () => {
    const a = "ABCABBA".split("");
    const b = "CBABAC".split("");
    const { out, steps } = apply(a, b);
    expect(out).toEqual(b);
    expect(steps.filter((step) => step !== "equal")).toHaveLength(5);
  });

  it("turns any text into any other", () => {
    let seed = 7;
    const next = () => {
      seed = (seed * 48_271) % 2_147_483_647;
      return seed;
    };
    for (let round = 0; round < 50; round += 1) {
      const a = Array.from({ length: next() % 30 }, () => "abcd"[next() % 4]);
      const b = Array.from({ length: next() % 30 }, () => "abcd"[next() % 4]);
      expect(apply(a, b).out).toEqual(b);
    }
  });

  it("puts a change's removals before its additions", () => {
    expect(diffSequences(["a", "x", "c"], ["a", "y", "c"])).toEqual([
      "equal",
      "remove",
      "add",
      "equal",
    ]);
  });

  it("handles empty sides", () => {
    expect(diffSequences([], ["a"])).toEqual(["add"]);
    expect(diffSequences(["a"], [])).toEqual(["remove"]);
    expect(diffSequences([], [])).toEqual([]);
  });
});

describe("diffLines", () => {
  it("numbers each line on the sides it is on", () => {
    expect(diffLines("a\nb\nc\n", "a\nc\nd\n")).toEqual([
      { kind: "equal", before: 1, after: 1, text: "a" },
      { kind: "remove", before: 2, text: "b" },
      { kind: "equal", before: 3, after: 2, text: "c" },
      { kind: "add", after: 3, text: "d" },
    ]);
  });

  it("ignores the break at the end and reads Windows line endings", () => {
    expect(splitLines("a\r\nb\n")).toEqual(["a", "b"]);
    expect(splitLines("")).toEqual([]);
  });

  it("marks the changed words of a line edited in place", () => {
    const [removed, added] = diffLines("retries: 3\n", "retries: 5\n");
    expect(removed?.words).toEqual([
      { text: "retries: ", changed: false },
      { text: "3", changed: true },
    ]);
    expect(added?.words).toEqual([
      { text: "retries: ", changed: false },
      { text: "5", changed: true },
    ]);
  });

  it("marks no words in a line rewritten whole", () => {
    expect(diffWords("Ship on Monday", "Invoice was paid")).toBeNull();
  });
});

const before = lines(40).join("\n");
const after = lines(40)
  .map((line, at) => (at === 19 ? "line 20 edited" : line))
  .join("\n");

describe("DiffView", () => {
  it("shows changes with context and folds the rest", () => {
    render(<DiffView before={before} after={after} aria-label="Changes" />);
    const table = screen.getByRole("table", { name: "Changes" });
    // 3 lines of context either side, the removed and added line, and a
    // fold above and below.
    expect(within(table).getAllByRole("row")).toHaveLength(1 + 3 + 2 + 3 + 2);
    expect(
      within(table).getByRole("button", { name: "Show 16 unchanged lines" }),
    ).toBeTruthy();
    expect(
      within(table).getByRole("button", { name: "Show 17 unchanged lines" }),
    ).toBeTruthy();
    expect(table.textContent).toContain("Removed");
    expect(table.textContent).toContain("Added");
  });

  it("writes the hunk header beside the fold above a change", () => {
    render(<DiffView before={before} after={after} aria-label="Changes" />);
    expect(screen.getByText("@@ -17,7 +17,7 @@")).toBeTruthy();
  });

  it("opens a fold and moves focus to its first line", () => {
    render(<DiffView before={before} after={after} aria-label="Changes" />);
    fireEvent.click(
      screen.getByRole("button", { name: "Show 16 unchanged lines" }),
    );
    expect(
      screen.queryByRole("button", { name: "Show 16 unchanged lines" }),
    ).toBeNull();
    expect(document.activeElement?.textContent).toContain("line 1");
  });

  it("follows `context`", () => {
    render(
      <DiffView
        before={before}
        after={after}
        context={0}
        aria-label="Changes"
      />,
    );
    expect(
      screen.getByRole("button", { name: "Show 19 unchanged lines" }),
    ).toBeTruthy();
  });

  it("shows a single unchanged line rather than folding it", () => {
    const short = lines(8).join("\n");
    render(
      <DiffView
        before={short}
        after={short.replace("line 5", "line five")}
        aria-label="Changes"
      />,
    );
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("names itself after its title and counts the changes", () => {
    render(
      <DiffView
        before={before}
        after={after}
        title="lines.txt"
        language="txt"
      />,
    );
    expect(screen.getByRole("table", { name: "lines.txt" })).toBeTruthy();
    expect(screen.getByText("1 line added, 1 removed")).toBeTruthy();
  });

  it("draws both layouts in split, for the container to choose", () => {
    render(
      <DiffView
        before={before}
        after={after}
        layout="split"
        aria-label="Changes"
      />,
    );
    const [wide, narrow] = screen.getAllByRole("table", { hidden: true });
    expect(
      within(wide as HTMLElement).getAllByRole("columnheader"),
    ).toHaveLength(6);
    expect(
      within(narrow as HTMLElement).getAllByRole("columnheader"),
    ).toHaveLength(4);
  });

  it("colors lines from `highlight`, and drops colors that do not fit", () => {
    const { container } = render(
      <DiffView
        before={"key: one\n"}
        after={"key: two\n"}
        aria-label="Changes"
        highlight={(code) =>
          code
            .trimEnd()
            .split("\n")
            .map((line) =>
              line.includes("one")
                ? [
                    { content: "key", color: "var(--ivy-syntax-property)" },
                    { content: ": one" },
                  ]
                : [{ content: "something else", color: "red" }],
            )
        }
      />,
    );
    const styled = Array.from(container.querySelectorAll("span")).filter(
      (span) => span.textContent === "key",
    );
    expect(styled.length).toBeGreaterThan(0);
    expect(container.textContent).toContain("two");
  });

  it("says when the texts are the same", () => {
    render(<DiffView before="same" after="same" aria-label="Changes" />);
    expect(screen.getByText("No changes.")).toBeTruthy();
  });
});
