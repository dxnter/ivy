"use client";

import * as stylex from "@stylexjs/stylex";
import { useMemo, useState } from "react";

import { Button } from "./button.tsx";
import { Highlighted } from "./command-palette.tsx";
import type { MatchRange } from "./command-palette.tsx";
import { useCopy } from "./copy-button.tsx";
import { iconCheck, iconCopy } from "./icon-set.ts";
import { SearchField } from "./search-field.tsx";
import { useToast } from "./toast.tsx";
import { color, font, text } from "./tokens.stylex.ts";
import { Tree } from "./tree.tsx";
import type { TreeNode } from "./tree.tsx";
import { visuallyHidden } from "./visually-hidden.ts";

export interface JsonTreeProps {
  /**
   * The value to show: anything `JSON.parse` returns, an object, an array,
   * a string, a number, a boolean or null.
   */
  value: unknown;
  /**
   * The name of the whole value, which starts each copied path, as `order`
   * starts `order.items[2].sku`. Without it, a path starts at the first key.
   */
  name?: string;
  /** Names the tree, when no visible heading does. */
  "aria-label"?: string;
  /** The id of a visible heading that names the tree. */
  "aria-labelledby"?: string;
  /**
   * How many levels of objects and arrays are open at first: 0 leaves every
   * one closed, 1 opens those at the top level.
   * @default 1
   */
  defaultExpandDepth?: number;
  xstyle?: stylex.StyleXStyles;
}

type Kind = "object" | "array" | "string" | "number" | "boolean" | "null";

interface Entry {
  /** The path from the top, without the value's name. */
  path: string;
  /** The key or index the row shows; null for a value with no key. */
  key: string | null;
  index: boolean;
  value: unknown;
  kind: Kind;
  /** How many keys or items a container holds. */
  size: number;
  /** On a "Show more" row: the container it belongs to, and what it hides. */
  more?: { parent: string; count: number };
}

/** A visited value: its node, unless the search left it out. */
interface Visited {
  node: TreeNode | null;
  /** The value or something in it matches the search. */
  hit: boolean;
}

interface Built {
  items: Array<TreeNode>;
  entries: Map<string, Entry>;
  /** Containers with a match somewhere under them. */
  opens: Array<string>;
  matches: number;
}

/** How many keys or items a container shows before "Show N more". */
const shownAtFirst = 100;

const quote = "\u0022";

const identifier = /^[A-Za-z_$][\w$]*$/;

function kindOf(value: unknown): Kind {
  if (Array.isArray(value)) {
    return "array";
  }
  switch (typeof value) {
    case "object":
      return value === null ? "null" : "object";
    case "string":
      return "string";
    case "number":
    case "bigint":
      return "number";
    case "boolean":
      return "boolean";
    default:
      return "null";
  }
}

function childrenOf(
  value: unknown,
): Array<[key: string, index: boolean, value: unknown]> {
  if (Array.isArray(value)) {
    return value.map((item: unknown, at) => [String(at), true, item]);
  }
  if (typeof value === "object" && value !== null) {
    return Object.entries(value).map(([key, item]) => [key, false, item]);
  }
  return [];
}

/** The set with `id` added, or taken out when it is there. */
function toggle(set: ReadonlySet<string>, id: string) {
  const next = new Set(set);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  return next;
}

/** A key added to a path: `.sku`, `[2]`, or `["unit price"]`. */
function join(path: string, key: string, index: boolean) {
  if (index) {
    return `${path}[${key}]`;
  }
  if (identifier.test(key)) {
    return path === "" ? key : `${path}.${key}`;
  }
  return `${path}[${JSON.stringify(key)}]`;
}

/** The path a person copies, starting with the value's name. */
function fullPath(name: string | undefined, path: string) {
  if (name === undefined || name === "") {
    return path;
  }
  if (path === "" || path.startsWith("[")) {
    return `${name}${path}`;
  }
  return `${name}.${path}`;
}

