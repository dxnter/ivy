"use client";

import * as stylex from "@stylexjs/stylex";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { KeyboardEvent, ReactNode } from "react";

import { Button, IconButton } from "./button.tsx";
import { Chip, ChipGroup } from "./chips.tsx";
import { CopyButton } from "./copy-button.tsx";
import { focus } from "./focus.ts";
import { iconArrowDown, iconChevronDown, iconChevronUp } from "./icon-set.ts";
import { SearchField } from "./search-field.tsx";
import { Skeleton } from "./skeleton.tsx";
import { Toggle } from "./toggle-group.tsx";
import { color, font, radius, shadow, space, text } from "./tokens.stylex.ts";
import { Tooltip } from "./tooltip.tsx";

export type LogLevel = "error" | "warn" | "info" | "debug";

export interface LogLine {
  /** When it was written, as an ISO 8601 string: `"2026-03-14T09:30:05.120Z"`. */
  time: string;
  level: LogLevel;
  message: string;
}

export interface LogViewProps {
  /** The lines, oldest first. Add lines by passing a longer array. */
  lines: ReadonlyArray<LogLine>;
  /** Names the lines for assistive technology, such as "Build log". */
  label: string;
  /**
   * Keeps the newest line in view as lines arrive. Scrolling up pauses it
   * and shows a button that jumps to the newest line with a count of the
   * lines that arrived since; scrolling back to the end resumes it.
   * @default false
   */
  follow?: boolean;
  /** Shows placeholder lines while the first lines load. */
  loading?: boolean;
  /**
   * What shows when there are no lines: text, or an EmptyState, such as
   * one that says the log could not be loaded.
   * @default "No log lines yet."
   */
  empty?: ReactNode;
  /** Formats times and counts; defaults to the runtime's locale. */
  locale?: string;
  /**
   * The time zone times are shown in, such as `"UTC"`. Defaults to the
   * person's own, which a server cannot know: pass one for a page rendered
   * on a server.
   */
  timeZone?: string;
  xstyle?: stylex.StyleXStyles;
}

const levels: ReadonlyArray<LogLevel> = ["error", "warn", "info", "debug"];

const levelNames: Readonly<Record<LogLevel, string>> = {
  error: "Error",
  warn: "Warn",
  info: "Info",
  debug: "Debug",
};

/** A line's height while lines do not wrap: every row is this tall. */
const rowHeight = 20;
/** Rows drawn beyond each edge of the view, so a fast scroll shows no gap. */
const overscan = 12;

/** A line as text, for the clipboard: its ISO time, level and message. */
const lineText = (line: LogLine) =>
  `${line.time} ${line.level.toUpperCase()} ${line.message}`;

/** Space above the first line and below the last, inside the view. */
const edge = 8;

const atEnd = (node: HTMLElement) =>
  node.scrollTop + node.clientHeight >= node.scrollHeight - 2;

/** Where a key moves the current line, or null for a key that does not. */
function keyMove(
  key: string,
  {
    from,
    step,
    page,
    last,
  }: { from: number; step: number; page: number; last: number },
): number | null {
  switch (key) {
    case "ArrowDown":
      return from + step;
    case "ArrowUp":
      return from - step;
    case "PageDown":
      return from + page;
    case "PageUp":
      return from - page;
    case "Home":
      return 0;
    case "End":
      return last;
    default:
      return null;
  }
}

/** The last row whose top is at or above `y`. */
function rowAt(offsets: Float64Array, y: number) {
  let low = 0;
  let high = offsets.length - 2;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if ((offsets[middle] ?? 0) <= y) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return Math.max(0, low);
}

/** Cuts a message where the search matches, case aside. */
function marked(message: string, query: string): Array<[string, boolean]> {
  if (query === "") {
    return [[message, false]];
  }
  const lower = message.toLowerCase();
  // A letter whose lowercase is longer would shift every match after it.
  if (lower.length !== message.length) {
    return [[message, false]];
  }
  const pieces: Array<[string, boolean]> = [];
  let at = 0;
  for (
    let found = lower.indexOf(query);
    found >= 0;
    found = lower.indexOf(query, found + query.length)
  ) {
    if (found > at) {
      pieces.push([message.slice(at, found), false]);
    }
    pieces.push([message.slice(found, found + query.length), true]);
    at = found + query.length;
  }
  if (at < message.length) {
    pieces.push([message.slice(at), false]);
  }
  return pieces;
}

