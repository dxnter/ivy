"use client";

import * as stylex from "@stylexjs/stylex";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { Button } from "./button.tsx";
import { languageIcon } from "./code-block.tsx";
import { diffLines } from "./diff.ts";
import type { DiffLine, WordPart } from "./diff.ts";
import { focus } from "./focus.ts";
import { iconChevronsUpDown } from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import { color, font, radius, space, text } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

/**
 * A run of a line in one color, as Shiki's `codeToTokens` returns it with
 * `syntaxTheme`.
 */
export interface DiffToken {
  content: string;
  color?: string | undefined;
}

export interface DiffViewProps {
  /** The text as it was. */
  before: string;
  /** The text as it is now. */
  after: string;
  /**
   * `unified` puts removed lines above the lines that replace them, in one
   * column. `split` puts the text before on the left and after on the
   * right; in a container under 560px wide it falls back to unified.
   * @default "unified"
   */
  layout?: "unified" | "split";
  /**
   * How many unchanged lines show around each change. Longer runs of
   * unchanged lines fold into a row that shows them on a press.
   * @default 3
   */
  context?: number;
  /** A file or record name, shown in a bar above the diff with its counts. */
  title?: string;
  /**
   * The text's language, such as `yaml` or `txt`. It picks the icon beside
   * the title, as CodeBlock's does.
   */
  language?: string;
  /**
   * Colors each side's code: called with the whole text of one side, it
   * returns that text's lines as colored runs, the shape Shiki's
   * `codeToTokens(code, { lang, theme: syntaxTheme }).tokens` has. A line
   * whose runs do not join back into the line shows uncolored.
   */
  highlight?: (code: string) => ReadonlyArray<ReadonlyArray<DiffToken>>;
  /** Names the diff when it has no `title`, such as "Changes to the policy". */
  "aria-label"?: string;
  xstyle?: stylex.StyleXStyles;
}

/** What the diff draws, in order: lines, and runs of unchanged lines folded away. */
type Part =
  | { type: "line"; line: DiffLine; index: number }
  | { type: "fold"; start: number; count: number; header: string | null };

const closed: ReadonlySet<number> = new Set();

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/**
 * The hunk header for the lines from `from` up to the next fold: where the
 * hunk starts and how many lines it spans on each side.
 */
function hunkHeader(lines: ReadonlyArray<DiffLine>, from: number, to: number) {
  let beforeStart = 0;
  let afterStart = 0;
  let beforeCount = 0;
  let afterCount = 0;
  for (let index = 0; index < from; index += 1) {
    beforeStart = lines[index]?.before ?? beforeStart;
    afterStart = lines[index]?.after ?? afterStart;
  }
  let beforeFirst: number | undefined;
  let afterFirst: number | undefined;
  for (let index = from; index < to; index += 1) {
    const line = lines[index];
    if (line?.before !== undefined) {
      beforeFirst ??= line.before;
      beforeCount += 1;
    }
    if (line?.after !== undefined) {
      afterFirst ??= line.after;
      afterCount += 1;
    }
  }
  return `@@ -${beforeFirst ?? beforeStart},${beforeCount} +${afterFirst ?? afterStart},${afterCount} @@`;
}

/**
 * The lines to draw: every changed line with `context` unchanged lines
 * around it, and each longer run of unchanged lines as one fold, unless it
 * was opened. A fold that would hide a single line shows the line instead.
 */
