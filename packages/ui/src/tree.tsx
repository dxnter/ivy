"use client";

import * as stylex from "@stylexjs/stylex";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { FocusEvent, KeyboardEvent, ReactNode } from "react";

import { CheckboxMark } from "./checkbox.tsx";
import { iconChevronRight, iconCircleAlert } from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import type { IconDefinition } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { Spinner } from "./spinner.tsx";
import { color, motion, radius, size, text } from "./tokens.stylex.ts";
import { useControlled } from "./use-controlled.ts";

export interface TreeNode {
  /** Unique across the whole tree: it keys the node's expansion and selection. */
  id: string;
  /** The row's text, its accessible name, and what type-ahead matches. */
  label: string;
  /** The node's children, when they are known. An empty array is a leaf. */
  children?: ReadonlyArray<TreeNode>;
  /**
   * The node has children that the Tree's `getChildren` loads the first
   * time it opens. Leave `children` out.
   */
  hasChildren?: boolean;
  /** An icon before the label, such as a folder or a file. */
  icon?: IconDefinition;
  /** Quiet text at the end of the row, such as a count. */
  meta?: ReactNode;
  /**
   * The node cannot be selected, checked, opened or closed. Its children
   * are disabled with it.
   */
  disabled?: boolean;
}

export type TreeSelectionMode = "none" | "single" | "multiple";

