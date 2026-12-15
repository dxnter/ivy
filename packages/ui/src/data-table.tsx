"use client";

import * as stylex from "@stylexjs/stylex";
import { Fragment, useId, useMemo, useRef } from "react";
import type { ReactNode } from "react";

import { IconButton } from "./button.tsx";
import { CheckboxBox } from "./checkbox.tsx";
import { iconChevronRight } from "./icon-set.ts";
import { media } from "./media.stylex.ts";
import { Skeleton } from "./skeleton.tsx";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "./table.tsx";
import type { Align, SortDirection, TableProps } from "./table.tsx";
import { color, text } from "./tokens.stylex.ts";
import { useControlled } from "./use-controlled.ts";
import { visuallyHidden } from "./visually-hidden.ts";

type Sortable = string | number | bigint | boolean | Date | null | undefined;

export interface Column<T> {
  /** Names the column; also the row field read when there is no `value`. */
  key: string;
  header: ReactNode;
  /** Use this cell as the row heading, for example a record name. */
  rowHeader?: boolean;
  /** The value this column shows and sorts by. Defaults to `row[key]`. */
  value?: (row: T) => Sortable;
  /** Draws the cell. Defaults to the value as text. */
  cell?: (row: T) => ReactNode;
  align?: Align;
  /** Aligns to the end with tabular figures, and sorts largest first. */
  numeric?: boolean;
  /** The mono face, for identifiers and codes. */
  mono?: boolean;
  /** Secondary text, for supporting columns. */
  muted?: boolean;
  /** Lets long text wrap. Cells otherwise stay on one line. */
  wrap?: boolean;
  width?: number | string;
  sortable?: boolean;
  /** Replaces the default order, which compares values. */
  compare?: (a: T, b: T) => number;
  /** A footer cell, such as a total. Any column with one adds a footer row. */
  footer?: ReactNode;
}

export interface Sort {
  key: string;
  direction: SortDirection;
}

export interface DataTableProps<T> extends Pick<
  TableProps,
  | "density"
  | "surface"
  | "stickyHeader"
  | "stickyFirstColumn"
  | "maxHeight"
  | "caption"
  | "aria-label"
  | "xstyle"
  | "tableXstyle"
> {
  columns: ReadonlyArray<Column<T>>;
  rows: ReadonlyArray<T>;
  /** A stable, unique id for each row, used for keys and selection. */
  getRowId: (row: T) => string;

  /** The order, when controlled. `null` keeps the rows as given. */
  sort?: Sort | null;
  defaultSort?: Sort | null;
  onSortChange?: (sort: Sort | null) => void;
  /** The rows arrive sorted, for example by a server: only report changes. */
  manualSort?: boolean;

  /** Adds a checkbox to each row and one to select every row. */
  selectable?: boolean;
  /** The selected row ids, when controlled. */
  selected?: ReadonlyArray<string>;
  defaultSelected?: ReadonlyArray<string>;
  onSelectedChange?: (ids: Array<string>) => void;
  /** Rows that cannot be selected. */
  isRowDisabled?: (row: T) => boolean;
  /**
   * Names a row for its checkbox, "Select {label}", and its detail toggle,
   * "Details for {label}". Defaults to its id.
   */
  rowLabel?: (row: T) => string;

  /**
   * More about a row, drawn across the table in a row of its own beneath it
   * once opened. Each row with a detail gets a toggle in a leading column;
   * return `null` for a row that has none.
   */
  detail?: (row: T) => ReactNode;
  /**
   * `multiple` lets any number of rows stay open and adds "Expand all" to
   * the header; `single` closes the open row when another opens.
   * @default "multiple"
   */
  expandMode?: "single" | "multiple";
  /** The ids of the open rows, when controlled. */
  expanded?: ReadonlyArray<string>;
  defaultExpanded?: ReadonlyArray<string>;
  onExpandedChange?: (ids: Array<string>) => void;

  /**
   * Shows skeleton rows while there are no rows yet, or marks the rows as
   * stale while new ones load.
   */
  loading?: boolean;
  /**
   * How many skeleton rows to draw. Match the page size.
   * @default 5
   */
  loadingRows?: number;
  /**
   * Shown in place of rows when there are none.
   * @default "No results."
   */
  empty?: ReactNode;
}

const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

function compareValues(a: Sortable, b: Sortable): number {
  if (a == null || b == null) {
    return a == null ? (b == null ? 0 : 1) : -1;
  }
  if (a instanceof Date && b instanceof Date) {
    return a.getTime() - b.getTime();
  }
  if (typeof a === "string" && typeof b === "string") {
    return collator.compare(a, b);
  }
  return a < b ? -1 : a > b ? 1 : 0;
}