function partsOf(
  lines: ReadonlyArray<DiffLine>,
  context: number,
  open: ReadonlySet<number>,
): Array<Part> {
  const folds: Array<{ start: number; end: number }> = [];
  let run = 0;
  for (let index = 0; index <= lines.length; index += 1) {
    if (index < lines.length && lines[index]?.kind === "equal") {
      run += 1;
      continue;
    }
    if (run > 0) {
      const start = index - run;
      const from = start === 0 ? start : start + context;
      const to = index === lines.length ? index : index - context;
      if (to - from >= 2 && !open.has(from)) {
        folds.push({ start: from, end: to });
      }
    }
    run = 0;
  }
  const parts: Array<Part> = [];
  let index = 0;
  folds.forEach((fold, at) => {
    for (; index < fold.start; index += 1) {
      const line = lines[index];
      if (line) {
        parts.push({ type: "line", line, index });
      }
    }
    const next = folds[at + 1]?.start ?? lines.length;
    parts.push({
      type: "fold",
      start: fold.start,
      count: fold.end - fold.start,
      header:
        fold.end < lines.length ? hunkHeader(lines, fold.end, next) : null,
    });
    index = fold.end;
  });
  for (; index < lines.length; index += 1) {
    const line = lines[index];
    if (line) {
      parts.push({ type: "line", line, index });
    }
  }
  return parts;
}

/** One piece of a drawn line: its text, its color and whether it changed. */
interface Piece {
  text: string;
  color: string | undefined;
  changed: boolean;
}

/** Cuts a line where its colors or its changed words start and end. */
function piecesOf(
  textOfLine: string,
  tokens: ReadonlyArray<DiffToken> | undefined,
  words: ReadonlyArray<WordPart> | undefined,
): Array<Piece> {
  const colored =
    tokens !== undefined &&
    tokens.map((token) => token.content).join("") === textOfLine
      ? tokens
      : [{ content: textOfLine, color: undefined }];
  const marked = words ?? [{ text: textOfLine, changed: false }];
  const pieces: Array<Piece> = [];
  let t = 0;
  let w = 0;
  let tokenLeft = colored[0]?.content.length ?? 0;
  let wordLeft = marked[0]?.text.length ?? 0;
  let at = 0;
  while (at < textOfLine.length) {
    while (tokenLeft === 0 && t < colored.length - 1) {
      t += 1;
      tokenLeft = colored[t]?.content.length ?? 0;
    }
    while (wordLeft === 0 && w < marked.length - 1) {
      w += 1;
      wordLeft = marked[w]?.text.length ?? 0;
    }
    const take = Math.max(1, Math.min(tokenLeft, wordLeft));
    const piece: Piece = {
      text: textOfLine.slice(at, at + take),
      color: colored[t]?.color,
      changed: marked[w]?.changed ?? false,
    };
    const last = pieces.at(-1);
    if (last && last.color === piece.color && last.changed === piece.changed) {
      last.text += piece.text;
    } else {
      pieces.push(piece);
    }
    at += take;
    tokenLeft -= take;
    wordLeft -= take;
  }
  return pieces;
}

/**
 * The differences between two versions of a text, line by line, with the
 * changed words inside a changed line marked. Unchanged lines away from a
 * change fold into a row that shows them. For code, configuration, a
 * record's history or a paragraph of prose.
 */