/** A primitive as the row writes it, strings without their quotes. */
function textOf(value: unknown, kind: Kind) {
  if (kind === "string") {
    return JSON.stringify(value).slice(1, -1);
  }
  if (kind === "null") {
    return value === null ? "null" : String(value);
  }
  return String(value);
}

/** Every place `query` sits in `text`, ignoring case. */
function rangesOf(query: string, value: string): Array<MatchRange> {
  if (query === "") {
    return [];
  }
  const haystack = value.toLowerCase();
  const ranges: Array<MatchRange> = [];
  let at = haystack.indexOf(query);
  while (at !== -1) {
    ranges.push([at, at + query.length]);
    at = haystack.indexOf(query, at + query.length);
  }
  return ranges;
}

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/** What a container's row says: `{ 4 keys }`, `[ 12 items ]`. */
function summaryOf(kind: Kind, size: number) {
  if (kind === "object") {
    return size === 0 ? "{ }" : `{ ${plural(size, "key", "keys")} }`;
  }
  return size === 0 ? "[ ]" : `[ ${plural(size, "item", "items")} ]`;
}

const idOf = (path: string) => `$${path}`;

/**
 * The value as Tree nodes, filtered to the keys and values that hold
 * `query` and the containers above them. A container that matches keeps
 * everything in it.
 */
function build(
  value: unknown,
  query: string,
  shown: ReadonlySet<string>,
): Built {
  const q = query.trim().toLowerCase();
  const entries = new Map<string, Entry>();
  const opens: Array<string> = [];
  let matches = 0;

  const visit = (
    key: string | null,
    index: boolean,
    item: unknown,
    path: string,
    keepAll: boolean,
  ): Visited => {
    const kind = kindOf(item);
    const id = idOf(path);
    const container = kind === "object" || kind === "array";
    const own =
      q !== "" &&
      ((key !== null && !index && key.toLowerCase().includes(q)) ||
        (!container && textOf(item, kind).toLowerCase().includes(q)));
    if (own) {
      matches += 1;
    }
    const all = childrenOf(item);
    entries.set(id, { path, key, index, value: item, kind, size: all.length });
    const head = key === null ? "" : `${key}: `;
    if (!container) {
      const written = textOf(item, kind);
      return {
        node:
          q === "" || keepAll || own
            ? {
                id,
                label: `${head}${kind === "string" ? `"${written}"` : written}`,
              }
            : null,
        hit: own,
      };
    }
    const kids: Array<TreeNode> = [];
    let under = false;
    for (const [childKey, childIndex, child] of all) {
      const result = visit(
        childKey,
        childIndex,
        child,
        join(path, childKey, childIndex),
        keepAll || own,
      );
      under ||= result.hit;
      if (result.node !== null) {
        kids.push(result.node);
      }
    }
    if (under) {
      opens.push(id);
    }
    const keep = q === "" || keepAll || own || kids.length > 0;
    if (!keep) {
      return { node: null, hit: false };
    }
    let children = kids;
    if (kids.length > shownAtFirst && !shown.has(id)) {
      // The "Show more" row takes the id of the first row it hides, so the
      // row that replaces it keeps focus.
      const first = kids[shownAtFirst];
      const count = kids.length - shownAtFirst;
      children = kids.slice(0, shownAtFirst);
      if (first !== undefined) {
        entries.set(first.id, {
          path,
          key: null,
          index: false,
          value: undefined,
          kind: "null",
          size: 0,
          more: { parent: id, count },
        });
        children.push({ id: first.id, label: `Show ${count} more` });
      }
    }
    return {
      node: {
        id,
        label: `${head}${summaryOf(kind, all.length)}`,
        children,
      },
      hit: own || under,
    };
  };

  const kind = kindOf(value);
  const top = visit(null, false, value, "", false);
  if (kind !== "object" && kind !== "array") {
    return {
      items: top.node === null ? [] : [top.node],
      entries,
      opens,
      matches,
    };
  }
  // The top level's keys are the first rows; the value itself has none.
  entries.delete(idOf(""));
  return {
    items: [...(top.node?.children ?? [])],
    entries,
    opens: opens.filter((id) => id !== idOf("")),
    matches,
  };
}

