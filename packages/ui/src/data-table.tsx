"use client";

import * as stylex from "@stylexjs/stylex";
import { useMemo, useRef } from "react";
import type { ReactNode } from "react";

import { CheckboxBox } from "./checkbox.tsx";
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
  /** Names a row for its checkbox: "Select {label}". Defaults to its id. */
  rowLabel?: (row: T) => string;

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
 * selection with Shift for ranges, skeleton rows while loading, an empty
 * state and a footer row.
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
  const anchor = useRef<string | null>(null);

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

  const hasFooter = columns.some((c) => c.footer != null);
  const span = columns.length + (selectable ? 1 : 0);
  const showSkeleton = loading && rows.length === 0;

  return (
    <Table
      {...tableProps}
      stickyFirstColumn={
        selectable && tableProps.stickyFirstColumn
          ? "withSelection"
          : (tableProps.stickyFirstColumn ?? false)
      }
      aria-busy={loading || undefined}
    >
      <TableHeader>
        <TableRow>
          {selectable && (
            <TableHead width={40} xstyle={s.selectCell}>
              <span {...stylex.props(s.boxWrap)}>
                <CheckboxBox
                  aria-label="Select all rows"
                  checked={all}
                  indeterminate={some}
                  disabled={enabledIds.length === 0 || showSkeleton}
                  onCheckedChange={toggleAll}
                />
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
              {selectable && <TableCell xstyle={s.selectCell} />}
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
            return (
              <TableRow
                key={id}
                {...(selectable ? { selected: isChosen } : {})}
                xstyle={loading && s.stale}
              >
                {selectable && (
                  <TableCell xstyle={s.selectCell}>
                    <span {...stylex.props(s.boxWrap)}>
                      <CheckboxBox
                        aria-label={`Select ${rowLabel ? rowLabel(row) : id}`}
                        checked={isChosen}
                        disabled={disabled}
                        onCheckedChange={(checked, details) =>
                          toggleRow(
                            index,
                            checked,
                            "shiftKey" in details.event &&
                              details.event.shiftKey === true,
                          )
                        }
                      />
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
                  >
                    {column.cell
                      ? column.cell(row)
                      : String(readValue(column, row) ?? "")}
                  </TableCell>
                ))}
              </TableRow>
            );
          })
        )}
      </TableBody>
      {hasFooter && (
        <TableFooter>
          <TableRow>
            {selectable && <TableCell xstyle={s.selectCell} />}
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

const s = stylex.create({
  selectCell: { width: 44, minWidth: 44, paddingInlineEnd: 0 },
  boxWrap: { display: "flex", alignItems: "center" },
  skeletonEnd: { marginInlineStart: "auto" },
  empty: {
    height: 96,
    textAlign: "center",
    color: color.textMuted,
    fontSize: text.bodySize,
  },
  stale: { opacity: 0.55 },
});