export function DiffView({
  before,
  after,
  layout = "unified",
  context = 3,
  title,
  language,
  highlight,
  "aria-label": label,
  xstyle,
}: DiffViewProps) {
  const titleId = useId();
  const lines = useMemo(() => diffLines(before, after), [before, after]);
  const colors = useMemo(
    () =>
      highlight
        ? { before: highlight(before), after: highlight(after) }
        : undefined,
    [highlight, before, after],
  );
  // Folds opened in this diff; another diff starts with every fold closed.
  const [opened, setOpened] = useState<{
    lines: ReadonlyArray<DiffLine>;
    starts: ReadonlySet<number>;
  }>({ lines, starts: new Set() });
  const open = opened.lines === lines ? opened.starts : closed;
  const parts = useMemo(
    () => partsOf(lines, Math.max(0, context), open),
    [lines, context, open],
  );
  const frame = useRef<HTMLDivElement>(null);
  const reveal = useRef<number | null>(null);

  // A fold's button goes once the fold opens, so focus moves to the first
  // line it showed, in whichever layout is on screen.
  useEffect(() => {
    if (reveal.current === null) {
      return;
    }
    const rows = frame.current?.querySelectorAll<HTMLElement>(
      `[data-line="${reveal.current}"]`,
    );
    reveal.current = null;
    const shown = Array.from(rows ?? []).find(
      (row) => row.checkVisibility?.() ?? true,
    );
    shown?.focus();
  }, [open]);

  const expand = (start: number) => {
    setOpened({ lines, starts: new Set([...open, start]) });
    reveal.current = start;
  };

  const added = lines.filter((line) => line.kind === "add").length;
  const removed = lines.filter((line) => line.kind === "remove").length;
  const unchanged = added === 0 && removed === 0;

  const tokensOf = (line: DiffLine, side: "before" | "after") => {
    const number = line[side];
    return number === undefined ? undefined : colors?.[side][number - 1];
  };

  const content = (line: DiffLine, side: "before" | "after") =>
    piecesOf(line.text, tokensOf(line, side), line.words).map((piece, at) => (
      <span
        // oxlint-disable-next-line react/no-array-index-key -- a piece is its place in the line.
        key={at}
        {...stylex.props(
          piece.color !== undefined && s.tint(piece.color),
          piece.changed && (line.kind === "add" ? s.wordAdded : s.wordRemoved),
        )}
      >
        {piece.text}
      </span>
    ));

  const digits = String(
    Math.max(1, splitCount(before), splitCount(after)),
  ).length;
  const numberColumn = s.numberColumn(`calc(${digits}ch + ${space[4]})`);

  const foldRow = (part: Extract<Part, { type: "fold" }>, span: number) => (
    <tr key={`fold-${part.start}`}>
      <td colSpan={span} {...stylex.props(s.fold)}>
        <span {...stylex.props(s.foldContent)}>
          <Button
            size="sm"
            variant="ghost"
            icon={iconChevronsUpDown}
            onClick={() => expand(part.start)}
          >
            {`Show ${plural(part.count, "unchanged line", "unchanged lines")}`}
          </Button>
          {part.header !== null && (
            <span {...stylex.props(s.hunk)}>{part.header}</span>
          )}
        </span>
      </td>
    </tr>
  );

  const name =
    title === undefined
      ? label === undefined
        ? {}
        : { "aria-label": label }
      : { "aria-labelledby": titleId };

  const header = (
    cells: Array<string>,
    widths: Array<stylex.StyleXStyles | null>,
  ) => (
    <>
      <colgroup>
        {widths.map((width, at) => (
          // oxlint-disable-next-line react/no-array-index-key -- a column is its place.
          <col key={at} {...stylex.props(width)} />
        ))}
      </colgroup>
      <thead>
        <tr {...stylex.props(s.headRow)}>
          {cells.map((cell) => (
            <th key={cell} scope="col" {...stylex.props(s.headCell)}>
              <span {...stylex.props(visuallyHidden.text)}>{cell}</span>
            </th>
          ))}
        </tr>
      </thead>
    </>
  );

  const unified = (
    <table
      {...name}
      {...stylex.props(s.table, layout === "split" && s.narrowOnly)}
    >
      {header(
        ["Line before", "Line after", "Change", "Text"],
        [numberColumn, numberColumn, s.markerColumn, null],
      )}
      <tbody>
        {parts.map((part) => {
          if (part.type === "fold") {
            return foldRow(part, 4);
          }
          const { line, index } = part;
          return (
            <tr
              key={index}
              data-line={index}
              tabIndex={-1}
              {...stylex.props(focus.ring, s.ringInside)}
            >
              <td
                {...stylex.props(
                  s.number,
                  tones[line.kind],
                  line.kind !== "equal" && bars[line.kind],
                )}
              >
                {line.before}
              </td>
              <td {...stylex.props(s.number, tones[line.kind])}>
                {line.after}
              </td>
              <td
                {...stylex.props(
                  s.marker,
                  tones[line.kind],
                  markers[line.kind],
                )}
              >
                {marker(line.kind)}
              </td>
              <td {...stylex.props(s.text, tones[line.kind])}>
                {content(line, line.kind === "add" ? "after" : "before")}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );

  const split = layout === "split" && (
    <table {...name} {...stylex.props(s.table, s.wideOnly)}>
      {header(
        [
          "Line before",
          "Change before",
          "Before",
          "Line after",
          "Change after",
          "After",
        ],
        [
          numberColumn,
          s.markerColumn,
          null,
          numberColumn,
          s.markerColumn,
          null,
        ],
      )}
      <tbody>
        {splitRows(parts).map((row) => {
          if (row.type === "fold") {
            return foldRow(row, 6);
          }
          const { left, right, index } = row;
          const side = (
            line: DiffLine | undefined,
            which: "before" | "after",
          ) => {
            if (!line) {
              return <td colSpan={3} {...stylex.props(s.text, s.filler)} />;
            }
            return (
              <>
                <td
                  {...stylex.props(
                    s.number,
                    tones[line.kind],
                    line.kind !== "equal" && bars[line.kind],
                  )}
                >
                  {line[which]}
                </td>
                <td
                  {...stylex.props(
                    s.marker,
                    tones[line.kind],
                    markers[line.kind],
                  )}
                >
                  {marker(line.kind)}
                </td>
                <td {...stylex.props(s.text, tones[line.kind])}>
                  {content(line, which)}
                </td>
              </>
            );
          };
          return (
            <tr
              key={index}
              data-line={index}
              tabIndex={-1}
              {...stylex.props(focus.ring, s.ringInside)}
            >
              {side(left, "before")}
              {side(right, "after")}
            </tr>
          );
        })}
      </tbody>
    </table>
  );

  return (
    <div ref={frame} {...stylex.props(s.frame, xstyle)}>
      {title !== undefined && (
        <div {...stylex.props(s.bar)}>
          <span {...stylex.props(s.title)}>
            <Icon icon={languageIcon(language)} size="sm" />
            <span id={titleId}>{title}</span>
          </span>
          <span {...stylex.props(s.counts)}>
            <span aria-hidden="true" {...stylex.props(s.countAdded)}>
              +{added}
            </span>
            <span aria-hidden="true" {...stylex.props(s.countRemoved)}>
              −{removed}
            </span>
            <span {...stylex.props(visuallyHidden.text)}>
              {`${plural(added, "line", "lines")} added, ${removed} removed`}
            </span>
          </span>
        </div>
      )}
      {unchanged ? (
        <p {...stylex.props(s.none)}>No changes.</p>
      ) : (
        <>
          {split}
          {unified}
        </>
      )}
    </div>
  );
}

const splitCount = (value: string) => value.split("\n").length;

/** The sign of a changed line, and its word for assistive technology. */
const marker = (kind: DiffLine["kind"]) =>
  kind === "equal" ? null : (
    <>
      <span aria-hidden="true">{kind === "add" ? "+" : "−"}</span>
      <span {...stylex.props(visuallyHidden.text)}>
        {kind === "add" ? "Added" : "Removed"}
      </span>
    </>
  );

type SplitRow =
  | Extract<Part, { type: "fold" }>
  | { type: "pair"; left?: DiffLine; right?: DiffLine; index: number };

/**
 * Side-by-side rows: a shared line on both sides, and each change's removed
 * lines beside the added lines that replace them, in order.
 */
function splitRows(parts: ReadonlyArray<Part>): Array<SplitRow> {
  const rows: Array<SplitRow> = [];
  let removed: Array<{ line: DiffLine; index: number }> = [];
  let added: Array<{ line: DiffLine; index: number }> = [];
  const flush = () => {
    const count = Math.max(removed.length, added.length);
    for (let at = 0; at < count; at += 1) {
      const left = removed[at];
      const right = added[at];
      rows.push({
        type: "pair",
        ...(left ? { left: left.line } : {}),
        ...(right ? { right: right.line } : {}),
        index: (left ?? right)?.index ?? 0,
      });
    }
    removed = [];
    added = [];
  };
  for (const part of parts) {
    if (part.type === "fold") {
      flush();
      rows.push(part);
    } else if (part.line.kind === "remove") {
      if (added.length > 0) {
        flush();
      }
      removed.push(part);
    } else if (part.line.kind === "add") {
      added.push(part);
    } else {
      flush();
      rows.push({
        type: "pair",
        left: part.line,
        right: part.line,
        index: part.index,
      });
    }
  }
  flush();
  return rows;
}

const narrow = "@container ivy-diff-view (max-width: 559px)";

const s = stylex.create({
  frame: {
    // A size container has no width of its own, so fill the parent, or a
    // parent that sizes to its content collapses it.
    width: "100%",
    containerType: "inline-size",
    containerName: "ivy-diff-view",
    minWidth: 0,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    borderRadius: radius.card,
    overflow: "hidden",
    color: color.textPrimary,
    backgroundColor: color.surfaceSunken,
  },
  bar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space[3],
    minHeight: space[10],
    paddingInline: space[4],
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
    fontFamily: font.mono,
    fontSize: text.microSize,
    color: color.textMuted,
    backgroundColor: color.surfaceCanvas,
  },
  title: {
    display: "inline-flex",
    alignItems: "center",
    gap: space[2],
    minWidth: 0,
    overflowWrap: "anywhere",
  },
  counts: {
    display: "inline-flex",
    gap: space[2],
    flexShrink: 0,
    fontVariantNumeric: "tabular-nums",
  },
  countAdded: { color: color.successText },
  countRemoved: { color: color.dangerText },
  none: {
    margin: 0,
    padding: space[4],
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
  table: {
    width: "100%",
    tableLayout: "fixed",
    borderCollapse: "collapse",
    fontFamily: font.mono,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    tabSize: 2,
  },
  wideOnly: { display: { default: "table", [narrow]: "none" } },
  narrowOnly: { display: { default: "none", [narrow]: "table" } },
  numberColumn: (width: string) => ({ width }),
  markerColumn: { width: space[5] },
  // The header row names the columns for assistive technology and takes no
  // height.
  headRow: { height: 0 },
  headCell: { height: 0, padding: 0, borderWidth: 0 },
  // The row's cells fill it edge to edge, so the ring is drawn inside.
  ringInside: { outlineOffset: -2 },
  number: {
    paddingInline: space[2],
    textAlign: "end",
    verticalAlign: "top",
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
    userSelect: "none",
  },
  marker: {
    verticalAlign: "top",
    textAlign: "center",
    userSelect: "none",
  },
  // A blank line keeps its height: a cell's height is its least.
  text: {
    height: text.smallLeading,
    paddingInlineEnd: space[4],
    verticalAlign: "top",
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
  },
  filler: { backgroundColor: color.surfaceCanvas },
  tint: (value: string) => ({ color: value }),
  wordAdded: {
    borderRadius: 2,
    backgroundColor: color.successStroke,
  },
  wordRemoved: {
    borderRadius: 2,
    backgroundColor: color.dangerStroke,
  },
  fold: {
    padding: 0,
    borderBlockWidth: 1,
    borderBlockStyle: "solid",
    borderBlockColor: color.strokeSubtle,
    backgroundColor: color.surfaceCanvas,
  },
  foldContent: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: space[3],
    paddingBlock: space[1],
    paddingInline: space[1],
  },
  hunk: {
    minWidth: 0,
    paddingInline: space[2],
    color: color.textMuted,
    fontSize: text.microSize,
    overflowWrap: "anywhere",
  },
});

const tones = stylex.create({
  equal: {},
  add: { backgroundColor: color.successSubtle },
  remove: { backgroundColor: color.dangerSubtle },
});

const markers = stylex.create({
  equal: {},
  add: { color: color.successText },
  remove: { color: color.dangerText },
});

// A bar down the start of a changed line, as the site's own code blocks
// mark one, so a change reads by shape as well as by tint.
const bars = stylex.create({
  add: { boxShadow: `inset 2px 0 ${color.successSolid}` },
  remove: { boxShadow: `inset 2px 0 ${color.dangerSolid}` },
});