/** The containers open at first, `depth` levels down. */
function openTo(value: unknown, depth: number) {
  const open: Array<string> = [];
  const walk = (item: unknown, path: string, level: number) => {
    if (level >= depth) {
      return;
    }
    for (const [key, index, child] of childrenOf(item)) {
      const kind = kindOf(child);
      if (kind === "object" || kind === "array") {
        const childPath = join(path, key, index);
        open.push(idOf(childPath));
        walk(child, childPath, level + 1);
      }
    }
  };
  walk(value, "", 0);
  return open;
}

/**
 * A JSON value as a tree a person opens level by level, such as an API
 * payload or a saved record. Each row reads `key: value`, with strings,
 * numbers, booleans and null colored apart, and each object or array
 * counts its keys or items. A search over keys and values narrows the tree
 * to the matches and opens the levels above them. Selecting a row lets a
 * person copy its path or its value as JSON. Name it with `aria-label` or
 * `aria-labelledby`. Needs a `ToastProvider`, which says when a copy fails.
 */
export function JsonTree({
  value,
  name,
  "aria-label": ariaLabel,
  "aria-labelledby": labelledBy,
  defaultExpandDepth = 1,
  xstyle,
}: JsonTreeProps) {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(() =>
    openTo(value, defaultExpandDepth),
  );
  const [shown, setShown] = useState<ReadonlySet<string>>(() => new Set());
  const [wrapped, setWrapped] = useState<ReadonlySet<string>>(() => new Set());
  const [selected, setSelected] = useState<string | null>(null);
  const [copiedWhat, setCopiedWhat] = useState<"path" | "value" | null>(null);
  const onFailed = () => toast.add({ title: "Could not copy", tone: "danger" });
  const pathCopy = useCopy({
    onCopied: () => setCopiedWhat("path"),
    onFailed,
  });
  const valueCopy = useCopy({
    onCopied: () => setCopiedWhat("value"),
    onFailed,
  });

  const built = useMemo(
    () => build(value, query, shown),
    [value, query, shown],
  );
  const q = query.trim().toLowerCase();
  const chosen = selected === null ? undefined : built.entries.get(selected);
  const chosenPath =
    chosen === undefined ? undefined : fullPath(name, chosen.path);

  const search = (next: string) => {
    setQuery(next);
    const opens = build(value, next, shown).opens;
    if (opens.length > 0) {
      setExpanded((prev) => [...new Set([...prev, ...opens])]);
    }
  };

  const renderLabel = (node: TreeNode) => {
    const entry = built.entries.get(node.id);
    if (entry === undefined) {
      return node.label;
    }
    if (entry.more !== undefined) {
      return <span {...stylex.props(s.more)}>{node.label}</span>;
    }
    const written = textOf(entry.value, entry.kind);
    return (
      <span {...stylex.props(s.line, wrapped.has(node.id) && s.wrapped)}>
        {entry.key !== null && (
          <>
            <span {...stylex.props(entry.index ? s.index : s.key)}>
              <Highlighted
                text={entry.key}
                ranges={entry.index ? [] : rangesOf(q, entry.key)}
              />
            </span>
            <span {...stylex.props(s.punctuation)}>: </span>
          </>
        )}
        {entry.kind === "object" || entry.kind === "array" ? (
          <span {...stylex.props(s.punctuation)}>
            {summaryOf(entry.kind, entry.size)}
          </span>
        ) : (
          <span {...stylex.props(s[entry.kind])}>
            {entry.kind === "string" && quote}
            <Highlighted text={written} ranges={rangesOf(q, written)} />
            {entry.kind === "string" && quote}
          </span>
        )}
      </span>
    );
  };

  const onAction = (node: TreeNode) => {
    const entry = built.entries.get(node.id);
    if (entry === undefined) {
      return;
    }
    if (entry.more !== undefined) {
      setShown((prev) => new Set([...prev, entry.more?.parent ?? ""]));
    } else if (
      (entry.kind === "object" || entry.kind === "array") &&
      entry.size > 0
    ) {
      setExpanded((prev) => [...toggle(new Set(prev), node.id)]);
    } else if (entry.kind === "string") {
      setWrapped((prev) => toggle(prev, node.id));
    }
  };

  const kind = kindOf(value);
  const empty =
    q !== ""
      ? `No keys or values match “${query.trim()}”.`
      : kind === "array"
        ? "No items."
        : "No keys.";

  return (
    <div {...stylex.props(s.root, xstyle)}>
      <SearchField
        size="sm"
        aria-label="Search keys and values"
        placeholder="Search keys and values"
        value={query}
        onValueChange={search}
      />
      <Tree
        items={built.items}
        {...(ariaLabel === undefined ? {} : { "aria-label": ariaLabel })}
        {...(labelledBy === undefined ? {} : { "aria-labelledby": labelledBy })}
        selectionMode="single"
        selected={selected === null ? [] : [selected]}
        onSelectedChange={(ids) => {
          const id = ids[0];
          if (id !== undefined && built.entries.get(id)?.more === undefined) {
            setSelected(id);
          }
        }}
        expanded={expanded}
        onExpandedChange={setExpanded}
        onAction={onAction}
        renderLabel={renderLabel}
        empty={empty}
      />
      <div {...stylex.props(s.footer)}>
        <span
          {...stylex.props(
            s.path,
            (chosenPath === undefined || chosenPath === "") && s.hint,
          )}
        >
          {chosenPath === undefined || chosenPath === ""
            ? "Select a row to copy its path or value."
            : chosenPath}
        </span>
        <span {...stylex.props(s.actions)}>
          <Button
            size="sm"
            variant="ghost"
            icon={pathCopy.copied ? iconCheck : iconCopy}
            disabled={chosenPath === undefined || chosenPath === ""}
            onClick={() => {
              if (chosenPath !== undefined) {
                void pathCopy.copy(chosenPath);
              }
            }}
          >
            Copy path
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={valueCopy.copied ? iconCheck : iconCopy}
            disabled={chosen === undefined}
            onClick={() => {
              if (chosen !== undefined) {
                void valueCopy.copy(
                  () =>
                    JSON.stringify(chosen.value, null, 2) ??
                    String(chosen.value),
                );
              }
            }}
          >
            Copy value
          </Button>
        </span>
      </div>
      <span role="status" {...stylex.props(visuallyHidden.text)}>
        {pathCopy.copied && copiedWhat === "path"
          ? "Copied the path."
          : valueCopy.copied && copiedWhat === "value"
            ? "Copied the value."
            : q === ""
              ? ""
              : built.matches === 0
                ? "No matches."
                : plural(built.matches, "match", "matches")}
      </span>
    </div>
  );
}

const s = stylex.create({
  root: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    minWidth: 0,
  },
  line: {
    fontFamily: font.mono,
    fontSize: text.smallSize,
  },
  // A long string opens onto as many lines as it needs.
  wrapped: {
    whiteSpace: "normal",
    overflowWrap: "anywhere",
  },
  key: { color: color.textSecondary },
  index: { color: color.textMuted },
  punctuation: { color: color.textMuted },
  string: { color: color.syntaxString },
  number: { color: color.syntaxConstant },
  boolean: { color: color.syntaxKeyword },
  null: { color: color.textMuted },
  more: { color: color.accentText, fontWeight: 500 },
  footer: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 8,
    rowGap: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.strokeSubtle,
  },
  path: {
    flexGrow: 1,
    flexBasis: "12rem",
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontFamily: font.mono,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textPrimary,
  },
  hint: {
    fontFamily: font.sans,
    color: color.textMuted,
  },
  actions: {
    display: "flex",
    flexShrink: 0,
    gap: 4,
    marginInlineStart: "auto",
  },
});
