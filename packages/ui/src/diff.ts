// The differences between two texts, line by line and, inside a line that
// changed, word by word. DiffView draws what these return.

/** One step of an edit script: an item both sides share, or one removed or added. */
export type EditKind = "equal" | "remove" | "add";

/**
 * The shortest edit script that turns `a` into `b`, by Myers' O(ND)
 * algorithm: the items both share, in order, with the ones only `a` has
 * marked removed and the ones only `b` has marked added. Within a change,
 * removals come before additions.
 */
export function diffSequences<T>(
  a: ReadonlyArray<T>,
  b: ReadonlyArray<T>,
): Array<EditKind> {
  // The shared start and end cost nothing to find and shrink the search.
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) {
    head += 1;
  }
  let tail = 0;
  while (
    tail < a.length - head &&
    tail < b.length - head &&
    a[a.length - 1 - tail] === b[b.length - 1 - tail]
  ) {
    tail += 1;
  }
  const middle = myers(
    a.slice(head, a.length - tail),
    b.slice(head, b.length - tail),
  );
  return [
    ...Array.from({ length: head }, () => "equal" as const),
    ...middle,
    ...Array.from({ length: tail }, () => "equal" as const),
  ];
}

function myers<T>(a: ReadonlyArray<T>, b: ReadonlyArray<T>): Array<EditKind> {
  const n = a.length;
  const m = b.length;
  if (n === 0 || m === 0) {
    return [
      ...Array.from({ length: n }, () => "remove" as const),
      ...Array.from({ length: m }, () => "add" as const),
    ];
  }
  const max = n + m;
  const offset = max + 1;
  // v[k] is the furthest x reached on diagonal k = x - y.
  const v = new Int32Array(2 * max + 3);
  // Each round keeps only the diagonals it could reach, so the trace grows
  // with the square of the number of edits rather than the texts' length.
  const trace: Array<Int32Array> = [];
  let found = -1;
  for (let d = 0; d <= max && found < 0; d += 1) {
    trace.push(v.slice(offset - d, offset + d + 1));
    for (let k = -d; k <= d; k += 2) {
      const down =
        k === -d ||
        (k !== d && (v[offset + k - 1] ?? 0) < (v[offset + k + 1] ?? 0));
      let x = down ? (v[offset + k + 1] ?? 0) : (v[offset + k - 1] ?? 0) + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) {
        x += 1;
        y += 1;
      }
      v[offset + k] = x;
      if (x >= n && y >= m) {
        found = d;
        break;
      }
    }
  }
  // Walk back from the end, reading each round's diagonals as they were
  // before it moved.
  const steps: Array<EditKind> = [];
  let x = n;
  let y = m;
  for (let d = found; d > 0; d -= 1) {
    const before = trace[d];
    if (before === undefined) {
      break;
    }
    const at = (k: number) => before[k + d] ?? 0;
    const k = x - y;
    const down = k === -d || (k !== d && at(k - 1) < at(k + 1));
    const previousK = down ? k + 1 : k - 1;
    const previousX = at(previousK);
    const previousY = previousX - previousK;
    while (x > previousX && y > previousY) {
      steps.push("equal");
      x -= 1;
      y -= 1;
    }
    if (down) {
      steps.push("add");
      y -= 1;
    } else {
      steps.push("remove");
      x -= 1;
    }
  }
  while (x > 0 && y > 0) {
    steps.push("equal");
    x -= 1;
    y -= 1;
  }
  steps.reverse();
  return removalsFirst(steps);
}

/** Puts each run of removals and additions in that order, removals first. */
function removalsFirst(steps: Array<EditKind>): Array<EditKind> {
  const out: Array<EditKind> = [];
  let removed = 0;
  let added = 0;
  const flush = () => {
    for (; removed > 0; removed -= 1) {
      out.push("remove");
    }
    for (; added > 0; added -= 1) {
      out.push("add");
    }
  };
  for (const step of steps) {
    if (step === "equal") {
      flush();
      out.push("equal");
    } else if (step === "remove") {
      removed += 1;
    } else {
      added += 1;
    }
  }
  flush();
  return out;
}