function readValue<T>(column: Column<T>, row: T): Sortable {
  return column.value
    ? column.value(row)
    : // oxlint-disable-next-line typescript/no-unsafe-type-assertion, quality/no-unsafe-dictionary-type -- a column without `value` reads the row field its key names, as Column documents
      ((row as Record<string, unknown>)[column.key] as Sortable);
}

// Varied widths, so a skeleton reads as text rather than as a grid of bars.
const skeletonWidths = ["72%", "48%", "64%", "56%", "80%"];

/**
 * A table of records from column definitions: sorting by header, row
 * selection with Shift for ranges, rows that open to a detail, skeleton rows
 * while loading, an empty state and a footer row.
 */
export function DataTable<T>({
  columns,
  rows,
  getRowId,
  sort: sortProp,
  defaultSort = null,
  onSortChange,
  manualSort = false,
  selectable = false,
  selected: selectedProp,
  defaultSelected = [],
  onSelectedChange,
  isRowDisabled,
  rowLabel,
  detail,
  expandMode = "multiple",
  expanded: expandedProp,
  defaultExpanded = [],
  onExpandedChange,
  loading = false,
  loadingRows = 5,
  empty = "No results.",
  ...tableProps
}: DataTableProps<T>) {
  const [sort, setSort] = useControlled(sortProp, defaultSort);
  const [selected, setSelected] = useControlled<ReadonlyArray<string>>(
    selectedProp,
    defaultSelected,
  );
  const [expanded, setExpanded] = useControlled<ReadonlyArray<string>>(
    expandedProp,
    defaultExpanded,
  );
  const anchor = useRef<string | null>(null);
  const detailId = useId();

  const sorted = useMemo(() => {
    if (manualSort || sort === null) {
      return rows;
    }
    const column = columns.find((c) => c.key === sort.key);
    if (!column) {
      return rows;
    }
    const order = sort.direction === "ascending" ? 1 : -1;
    return rows.toSorted((a, b) => {
      if (column.compare) {
        return order * column.compare(a, b);
      }
      const left = readValue(column, a);
      const right = readValue(column, b);
      return (
        (left == null || right == null ? 1 : order) * compareValues(left, right)
      );
    });
  }, [rows, columns, sort, manualSort]);

  const changeSort = (column: Column<T>) => {
    const first: SortDirection = column.numeric ? "descending" : "ascending";
    let next: Sort | null;
    if (sort?.key !== column.key) {
      next = { key: column.key, direction: first };
    } else if (sort.direction === first) {
      next = {
        key: column.key,
        direction: first === "ascending" ? "descending" : "ascending",
      };
    } else {
      next = null;
    }
    setSort(next);
    onSortChange?.(next);
  };

  const chosen = new Set(selected);
  const enabled = sorted.filter((row) => !isRowDisabled?.(row));
  const enabledIds = enabled.map(getRowId);
  const chosenCount = enabledIds.filter((id) => chosen.has(id)).length;
  const all = enabledIds.length > 0 && chosenCount === enabledIds.length;
  const some = chosenCount > 0 && !all;

  const commit = (next: Set<string>) => {
    const ids = [...next];
    setSelected(ids);
    onSelectedChange?.(ids);
  };

  const toggleAll = () => {
    const next = new Set(chosen);
    for (const id of enabledIds) {
      if (all) {
        next.delete(id);
      } else {
        next.add(id);
      }
    }
    anchor.current = null;
    commit(next);
  };

  const toggleRow = (index: number, checked: boolean, shift: boolean) => {
    const next = new Set(chosen);
    const previous =
      shift && anchor.current !== null
        ? sorted.findIndex(
            (row) => getRowId(row) === anchor.current && !isRowDisabled?.(row),
          )
        : -1;
    const from = previous < 0 ? index : previous;
    const [lo, hi] = from < index ? [from, index] : [index, from];
    for (let i = lo; i <= hi; i++) {
      const row = sorted[i];
      if (row === undefined || isRowDisabled?.(row)) {
        continue;
      }
      if (checked) {
        next.add(getRowId(row));
      } else {
        next.delete(getRowId(row));
      }
    }
    const target = sorted[index];
    anchor.current = target ? getRowId(target) : null;
    commit(next);
  };

  const expandable = detail !== undefined;
  const open = new Set(expanded);
  const details = new Map<string, ReactNode>();
  if (detail) {
    for (const row of sorted) {
      const content = detail(row);
      if (content != null && content !== false) {
        details.set(getRowId(row), content);
      }
    }
  }
  const detailIds = [...details.keys()];
  const allOpen = detailIds.length > 0 && detailIds.every((id) => open.has(id));

  const commitExpanded = (next: ReadonlyArray<string>) => {
    const ids = [...next];
    setExpanded(ids);
    onExpandedChange?.(ids);
  };

  const toggleDetail = (id: string) => {
    if (expandMode === "single") {
      commitExpanded(open.has(id) ? [] : [id]);
      return;
    }
    const next = new Set(open);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    commitExpanded([...next]);
  };

  const toggleAllDetails = () => {
    const next = new Set(open);
    for (const id of detailIds) {
      if (allOpen) {
        next.delete(id);
      } else {
        next.add(id);
      }
    }
    commitExpanded([...next]);
  };

  const hasFooter = columns.some((c) => c.footer != null);
  const leading = selectable || expandable;
  const span = columns.length + (leading ? 1 : 0);
  const showSkeleton = loading && rows.length === 0;
  // The leading cell holds the checkbox, the detail toggle, or both.
  const leadingLook = [
    s.leadingCell,
    expandable && (selectable ? s.leadingBoth : s.leadingToggle),
  ];

  return (
    <Table
      {...tableProps}
      stickyFirstColumn={
        leading && tableProps.stickyFirstColumn
          ? "withSelection"
          : (tableProps.stickyFirstColumn ?? false)
      }
      aria-busy={loading || undefined}
    >
      <TableHeader>
        <TableRow>
          {leading && (
            <TableHead xstyle={leadingLook}>
              <span {...stylex.props(s.boxWrap)}>
                {selectable && (
                  <CheckboxBox
                    aria-label="Select all rows"
                    checked={all}
                    indeterminate={some}
                    disabled={enabledIds.length === 0 || showSkeleton}
                    onCheckedChange={toggleAll}
                  />
                )}
                {expandable && expandMode === "multiple" ? (
                  <IconButton
                    size="sm"
                    icon={iconChevronRight}
                    label={allOpen ? "Collapse all rows" : "Expand all rows"}
                    disabled={detailIds.length === 0}
                    onClick={toggleAllDetails}
                    xstyle={[s.toggle, allOpen && s.toggleOpen]}
                  />
                ) : (
                  expandable &&
                  !selectable && (
                    <span {...stylex.props(visuallyHidden.text)}>Details</span>
                  )
                )}
              </span>
            </TableHead>
          )}
          {columns.map((column) => (
            <TableHead
              key={column.key}
              {...cellLook(column)}
              {...(column.sortable
                ? {
                    sort: sort?.key === column.key ? sort.direction : "none",
                    onSort: () => changeSort(column),
                  }
                : {})}
            >
              {column.header}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {showSkeleton ? (
          Array.from({ length: loadingRows }, (_, r) => (
            <TableRow key={r}>
              {leading && <TableCell xstyle={leadingLook} />}
              {columns.map((column, c) => (
                <TableCell key={column.key} {...cellLook(column)}>
                  <Skeleton
                    width={
                      column.numeric
                        ? 40
                        : (skeletonWidths[(r + c) % skeletonWidths.length] ??
                          "60%")
                    }
                    xstyle={
                      column.numeric || column.align === "end"
                        ? s.skeletonEnd
                        : null
                    }
                  />
                </TableCell>
              ))}
            </TableRow>
          ))
        ) : sorted.length === 0 ? (
          <TableRow>
            <TableCell colSpan={span} xstyle={s.empty}>
              {empty}
            </TableCell>
          </TableRow>
        ) : (
          sorted.map((row, index) => {
            const id = getRowId(row);
            const isChosen = chosen.has(id);
            const disabled = isRowDisabled?.(row) ?? false;
            const label = rowLabel ? rowLabel(row) : id;
            const content = details.get(id);
            const isOpen = content !== undefined && open.has(id);
            const panelId = `${detailId}-${index}`;
            return (
              <Fragment key={id}>
                <TableRow
                  {...(selectable ? { selected: isChosen } : {})}
                  xstyle={loading && s.stale}
                >
                  {leading && (
                    <TableCell
                      xstyle={[
                        ...leadingLook,
                        isOpen &&
                          (tableProps.stickyFirstColumn
                            ? s.openPinnedCell
                            : s.openCell),
                      ]}
                    >
                      <span {...stylex.props(s.boxWrap)}>
                        {selectable && (
                          <CheckboxBox
                            aria-label={`Select ${label}`}
                            checked={isChosen}
                            disabled={disabled}
                            onCheckedChange={(checked, change) =>
                              toggleRow(
                                index,
                                checked,
                                "shiftKey" in change.event &&
                                  change.event.shiftKey === true,
                              )
                            }
                          />
                        )}
                        {content !== undefined && (
                          <IconButton
                            size="sm"
                            icon={iconChevronRight}
                            label={`Details for ${label}`}
                            aria-expanded={isOpen}
                            {...(isOpen ? { "aria-controls": panelId } : {})}
                            onClick={() => toggleDetail(id)}
                            xstyle={[s.toggle, isOpen && s.toggleOpen]}
                          />
                        )}
                      </span>
                    </TableCell>
                  )}
                  {columns.map((column) => (
                    <TableCell
                      key={column.key}
                      {...cellLook(column)}
                      rowHeader={column.rowHeader ?? false}
                      mono={column.mono ?? false}
                      muted={column.muted ?? false}
                      wrap={column.wrap ?? false}
                      {...(isOpen ? { xstyle: s.openCell } : {})}
                    >
                      {column.cell
                        ? column.cell(row)
                        : String(readValue(column, row) ?? "")}
                    </TableCell>
                  ))}
                </TableRow>
                {isOpen && (
                  <TableRow xstyle={[s.detailRow, loading && s.stale]}>
                    <TableCell
                      id={panelId}
                      colSpan={span}
                      wrap
                      xstyle={[
                        s.detailCell,
                        selectable ? s.detailAfterBoth : s.detailAfterToggle,
                      ]}
                    >
                      <div {...stylex.props(s.detailBody)}>{content}</div>
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            );
          })
        )}
      </TableBody>
      {hasFooter && (
        <TableFooter>
          <TableRow>
            {leading && <TableCell xstyle={leadingLook} />}
            {columns.map((column) => (
              <TableCell key={column.key} {...cellLook(column)}>
                {column.footer}
              </TableCell>
            ))}
          </TableRow>
        </TableFooter>
      )}
    </Table>
  );
}

function cellLook<T>(column: Column<T>) {
  return {
    ...(column.align === undefined ? {} : { align: column.align }),
    ...(column.numeric === undefined ? {} : { numeric: column.numeric }),
    ...(column.width === undefined ? {} : { width: column.width }),
  };
}

// The leading cell's widths, so a detail lines up with the first column
// beside it. The toggle is a small IconButton: 28px, 44px under a finger.
// The checkbox is 18px with its border, and 8px apart from the toggle.
const toggleOnly = { default: 36, [media.coarse]: 52 } as const;
const checkboxAndToggle = { default: 66, [media.coarse]: 82 } as const;

const s = stylex.create({
  leadingCell: { width: 44, minWidth: 44, paddingInlineEnd: 0 },
  leadingToggle: {
    width: toggleOnly,
    minWidth: toggleOnly,
    paddingInlineStart: 8,
  },
  leadingBoth: { width: checkboxAndToggle, minWidth: checkboxAndToggle },
  boxWrap: { display: "flex", alignItems: "center", gap: 8 },
  toggle: { color: color.textMuted },
  // The chevron turns to point at the detail it opened.
  toggleOpen: { rotate: "90deg" },
  // An open row and its detail read as one: no rule between them, though a
  // pinned leading cell keeps the rule along its edge.
  openCell: { boxShadow: "none" },
  openPinnedCell: { boxShadow: `inset -1px 0 0 ${color.strokeSubtle}` },
  // A detail is read, not pointed at: it does not highlight on hover.
  detailRow: { backgroundColor: null },
  // The detail scrolls with the table rather than pinning as a first cell
  // would, and starts in line with the first column of the row above.
  detailCell: {
    position: "static",
    paddingTop: 4,
    paddingBottom: 12,
    paddingInlineEnd: 12,
    boxShadow: `inset 0 -1px 0 var(--ivy-table-rule, ${color.strokeSubtle})`,
  },
  // A detail wraps to the width the columns already have and never widens
  // them, so opening one moves no column.
  detailBody: { contain: "inline-size" },
  detailAfterToggle: {
    paddingInlineStart: { default: 48, [media.coarse]: 64 },
  },
  detailAfterBoth: {
    paddingInlineStart: { default: 78, [media.coarse]: 94 },
  },
  skeletonEnd: { marginInlineStart: "auto" },
  empty: {
    height: 96,
    textAlign: "center",
    color: color.textMuted,
    fontSize: text.bodySize,
  },
  stale: { opacity: 0.55 },
});