export interface TreeProps {
  /** The top-level nodes, each with its own children. */
  items: ReadonlyArray<TreeNode>;
  /** Names the tree, when no visible heading does. */
  "aria-label"?: string;
  /** The id of a visible heading that names the tree. */
  "aria-labelledby"?: string;
  /**
   * `single` selects one node with a click, Enter or Space. `multiple`
   * gives each row a checkbox; checking a parent checks every loaded node
   * under it, and a parent with only some of them checked shows mixed.
   * @default "none"
   */
  selectionMode?: TreeSelectionMode;
  /**
   * The selected or checked node ids, when controlled. A parent is in the
   * list while every node under it is checked.
   */
  selected?: ReadonlyArray<string>;
  defaultSelected?: ReadonlyArray<string>;
  onSelectedChange?: (ids: Array<string>) => void;
  /** The open node ids, when controlled. */
  expanded?: ReadonlyArray<string>;
  defaultExpanded?: ReadonlyArray<string>;
  onExpandedChange?: (ids: Array<string>) => void;
  /**
   * Loads the children of a node marked `hasChildren` the first time it
   * opens. While it runs the node shows a loading row; when it rejects, an
   * error row that tries again.
   */
  getChildren?: (node: TreeNode) => Promise<ReadonlyArray<TreeNode>>;
  /**
   * Called when a node is pressed with a click, Enter or Space, after the
   * selection or the opening the press makes, such as to open a file. A
   * disabled node is not pressed.
   */
  onAction?: (node: TreeNode) => void;
  /**
   * Draws a node's label in its row in place of the `label` text, such as
   * the text with a search match in bold. What it draws is the row's
   * accessible name; `label` stays what type-ahead matches.
   */
  renderLabel?: (node: TreeNode) => ReactNode;
  /**
   * Shown in place of the tree when `items` is empty.
   * @default "No items."
   */
  empty?: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

type Status = "loading" | "error";
type Loaded = Readonly<Record<string, ReadonlyArray<TreeNode>>>;

interface Index {
  byId: Map<string, TreeNode>;
  parent: Map<string, string | null>;
  /** The children known for each node: given, or loaded. */
  kids: Map<string, ReadonlyArray<TreeNode>>;
  /** Disabled nodes and every node under one. */
  disabled: Set<string>;
  /** Every known node, children before their parent. */
  postOrder: Array<TreeNode>;
}

function buildIndex(items: ReadonlyArray<TreeNode>, loaded: Loaded): Index {
  const index: Index = {
    byId: new Map(),
    parent: new Map(),
    kids: new Map(),
    disabled: new Set(),
    postOrder: [],
  };
  const walk = (
    nodes: ReadonlyArray<TreeNode>,
    parent: string | null,
    off: boolean,
  ) => {
    for (const node of nodes) {
      const disabled = off || node.disabled === true;
      index.byId.set(node.id, node);
      index.parent.set(node.id, parent);
      if (disabled) {
        index.disabled.add(node.id);
      }
      const kids = node.children ?? loaded[node.id];
      if (kids !== undefined) {
        index.kids.set(node.id, kids);
        walk(kids, node.id, disabled);
      }
      index.postOrder.push(node);
    }
  };
  walk(items, null, false);
  return index;
}

/** Whether a node's children are still to be loaded. */
const unloaded = (index: Index, node: TreeNode) =>
  node.hasChildren === true && !index.kids.has(node.id);

const isParent = (index: Index, node: TreeNode) =>
  (index.kids.get(node.id)?.length ?? 0) > 0 || unloaded(index, node);

type Check = boolean | "mixed";

/**
 * Each node's checkbox: a node with loaded children shows theirs, checked
 * when all are, mixed when some are; any other node shows its own.
 */
function checkStates(index: Index, set: ReadonlySet<string>) {
  const states = new Map<string, Check>();
  for (const node of index.postOrder) {
    const kids = index.kids.get(node.id);
    if (kids === undefined || kids.length === 0) {
      states.set(node.id, set.has(node.id));
      continue;
    }
    const own = kids.map((kid) => states.get(kid.id) ?? false);
    states.set(
      node.id,
      own.every((state) => state === true)
        ? true
        : own.every((state) => state === false)
          ? false
          : "mixed",
    );
  }
  return states;
}

/** Puts each parent in the set while all of its children are checked. */
function settleParents(index: Index, set: Set<string>) {
  const states = checkStates(index, set);
  for (const node of index.postOrder) {
    if ((index.kids.get(node.id)?.length ?? 0) > 0) {
      if (states.get(node.id) === true) {
        set.add(node.id);
      } else {
        set.delete(node.id);
      }
    }
  }
}

/** The node and every loaded node under it. */
function subtree(index: Index, node: TreeNode): Array<TreeNode> {
  const all = [node];
  for (const kid of index.kids.get(node.id) ?? []) {
    all.push(...subtree(index, kid));
  }
  return all;
}

// A row the keyboard moves through: a node, or the row that retries a
// node whose children could not be loaded.
interface Entry {
  key: string;
  node: TreeNode;
  error: boolean;
}

const errorKey = (id: string) => `${id}\u0000error`;

/**
 * A hierarchy a person opens level by level, such as folders and files or
 * projects and their parts, with an optional selection of one node or a
 * checkbox on each. Each level is indented with a hairline guide under its
 * parent's chevron. Children can load the first time a node opens, with a
 * loading row while they do and an error row that tries again. Only the
 * rows under open nodes are rendered. Name the tree with `aria-label` or
 * `aria-labelledby`.
 */
export function Tree({
  items,
  "aria-label": ariaLabel,
  "aria-labelledby": labelledBy,
  selectionMode = "none",
  selected: selectedProp,
  defaultSelected = [],
  onSelectedChange,
  expanded: expandedProp,
  defaultExpanded = [],
  onExpandedChange,
  getChildren,
  onAction,
  renderLabel,
  empty = "No items.",
  xstyle,
}: TreeProps) {
  const [selected, setSelected] = useControlled(selectedProp, defaultSelected);
  const [expanded, setExpanded] = useControlled(expandedProp, defaultExpanded);
  const [loaded, setLoaded] = useState<Loaded>({});
  const [status, setStatus] = useState<Readonly<Record<string, Status>>>({});
  const [active, setActive] = useState<string | null>(null);
  // The row with keyboard focus, which draws the ring.
  const [ring, setRing] = useState<string | null>(null);
  const elements = useRef(new Map<string, HTMLLIElement>());
  const inflight = useRef(new Set<string>());
  const typed = useRef({ text: "", at: 0 });

  const index = useMemo(() => buildIndex(items, loaded), [items, loaded]);
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const expandedSet = useMemo(() => new Set(expanded), [expanded]);
  const checks = useMemo(
    () =>
      selectionMode === "multiple" ? checkStates(index, selectedSet) : null,
    [selectionMode, index, selectedSet],
  );

  const entries: Array<Entry> = [];
  const flatten = (nodes: ReadonlyArray<TreeNode>) => {
    for (const node of nodes) {
      entries.push({ key: node.id, node, error: false });
      if (isParent(index, node) && expandedSet.has(node.id)) {
        const kids = index.kids.get(node.id);
        if (kids !== undefined) {
          flatten(kids);
        } else if (status[node.id] === "error") {
          entries.push({ key: errorKey(node.id), node, error: true });
        }
      }
    }
  };
  flatten(items);

  const keys = entries.map((entry) => entry.key);
  const current =
    active !== null && keys.includes(active)
      ? active
      : (entries.find(
          (entry) =>
            !entry.error &&
            selectionMode !== "none" &&
            selectedSet.has(entry.node.id),
        )?.key ?? keys[0]);

  // Kept for a load that settles after later renders.
  const latest = useRef({ items, loaded, selected, selectionMode });
  useLayoutEffect(() => {
    latest.current = { items, loaded, selected, selectionMode };
  }, [items, loaded, selected, selectionMode]);

  const commitSelected = (next: Array<string>) => {
    setSelected(next);
    onSelectedChange?.(next);
  };

  const load = (node: TreeNode) => {
    if (getChildren === undefined || inflight.current.has(node.id)) {
      return;
    }
    inflight.current.add(node.id);
    setStatus((prev) => ({ ...prev, [node.id]: "loading" }));
    getChildren(node).then(
      (children) => {
        inflight.current.delete(node.id);
        const now = latest.current;
        const nextLoaded = { ...now.loaded, [node.id]: children };
        latest.current = { ...now, loaded: nextLoaded };
        setLoaded((prev) => ({ ...prev, [node.id]: children }));
        setStatus(({ [node.id]: _done, ...rest }) => rest);
        // Children that arrive under a checked parent arrive checked.
        if (
          now.selectionMode === "multiple" &&
          now.selected.includes(node.id)
        ) {
          const nextIndex = buildIndex(now.items, nextLoaded);
          const set = new Set(now.selected);
          for (const kid of subtree(nextIndex, node)) {
            if (!nextIndex.disabled.has(kid.id)) {
              set.add(kid.id);
            }
          }
          settleParents(nextIndex, set);
          commitSelected([...set]);
        }
      },
      () => {
        inflight.current.delete(node.id);
        setStatus((prev) => ({ ...prev, [node.id]: "error" }));
      },
    );
  };

  // Open nodes whose children are unknown load them: a node opened by a
  // person, or open from the start.
  // oxlint-disable-next-line @nkzw/require-use-effect-arguments -- after every render, any node that is open with its children unknown starts loading them
  useEffect(() => {
    for (const entry of entries) {
      const { node } = entry;
      if (
        !entry.error &&
        expandedSet.has(node.id) &&
        unloaded(index, node) &&
        status[node.id] === undefined
      ) {
        load(node);
      }
    }
  });

  const setOpen = (node: TreeNode, open: boolean) => {
    if (
      index.disabled.has(node.id) ||
      !isParent(index, node) ||
      expandedSet.has(node.id) === open
    ) {
      return;
    }
    const next = open
      ? [...expanded, node.id]
      : expanded.filter((id) => id !== node.id);
    if (!open && status[node.id] === "error") {
      // Opening it again tries again.
      setStatus(({ [node.id]: _failed, ...rest }) => rest);
    }
    setExpanded(next);
    onExpandedChange?.(next);
  };

  const toggleCheck = (node: TreeNode) => {
    const nodes = subtree(index, node).filter(
      (each) => !index.disabled.has(each.id),
    );
    const ends = nodes.filter(
      (each) => (index.kids.get(each.id)?.length ?? 0) === 0,
    );
    if (ends.length === 0) {
      return;
    }
    const on = !ends.every((each) => selectedSet.has(each.id));
    const set = new Set(selectedSet);
    for (const each of nodes) {
      if (on) {
        set.add(each.id);
      } else {
        set.delete(each.id);
      }
    }
    settleParents(index, set);
    commitSelected([...set]);
  };

  const focusKey = (key: string | undefined) => {
    if (key === undefined) {
      return;
    }
    setActive(key);
    elements.current.get(key)?.focus();
  };

  const retry = (node: TreeNode) => {
    focusKey(node.id);
    load(node);
  };

  /** What a click, Enter or Space does to a row. */
  const press = (entry: Entry) => {
    const { node } = entry;
    if (entry.error) {
      retry(node);
      return;
    }
    if (index.disabled.has(node.id)) {
      return;
    }
    if (selectionMode === "single") {
      if (!selectedSet.has(node.id) || selected.length !== 1) {
        commitSelected([node.id]);
      }
    } else if (selectionMode === "multiple") {
      toggleCheck(node);
    } else {
      setOpen(node, !expandedSet.has(node.id));
    }
    onAction?.(node);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    // The row the key was pressed on, which is the active one.
    let focused = current;
    for (const [key, element] of elements.current) {
      if (element === event.target) {
        focused = key;
      }
    }
    const at = keys.indexOf(focused ?? "");
    const entry = entries[at];
    if (entry === undefined) {
      return;
    }
    const { node } = entry;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    let key = event.key;
    if (rtl && key === "ArrowRight") {
      key = "ArrowLeft";
    } else if (rtl && key === "ArrowLeft") {
      key = "ArrowRight";
    }
    const open = !entry.error && expandedSet.has(node.id);
    switch (key) {
      case "ArrowDown":
        focusKey(keys[at + 1]);
        break;
      case "ArrowUp":
        focusKey(keys[at - 1]);
        break;
      case "Home":
        focusKey(keys[0]);
        break;
      case "End":
        focusKey(keys.at(-1));
        break;
      case "ArrowRight": {
        if (entry.error || !isParent(index, node)) {
          break;
        }
        if (!open) {
          setOpen(node, true);
          break;
        }
        // The next row is the first child, unless they are still loading.
        const next = entries[at + 1];
        const under =
          next === undefined
            ? null
            : next.error
              ? next.node.id
              : index.parent.get(next.node.id);
        if (next !== undefined && under === node.id) {
          focusKey(next.key);
        }
        break;
      }
      case "ArrowLeft": {
        if (open && isParent(index, node)) {
          setOpen(node, false);
          break;
        }
        const parent = entry.error ? node.id : index.parent.get(node.id);
        if (parent !== null && parent !== undefined) {
          focusKey(parent);
        }
        break;
      }
      case "Enter":
      case " ":
        press(entry);
        break;
      case "*": {
        if (entry.error) {
          break;
        }
        const parent = index.parent.get(node.id);
        const siblings =
          parent === null || parent === undefined
            ? items
            : (index.kids.get(parent) ?? []);
        const opening = siblings
          .filter(
            (each) =>
              isParent(index, each) &&
              !index.disabled.has(each.id) &&
              !expandedSet.has(each.id),
          )
          .map((each) => each.id);
        if (opening.length > 0) {
          const next = [...expanded, ...opening];
          setExpanded(next);
          onExpandedChange?.(next);
        }
        break;
      }
      default: {
        if (event.key.length !== 1 || event.key === " ") {
          return;
        }
        // Type-ahead: the next row whose label starts with what was typed
        // within the last half second.
        const now = event.timeStamp;
        const text =
          (now - typed.current.at < 500 ? typed.current.text : "") +
          event.key.toLowerCase();
        typed.current = { text, at: now };
        const from = text.length === 1 ? at + 1 : at;
        for (let step = 0; step < entries.length; step += 1) {
          const candidate = entries[(from + step) % entries.length];
          if (
            candidate !== undefined &&
            !candidate.error &&
            candidate.node.label.toLowerCase().startsWith(text)
          ) {
            focusKey(candidate.key);
            break;
          }
        }
      }
    }
    event.preventDefault();
  };

  const onFocus = (key: string) => (event: FocusEvent<HTMLLIElement>) => {
    if (event.target !== event.currentTarget) {
      return;
    }
    setActive(key);
    setRing(event.currentTarget.matches(":focus-visible") ? key : null);
  };

  const onBlur = (event: FocusEvent<HTMLUListElement>) => {
    const next = event.relatedTarget;
    if (!(next instanceof Node) || !event.currentTarget.contains(next)) {
      setRing(null);
    }
  };

  const register = (key: string) => (element: HTMLLIElement | null) => {
    if (element === null) {
      elements.current.delete(key);
    } else {
      elements.current.set(key, element);
    }
  };

  const guides = (depth: number) =>
    Array.from({ length: depth }, (_, level) => (
      <span key={level} {...stylex.props(s.guide, s.guideAt(level))} />
    ));

  const renderNodes = (
    nodes: ReadonlyArray<TreeNode>,
    depth: number,
  ): Array<ReactNode> =>
    nodes.flatMap((node, position) => {
      const parent = isParent(index, node);
      const open = parent && expandedSet.has(node.id);
      const off = index.disabled.has(node.id);
      const kids = index.kids.get(node.id);
      const loading =
        open &&
        kids === undefined &&
        (status[node.id] === "loading" ||
          (status[node.id] === undefined && getChildren !== undefined));
      const failed = open && kids === undefined && status[node.id] === "error";
      const isSelected = selectionMode === "single" && selectedSet.has(node.id);
      const check = checks?.get(node.id) ?? false;
      const entry: Entry = { key: node.id, node, error: false };
      // The items are siblings in one list, each its own row, with aria-level
      // saying how deep it sits: a nested group would put every child's text
      // inside its parent item's name.
      const item = (
        // oxlint-disable-next-line jsx-a11y/click-events-have-key-events -- the tree answers every item's keys in its onKeyDown
        <li
          key={node.id}
          ref={register(node.id)}
          role="treeitem"
          aria-level={depth + 1}
          aria-setsize={nodes.length}
          aria-posinset={position + 1}
          {...(parent ? { "aria-expanded": open } : {})}
          {...(selectionMode === "single"
            ? { "aria-selected": isSelected }
            : {})}
          {...(selectionMode === "multiple" ? { "aria-checked": check } : {})}
          {...(off ? { "aria-disabled": true } : {})}
          tabIndex={current === node.id ? 0 : -1}
          onFocus={onFocus(node.id)}
          onClick={() => press(entry)}
          {...stylex.props(s.item)}
        >
          <div
            {...stylex.props(
              s.row,
              s.depth(depth),
              off ? s.disabled : s.interactive,
              isSelected && s.selected,
              ring === node.id && s.ring,
            )}
          >
            {guides(depth)}
            <span
              aria-hidden="true"
              {...(parent
                ? {
                    onClick: (event) => {
                      event.stopPropagation();
                      setOpen(node, !open);
                    },
                  }
                : {})}
              {...stylex.props(s.toggle, parent && !off && s.toggleActive)}
            >
              {parent && (
                <Icon
                  icon={iconChevronRight}
                  size="sm"
                  xstyle={[s.chevron, open && s.chevronOpen]}
                />
              )}
            </span>
            {selectionMode === "multiple" && (
              <CheckboxMark checked={check} disabled={off} />
            )}
            {node.icon !== undefined && (
              <Icon icon={node.icon} xstyle={s.icon} />
            )}
            <span {...stylex.props(s.label)}>
              {renderLabel === undefined ? node.label : renderLabel(node)}
            </span>
            {node.meta != null && (
              <span {...stylex.props(s.meta)}>{node.meta}</span>
            )}
          </div>
        </li>
      );
      if (!open) {
        return [item];
      }
      return [
        item,
        ...(kids === undefined ? [] : renderNodes(kids, depth + 1)),
        loading && (
          <li key={`${node.id}:loading`} role="none" {...stylex.props(s.item)}>
            <div {...stylex.props(s.row, s.depth(depth + 1), s.note)}>
              {guides(depth + 1)}
              <span {...stylex.props(s.toggle)} />
              <Spinner size="sm" xstyle={s.icon} />
              <span {...stylex.props(s.label)}>Loading…</span>
            </div>
          </li>
        ),
        failed && (
          // oxlint-disable-next-line jsx-a11y/click-events-have-key-events -- the tree answers every item's keys in its onKeyDown
          <li
            key={errorKey(node.id)}
            ref={register(errorKey(node.id))}
            role="treeitem"
            aria-label="Could not load. Try again"
            aria-level={depth + 2}
            aria-setsize={1}
            aria-posinset={1}
            tabIndex={current === errorKey(node.id) ? 0 : -1}
            onFocus={onFocus(errorKey(node.id))}
            onClick={() => retry(node)}
            {...stylex.props(s.item)}
          >
            <div
              {...stylex.props(
                s.row,
                s.depth(depth + 1),
                s.interactive,
                s.note,
                ring === errorKey(node.id) && s.ring,
              )}
            >
              {guides(depth + 1)}
              <span {...stylex.props(s.toggle)} />
              <Icon icon={iconCircleAlert} tone="danger" xstyle={s.icon} />
              <span {...stylex.props(s.label)}>
                Could not load.{" "}
                <span {...stylex.props(s.retry)}>Try again</span>
              </span>
            </div>
          </li>
        ),
      ];
    });

  if (items.length === 0) {
    return <div {...stylex.props(s.empty, xstyle)}>{empty}</div>;
  }

  return (
    <ul
      role="tree"
      {...(ariaLabel === undefined ? {} : { "aria-label": ariaLabel })}
      {...(labelledBy === undefined ? {} : { "aria-labelledby": labelledBy })}
      {...(selectionMode === "multiple"
        ? { "aria-multiselectable": true }
        : {})}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
      {...stylex.props(s.tree, xstyle)}
    >
      {renderNodes(items, 0)}
    </ul>
  );
}

// Each level steps in by `step`; the chevron sits in a `slot` at the start
// of the row, and the guide for a level runs down the middle of that
// level's slot. A finger gets a 44px slot for the chevron, apart from the
// rest of the row, and narrower steps so deep rows keep room for a label.
const step = "var(--ivy-tree-step)";
const slot = "var(--ivy-tree-slot)";
const start = "var(--ivy-tree-start)";

const s = stylex.create({
  tree: {
    "--ivy-tree-step": { default: "20px", [media.coarse]: "16px" },
    "--ivy-tree-slot": { default: "20px", [media.coarse]: "44px" },
    "--ivy-tree-start": { default: "4px", [media.coarse]: "0px" },
    margin: 0,
    padding: 0,
    listStyle: "none",
    minWidth: 0,
  },
  item: { outlineStyle: "none" },
  row: {
    position: "relative",
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    gap: 6,
    minHeight: size.controlSm,
    paddingInlineEnd: 8,
    borderRadius: radius.control,
    color: color.textPrimary,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    userSelect: "none",
    WebkitTapHighlightColor: "transparent",
    touchAction: "manipulation",
  },
  depth: (depth: number) => ({
    paddingInlineStart: `calc(${start} + ${depth} * ${step})`,
  }),
  // Touch fakes :hover on a tap and leaves it, so hover waits for a pointer
  // that can hover; a press tints at once on any pointer.
  interactive: {
    cursor: "pointer",
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
  },
  selected: {
    backgroundColor: {
      default: color.surfaceSelected,
      ":hover": { default: null, [media.hover]: color.surfaceSelected },
      ":active": color.surfaceSelected,
    },
  },
  disabled: { color: color.textDisabled, cursor: "not-allowed" },
  // Rows sit edge to edge, so the ring is drawn inside the row.
  ring: {
    outlineStyle: "solid",
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: -2,
  },
  guide: {
    position: "absolute",
    insetBlock: 0,
    width: 1,
    backgroundColor: color.strokeSubtle,
    pointerEvents: "none",
  },
  guideAt: (level: number) => ({
    insetInlineStart: `calc(${start} + ${level} * ${step} + ${slot} / 2)`,
  }),
  toggle: {
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    alignSelf: "stretch",
    width: slot,
    // The slot is its own target on a touch screen; the gap after it
    // would only push the label further in.
    marginInlineEnd: { default: 0, [media.coarse]: -6 },
    color: color.textMuted,
  },
  toggleActive: { cursor: "pointer" },
  chevron: {
    transitionProperty: "rotate",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
  },
  chevronOpen: { rotate: "90deg" },
  icon: { flexShrink: 0, color: color.textMuted },
  label: {
    flexGrow: 1,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  meta: {
    flexShrink: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },
  note: { color: color.textMuted },
  retry: { color: color.accentText, fontWeight: 500 },
  empty: {
    paddingBlock: 16,
    paddingInline: 8,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
});