/** A text's lines, without the line break that ends the last one. */
export function splitLines(text: string): Array<string> {
  if (text === "") {
    return [];
  }
  const lines = text.split(/\r?\n/);
  if (lines.at(-1) === "") {
    lines.pop();
  }
  return lines;
}

/** A piece of a line, and whether it is the part that changed. */
export interface WordPart {
  text: string;
  changed: boolean;
}

/** A line of a diff, with its number on each side it is on. */
export interface DiffLine {
  kind: EditKind;
  /** Its number in the text before, from 1; absent on an added line. */
  before?: number;
  /** Its number in the text after, from 1; absent on a removed line. */
  after?: number;
  text: string;
  /**
   * The line in pieces, the changed words marked, when it pairs with a line
   * on the other side that is close enough to compare.
   */
  words?: Array<WordPart>;
}

// Words, runs of spaces and single marks, so "limit: 10" changing to
// "limit: 20" marks only the number.
const wordPattern = /[\p{L}\p{N}_]+|\s+|[^\p{L}\p{N}_\s]/gu;

const merge = (parts: Array<WordPart>): Array<WordPart> => {
  const merged: Array<WordPart> = [];
  for (const part of parts) {
    const last = merged.at(-1);
    if (last && last.changed === part.changed) {
      last.text += part.text;
    } else {
      merged.push({ ...part });
    }
  }
  return merged;
};

/**
 * The words that differ between two versions of a line, for each side, or
 * null when the lines share too little for marking words to help: then the
 * whole line reads as replaced.
 */
export function diffWords(
  before: string,
  after: string,
): { before: Array<WordPart>; after: Array<WordPart> } | null {
  const a = before.match(wordPattern) ?? [];
  const b = after.match(wordPattern) ?? [];
  const steps = diffSequences(a, b);
  const left: Array<WordPart> = [];
  const right: Array<WordPart> = [];
  let i = 0;
  let j = 0;
  let shared = 0;
  for (const step of steps) {
    if (step === "equal") {
      const word = a[i] ?? "";
      if (word.trim() !== "") {
        shared += word.length;
      }
      left.push({ text: word, changed: false });
      right.push({ text: b[j] ?? "", changed: false });
      i += 1;
      j += 1;
    } else if (step === "remove") {
      left.push({ text: a[i] ?? "", changed: true });
      i += 1;
    } else {
      right.push({ text: b[j] ?? "", changed: true });
      j += 1;
    }
  }
  // Under half the longer line in common, ignoring spaces: a rewrite, not
  // an edit.
  const longer = Math.max(
    before.replaceAll(/\s/g, "").length,
    after.replaceAll(/\s/g, "").length,
  );
  if (longer === 0 || shared / longer < 0.5) {
    return null;
  }
  return { before: merge(left), after: merge(right) };
}

/**
 * The lines of a diff of two texts, in reading order: shared lines, and
 * each change as its removed lines followed by its added ones. A removed
 * line and the added line in the same place carry their changed words.
 */
export function diffLines(before: string, after: string): Array<DiffLine> {
  const a = splitLines(before);
  const b = splitLines(after);
  const steps = diffSequences(a, b);
  const lines: Array<DiffLine> = [];
  let i = 0;
  let j = 0;
  let removed: Array<DiffLine> = [];
  let added: Array<DiffLine> = [];
  const flush = () => {
    const pairs = Math.min(removed.length, added.length);
    for (let index = 0; index < pairs; index += 1) {
      const left = removed[index];
      const right = added[index];
      if (left && right) {
        const words = diffWords(left.text, right.text);
        if (words) {
          left.words = words.before;
          right.words = words.after;
        }
      }
    }
    lines.push(...removed, ...added);
    removed = [];
    added = [];
  };
  for (const step of steps) {
    if (step === "equal") {
      flush();
      lines.push({
        kind: "equal",
        before: i + 1,
        after: j + 1,
        text: a[i] ?? "",
      });
      i += 1;
      j += 1;
    } else if (step === "remove") {
      removed.push({ kind: "remove", before: i + 1, text: a[i] ?? "" });
      i += 1;
    } else {
      added.push({ kind: "add", after: j + 1, text: b[j] ?? "" });
      j += 1;
    }
  }
  flush();
  return lines;
}