/**
 * A console of log lines in the mono face: each line's time, level and
 * message. Filters by level with a count of each, searches with matches
 * highlighted and stepped through, and draws only the rows in view, so ten
 * thousand lines scroll as smoothly as ten. With `follow` it keeps the
 * newest line in view as lines arrive.
 */
export function LogView({
  lines,
  label,
  follow = false,
  loading = false,
  empty = "No log lines yet.",
  locale,
  timeZone,
  xstyle,
}: LogViewProps) {
  const id = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<Array<string>>([...levels]);
  const [query, setQuery] = useState("");
  const [matchAt, setMatchAt] = useState(-1);
  const [current, setCurrent] = useState<number | null>(null);
  const [wrap, setWrap] = useState(false);
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(400);
  // Heights of wrapped rows as drawn, by line; a row not yet drawn counts as
  // one line tall.
  const [heights, setHeights] = useState<ReadonlyMap<number, number>>(
    () => new Map(),
  );
  const rowObserver = useRef<ResizeObserver | null>(null);
  // The line kept at the top of the view while wrapping changes the rows'
  // heights, until the person scrolls.
  const anchor = useRef<number | null>(null);
  const [paused, setPaused] = useState<number | null>(null);

  const formats = useMemo(() => {
    const time = new Intl.DateTimeFormat(locale, {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      fractionalSecondDigits: 3,
      hourCycle: "h23",
      ...(timeZone === undefined ? {} : { timeZone }),
    });
    const count = new Intl.NumberFormat(locale);
    return {
      time: (iso: string) => {
        const date = new Date(iso);
        return Number.isNaN(date.getTime()) ? iso : time.format(date);
      },
      count: (value: number) => count.format(value),
    };
  }, [locale, timeZone]);

  const counts = useMemo(() => {
    const tally: Record<LogLevel, number> = {
      error: 0,
      warn: 0,
      info: 0,
      debug: 0,
    };
    for (const line of lines) {
      tally[line.level] += 1;
    }
    return tally;
  }, [lines]);

  // The lines shown, as indexes into `lines`.
  const visible = useMemo(() => {
    const on = new Set(shown);
    const kept: Array<number> = [];
    lines.forEach((line, index) => {
      if (on.has(line.level)) {
        kept.push(index);
      }
    });
    return kept;
  }, [lines, shown]);

  const needle = query.trim().toLowerCase();
  // Positions in `visible` of the lines that match the search.
  const matches = useMemo(() => {
    if (needle === "") {
      return [];
    }
    const found: Array<number> = [];
    visible.forEach((index, position) => {
      if (lines[index]?.message.toLowerCase().includes(needle)) {
        found.push(position);
      }
    });
    return found;
  }, [lines, visible, needle]);

  const offsets = useMemo(() => {
    const tops = new Float64Array(visible.length + 1);
    visible.forEach((index, position) => {
      const tall = wrap ? (heights.get(index) ?? rowHeight) : rowHeight;
      tops[position + 1] = (tops[position] ?? 0) + tall;
    });
    return tops;
  }, [visible, wrap, heights]);
  const total = offsets[visible.length] ?? 0;

  // Following, the view is at the end, wherever it last scrolled to: the
  // newest rows are drawn before the browser paints them.
  const following = follow && paused === null;
  const top = following ? Math.max(0, total + edge * 2 - height) : scrollTop;
  const first = rowAt(offsets, top - edge);
  const last = rowAt(offsets, top - edge + height);
  const start = Math.max(0, first - overscan);
  const end = Math.min(visible.length, last + 1 + overscan);

  // The lines are drawn, or placeholders for them, rather than a message.
  const listed = loading || visible.length > 0;
  // The view's height, and its width: a new width wraps every line anew, so
  // the heights measured at the old one are dropped.
  useEffect(() => {
    const node = viewport.current;
    if (!node || typeof ResizeObserver === "undefined") {
      return;
    }
    let width = node.clientWidth;
    const observer = new ResizeObserver(() => {
      if (node.clientWidth !== width) {
        width = node.clientWidth;
        setHeights(new Map());
      }
      setHeight(node.clientHeight);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [listed]);

  useEffect(() => () => rowObserver.current?.disconnect(), []);

  // A wrapped row is measured once drawn and whenever its height changes;
  // a new height moves the rows below it.
  const measureRow = useCallback((row: HTMLDivElement) => {
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    rowObserver.current ??= new ResizeObserver((entries) => {
      setHeights((previous) => {
        let next: Map<number, number> | null = null;
        for (const entry of entries) {
          if (!(entry.target instanceof HTMLElement)) {
            continue;
          }
          const index = Number(entry.target.dataset.line);
          const tall = entry.target.offsetHeight;
          if (tall > 0 && previous.get(index) !== tall) {
            next ??= new Map(previous);
            next.set(index, tall);
          }
        }
        return next ?? previous;
      });
    });
    const observer = rowObserver.current;
    observer.observe(row);
    return () => observer.unobserve(row);
  }, []);

  useLayoutEffect(() => {
    const node = viewport.current;
    if (anchor.current === null || following || !node) {
      return;
    }
    node.scrollTop = (offsets[anchor.current] ?? 0) + edge;
  }, [offsets, following]);

  const release = () => {
    anchor.current = null;
  };

  // Following, the view stays at the end as lines arrive, before the
  // browser paints the lines that pushed it.
  useLayoutEffect(() => {
    const node = viewport.current;
    if (following && node) {
      node.scrollTop = node.scrollHeight;
    }
  }, [following, total]);

  const onScroll = () => {
    const node = viewport.current;
    if (!node) {
      return;
    }
    setScrollTop(node.scrollTop);
    if (!follow) {
      return;
    }
    if (atEnd(node)) {
      setPaused(null);
    } else if (paused === null) {
      setPaused(visible.length);
    }
  };

  const jumpToLatest = () => {
    const node = viewport.current;
    if (node) {
      node.scrollTop = node.scrollHeight;
      setScrollTop(node.scrollTop);
    }
    setPaused(null);
  };

  /** Scrolls the row at `position` into view, to the middle when `center`. */
  const reveal = (position: number, center = false) => {
    const node = viewport.current;
    if (!node) {
      return;
    }
    const rowTop = (offsets[position] ?? 0) + edge;
    const rowBottom = (offsets[position + 1] ?? 0) + edge;
    let next = node.scrollTop;
    if (center) {
      next = rowTop - (node.clientHeight - (rowBottom - rowTop)) / 2;
    } else if (rowTop < next) {
      next = rowTop - edge;
    } else if (rowBottom > next + node.clientHeight) {
      next = rowBottom + edge - node.clientHeight;
    }
    node.scrollTop = Math.max(0, next);
    setScrollTop(node.scrollTop);
    if (follow && paused === null && !atEnd(node)) {
      setPaused(visible.length);
    }
  };

  const positionOf = (index: number | null) =>
    index === null ? -1 : visible.indexOf(index);

  const moveTo = (position: number) => {
    const clamped = Math.min(visible.length - 1, Math.max(0, position));
    const index = visible[clamped];
    if (index === undefined) {
      return;
    }
    setCurrent(index);
    reveal(clamped);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = positionOf(current);
    const from = at < 0 ? first : at;
    const page = Math.max(1, Math.floor(height / rowHeight) - 1);
    const next = keyMove(event.key, {
      from,
      // The first press of an arrow lands on the first line in view.
      step: at < 0 ? 0 : 1,
      page,
      last: visible.length - 1,
    });
    if (next === null || visible.length === 0) {
      return;
    }
    event.preventDefault();
    moveTo(next);
  };

  const step = (by: 1 | -1) => {
    if (matches.length === 0) {
      return;
    }
    const next =
      matchAt < 0
        ? by === 1
          ? 0
          : matches.length - 1
        : (matchAt + by + matches.length) % matches.length;
    setMatchAt(next);
    const position = matches[next] ?? 0;
    const index = visible[position];
    if (index !== undefined) {
      setCurrent(index);
    }
    reveal(position, true);
  };

  const currentLine = current === null ? undefined : lines[current];
  const currentMatch = matchAt < 0 ? undefined : matches[matchAt];
  const newLines = paused === null ? 0 : Math.max(0, visible.length - paused);

  const matchStatus =
    needle === ""
      ? ""
      : matches.length === 0
        ? "No matches"
        : matchAt < 0
          ? matches.length === 1
            ? "1 match"
            : `${formats.count(matches.length)} matches`
          : `${formats.count(matchAt + 1)} of ${formats.count(matches.length)}`;

  const rows: Array<ReactNode> = [];
  for (let position = start; position < end; position += 1) {
    const index = visible[position];
    const line = index === undefined ? undefined : lines[index];
    if (index === undefined || !line) {
      continue;
    }
    rows.push(
      <div
        key={index}
        id={`${id}-${index}`}
        role="option"
        aria-selected={current === index}
        aria-setsize={visible.length}
        aria-posinset={position + 1}
        data-line={index}
        ref={wrap ? measureRow : undefined}
        {...stylex.props(
          s.row,
          wrap ? s.rowWrap : s.rowLine,
          rowTones[line.level],
          current === index && s.current,
        )}
      >
        <time dateTime={line.time} {...stylex.props(s.time)}>
          {formats.time(line.time)}
        </time>
        <span {...stylex.props(s.level, levelTones[line.level])}>
          {line.level.toUpperCase()}
        </span>
        <span {...stylex.props(s.message)}>
          {marked(line.message, needle).map(([piece, match], at) =>
            match ? (
              <mark
                // oxlint-disable-next-line react/no-array-index-key -- a piece is its place in the message.
                key={at}
                {...stylex.props(
                  s.mark,
                  currentMatch === position && s.markCurrent,
                )}
              >
                {piece}
              </mark>
            ) : (
              piece
            ),
          )}
        </span>
      </div>,
    );
  }

  return (
    <div {...stylex.props(s.frame, xstyle)}>
      <div {...stylex.props(s.toolbar)}>
        <ChipGroup
          label="Levels"
          size="sm"
          overflow="scroll"
          multiple
          value={shown}
          onValueChange={setShown}
          xstyle={s.levels}
        >
          {levels.map((level) => (
            <Chip key={level} value={level}>
              {levelNames[level]}{" "}
              <span {...stylex.props(s.count)}>
                {formats.count(counts[level])}
              </span>
            </Chip>
          ))}
        </ChipGroup>
        <div {...stylex.props(s.tools)}>
          <SearchField
            size="sm"
            aria-label="Search the log"
            placeholder="Search"
            value={query}
            onValueChange={(next) => {
              setQuery(next);
              setMatchAt(-1);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                step(event.shiftKey ? -1 : 1);
              }
            }}
            xstyle={s.search}
          />
          <span aria-live="polite" {...stylex.props(s.status)}>
            {matchStatus}
          </span>
          <IconButton
            size="sm"
            icon={iconChevronUp}
            label="Previous match"
            disabled={matches.length === 0}
            onClick={() => step(-1)}
          />
          <IconButton
            size="sm"
            icon={iconChevronDown}
            label="Next match"
            disabled={matches.length === 0}
            onClick={() => step(1)}
          />
          <Toggle
            size="sm"
            pressed={wrap}
            onPressedChange={(next) => {
              const at = positionOf(current);
              anchor.current = at >= first && at <= last ? at : first;
              setWrap(next);
            }}
          >
            Wrap
          </Toggle>
          <Tooltip content="Copy line">
            <CopyButton
              size="sm"
              label="Copy line"
              disabled={currentLine === undefined}
              value={() => (currentLine ? lineText(currentLine) : "")}
            />
          </Tooltip>
          <Tooltip content="Copy visible lines">
            <CopyButton
              size="sm"
              label="Copy visible lines"
              disabled={visible.length === 0}
              value={() =>
                visible
                  .slice(first, last + 1)
                  .map((index) => lines[index])
                  .filter((line) => line !== undefined)
                  .map(lineText)
                  .join("\n")
              }
            />
          </Tooltip>
        </div>
      </div>
      <div {...stylex.props(s.body)}>
        {!listed ? (
          <div {...stylex.props(s.empty)}>
            {lines.length === 0 ? empty : "No lines at the chosen levels."}
          </div>
        ) : (
          <div
            ref={viewport}
            role="listbox"
            aria-label={label}
            aria-busy={loading || undefined}
            {...(currentLine === undefined
              ? {}
              : { "aria-activedescendant": `${id}-${current}` })}
            tabIndex={0}
            onClick={(event) => {
              const row =
                event.target instanceof Element
                  ? event.target.closest<HTMLElement>("[data-line]")
                  : null;
              if (row) {
                setCurrent(Number(row.dataset.line));
              }
            }}
            onScroll={onScroll}
            onKeyDown={(event) => {
              release();
              onKeyDown(event);
            }}
            onWheel={release}
            onPointerDown={release}
            onTouchStart={release}
            {...stylex.props(s.viewport, focus.ring, s.ringInside)}
          >
            {loading && lines.length === 0 ? (
              <div aria-hidden="true" {...stylex.props(s.placeholders)}>
                {["62%", "48%", "71%", "40%", "66%", "54%", "35%", "58%"].map(
                  (width) => (
                    <div key={width} {...stylex.props(s.placeholder)}>
                      <Skeleton width={width} />
                    </div>
                  ),
                )}
              </div>
            ) : (
              <div
                role="presentation"
                {...stylex.props(
                  s.list,
                  wrap ? s.listWrap : s.listLine,
                  s.spacers(
                    offsets[start] ?? 0,
                    total - (offsets[end] ?? total),
                  ),
                )}
              >
                {rows}
              </div>
            )}
          </div>
        )}
        {follow && paused !== null && (
          <div {...stylex.props(s.jump)}>
            <Button
              size="sm"
              icon={iconArrowDown}
              onClick={jumpToLatest}
              xstyle={s.jumpButton}
            >
              Jump to latest
              {newLines > 0 && " "}
              {newLines > 0 && (
                <span {...stylex.props(s.count)}>
                  {`${formats.count(newLines)} new`}
                </span>
              )}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

const s = stylex.create({
  frame: {
    display: "flex",
    flexDirection: "column",
    height: 400,
    minWidth: 0,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    borderRadius: radius.card,
    overflow: "hidden",
    color: color.textPrimary,
    backgroundColor: color.surfaceSunken,
  },
  toolbar: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space[2],
    padding: space[2],
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
    backgroundColor: color.surfaceCanvas,
  },
  levels: { flexShrink: 1, minWidth: 0, maxWidth: "100%" },
  tools: {
    display: "flex",
    alignItems: "center",
    gap: space[1],
    flexGrow: 1,
    justifyContent: "flex-end",
    minWidth: 0,
  },
  search: { flexGrow: 1, flexShrink: 1, minWidth: 96, maxWidth: 240 },
  status: {
    flexShrink: 0,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },
  // The count takes the chip's own color: a pressed chip inverts its
  // colors, and muted text on it would fall below contrast.
  count: {
    fontVariantNumeric: "tabular-nums",
  },
  body: {
    position: "relative",
    flexGrow: 1,
    minHeight: 0,
    display: "flex",
    flexDirection: "column",
  },
  viewport: {
    flexGrow: 1,
    minHeight: 0,
    overflow: "auto",
    overscrollBehavior: "contain",
    paddingBlock: space[2],
    fontFamily: font.mono,
    fontSize: text.smallSize,
  },
  // The viewport fills the frame edge to edge, so the ring is drawn inside.
  ringInside: { outlineOffset: -2 },
  list: { boxSizing: "border-box", minWidth: "100%" },
  // Unwrapped, the list is as wide as its widest drawn line and scrolls
  // sideways.
  listLine: { width: "max-content" },
  listWrap: { width: "100%" },
  spacers: (before: number, after: number) => ({
    paddingBlockStart: before,
    paddingBlockEnd: after,
  }),
  row: {
    boxSizing: "border-box",
    display: "flex",
    gap: space[3],
    paddingInline: space[3],
    lineHeight: "20px",
    cursor: "default",
  },
  rowLine: { height: 20, whiteSpace: "pre" },
  rowWrap: { minHeight: 20, whiteSpace: "pre-wrap" },
  current: {
    backgroundColor: color.surfaceSelected,
    boxShadow: `inset 2px 0 ${color.accentSolid}`,
  },
  time: {
    flexShrink: 0,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
    userSelect: "none",
  },
  level: { flexShrink: 0, width: "5ch" },
  message: { minWidth: 0, overflowWrap: "anywhere" },
  mark: {
    borderRadius: 2,
    color: "inherit",
    backgroundColor: color.accentSubtleHover,
  },
  markCurrent: { backgroundColor: color.accentStroke },
  empty: {
    flexGrow: 1,
    display: "grid",
    placeItems: "center",
    padding: space[6],
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
    textAlign: "center",
  },
  placeholders: {
    display: "flex",
    flexDirection: "column",
  },
  placeholder: {
    display: "flex",
    alignItems: "center",
    height: 20,
    paddingInline: space[3],
  },
  jump: {
    position: "absolute",
    insetInline: 0,
    insetBlockEnd: space[3],
    display: "flex",
    justifyContent: "center",
    pointerEvents: "none",
  },
  jumpButton: { pointerEvents: "auto", boxShadow: shadow.overlay },
});

// Errors and warnings tint their rows, so they stand out of a long log;
// the level's word carries the same meaning without the color.
const rowTones = stylex.create({
  error: { backgroundColor: color.dangerSubtle },
  warn: { backgroundColor: color.warningSubtle },
  info: {},
  debug: {},
});

const levelTones = stylex.create({
  error: { color: color.dangerText },
  warn: { color: color.warningText },
  info: { color: color.infoText },
  debug: { color: color.textMuted },
});
