"use client";

import * as stylex from "@stylexjs/stylex";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ComponentProps, ReactNode } from "react";

import { focus } from "./focus.ts";
import { iconArrowDown, iconArrowUp, iconChevronsUpDown } from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { hiddenSides } from "./scroll-row.ts";
import { color, font, size, text } from "./tokens.stylex.ts";

// The table parts, styled and semantic: a real <table>, so a screen reader
// announces rows, columns and headers. DataTable builds sorting, selection,
// loading and empty rows on these; use the parts directly for a table that
// needs none of that, or a layout DataTable cannot express.

export type Density = "compact" | "regular" | "relaxed";
export type Align = "start" | "center" | "end";
export type SortDirection = "ascending" | "descending";

interface Look {
  density: Density;
  surface: "canvas" | "raised";
  stickyHeader: boolean;
  stickyFirstColumn: boolean | "withSelection";
  section: "head" | "body" | "foot";
}

const LookContext = createContext<Look>({
  density: "regular",
  surface: "canvas",
  stickyHeader: false,
  stickyFirstColumn: false,
  section: "body",
});

export interface TableProps extends Omit<
  ComponentProps<"table">,
  "className" | "style"
> {
  /**
   * Row height: 28px compact, 36px regular, 44px relaxed.
   * @default "regular"
   */
  density?: Density;
  /**
   * The surface the table sits on, which pinned headers and columns are
   * painted with so rows do not show through them.
   * @default "canvas"
   */
  surface?: "canvas" | "raised";
  /** Keeps the header row in view while the body scrolls. */
  stickyHeader?: boolean;
  /** Pins the first column. With a leading selection cell, use "withSelection" to keep both visible. */
  stickyFirstColumn?: boolean | "withSelection";
  /** Caps the height, so the body scrolls inside it. */
  maxHeight?: number | string;
  /** A visible title for the table, which also names it. */
  caption?: ReactNode;
  /** Styles the box the table scrolls in. */
  xstyle?: stylex.StyleXStyles;
  /** Styles the `<table>` itself, such as its width. */
  tableXstyle?: stylex.StyleXStyles;
}

// What takes keyboard focus inside a table.
const focusable =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Whether the box scrolls with nothing in it a keyboard can reach, so the
 * box must take focus itself for the arrow keys to scroll it (WCAG 2.1.1).
 */
function useNeedsFocus(box: { current: HTMLDivElement | null }) {
  const [needsFocus, setNeedsFocus] = useState(false);
  useEffect(() => {
    const element = box.current;
    if (element === null) {
      return;
    }
    const edges = () => {
      const { left, right } = hiddenSides(element);
      element.style.setProperty(
        "--ivy-left-edge",
        left ? "transparent" : "black",
      );
      element.style.setProperty(
        "--ivy-right-edge",
        right ? "transparent" : "black",
      );
    };
    const measure = () => {
      edges();
      const max = element.scrollWidth - element.clientWidth;
      const first = element.querySelector("thead th");
      if (first) {
        element.style.setProperty(
          "--ivy-selection-width",
          first.getBoundingClientRect().width + "px",
        );
      }
      setNeedsFocus(
        (max > 1 || element.scrollHeight > element.clientHeight + 1) &&
          element.querySelector(focusable) === null,
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    // The box resizes with the page; the table, with its rows.
    const observer = new ResizeObserver(measure);
    element.addEventListener("scroll", edges);
    observer.observe(element);
    const first = element.querySelector("thead th");
    if (first) {
      observer.observe(first);
    }
    if (element.firstElementChild !== null) {
      observer.observe(element.firstElementChild);
    }
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", edges);
    };
  }, [box]);
  return needsFocus;
}

/**
 * A table in its own scrolling box. When the table is wider or taller than
 * the box and holds nothing a keyboard can focus, the box takes focus, so it
 * can be scrolled without a pointer. A named table's box is a region with
 * its name.
 */
export function Table({
  density = "regular",
  surface = "canvas",
  stickyHeader = false,
  stickyFirstColumn = false,
  maxHeight,
  caption,
  xstyle,
  tableXstyle,
  children,
  ...props
}: TableProps) {
  const captionId = useId();
  const box = useRef<HTMLDivElement>(null);
  const needsFocus = useNeedsFocus(box);
  const named = caption != null || props["aria-label"] !== undefined;
  // Every cell reads this, so a new object on each render would re-render
  // every cell whenever the table does.
  const look = useMemo<Look>(
    () => ({
      density,
      surface,
      stickyHeader,
      stickyFirstColumn,
      section: "body",
    }),
    [density, surface, stickyHeader, stickyFirstColumn],
  );
  return (
    <LookContext.Provider value={look}>
      <div
        ref={box}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a box that scrolls with nothing focusable in it takes focus, so a keyboard can scroll it (WCAG 2.1.1)
        tabIndex={needsFocus ? 0 : undefined}
        {...(named
          ? {
              role: "region",
              ...(caption != null
                ? { "aria-labelledby": captionId }
                : { "aria-label": props["aria-label"] }),
            }
          : {})}
        {...stylex.props(
          s.scroller,
          surfaces[surface],
          maxHeight !== undefined && s.maxHeight(maxHeight),
          focus.ring,
          xstyle,
        )}
      >
        <table {...props} {...stylex.props(s.table, tableXstyle)}>
          {caption != null && (
            <caption id={captionId} {...stylex.props(s.caption)}>
              {caption}
            </caption>
          )}
          {children}
        </table>
      </div>
    </LookContext.Provider>
  );
}

function Section({
  section,
  children,
}: {
  section: Look["section"];
  children: ReactNode;
}) {
  const outer = useContext(LookContext);
  const look = useMemo(() => ({ ...outer, section }), [outer, section]);
  return <LookContext.Provider value={look}>{children}</LookContext.Provider>;
}

type SectionProps<T extends "thead" | "tbody" | "tfoot"> = Omit<
  ComponentProps<T>,
  "className" | "style"
>;

/** The props of `<thead>`, less `className` and `style`. */
export type TableHeaderProps = SectionProps<"thead">;
/** The props of `<tbody>`, less `className` and `style`. */
export type TableBodyProps = SectionProps<"tbody">;
/** The props of `<tfoot>`, less `className` and `style`. */
export type TableFooterProps = SectionProps<"tfoot">;

export function TableHeader(props: TableHeaderProps) {
  return (
    <Section section="head">
      <thead {...props} />
    </Section>
  );
}

export function TableBody(props: TableBodyProps) {
  return (
    <Section section="body">
      <tbody {...props} />
    </Section>
  );
}

export function TableFooter(props: TableFooterProps) {
  return (
    <Section section="foot">
      <tfoot {...props} />
    </Section>
  );
}

export interface TableRowProps extends Omit<
  ComponentProps<"tr">,
  "className" | "style"
> {
  /** Draws the row as selected and sets `aria-selected`. */
  selected?: boolean;
  xstyle?: stylex.StyleXStyles;
}

/**
 * A row. Body rows highlight under the pointer. Rows paint their own
 * surface, so pinned cells, which inherit it, stay opaque.
 */
export function TableRow({ selected, xstyle, ...props }: TableRowProps) {
  const { surface, section } = useContext(LookContext);
  return (
    <tr
      {...props}
      {...(selected === undefined ? {} : { "aria-selected": selected })}
      {...stylex.props(
        surfaces[surface],
        section === "body" && s.bodyRow,
        selected && s.selected,
        xstyle,
      )}
    />
  );
}

interface CellLook {
  /** Text alignment. Numbers align to the end. */
  align?: Align | undefined;
  /** Aligns to the end with tabular figures, so digits line up. */
  numeric?: boolean | undefined;
  /** A fixed width, such as `48` or `"30%"`. */
  width?: number | string | undefined;
  xstyle?: stylex.StyleXStyles;
}

function useCell({ align, numeric, width }: CellLook, header: boolean) {
  const look = useContext(LookContext);
  const end = align === "end" || (align === undefined && numeric);
  return [
    s.cell,
    header ? s.headerCell : s.dataCell,
    header ? null : rowHeight[look.density],
    look.section === "foot" && s.footCell,
    end && s.end,
    align === "center" && s.center,
    numeric && s.numeric,
    width !== undefined && s.width(width),
    header && look.stickyHeader && look.section === "head" && s.stickyTop,
    look.stickyHeader && look.section === "foot" && s.stickyBottom,
    look.stickyFirstColumn && s.stickyStart,
    look.stickyFirstColumn === "withSelection" && s.stickyRecord,
    look.stickyHeader &&
      look.section !== "body" &&
      look.stickyFirstColumn &&
      s.corner,
  ];
}

export interface TableHeadProps
  extends
    CellLook,
    Omit<ComponentProps<"th">, "className" | "style" | "align" | "width"> {
  /**
   * Makes the header a button that sorts by this column. Pass the column's
   * current direction, or `"none"`.
   */
  sort?: SortDirection | "none";
  onSort?: () => void;
}

/** A header cell. With `onSort`, its label becomes a sort button. */
export function TableHead({
  align,
  numeric,
  width,
  sort,
  onSort,
  xstyle,
  children,
  ...props
}: TableHeadProps) {
  const styles = useCell({ align, numeric, width }, true);
  const sorted = sort === "ascending" || sort === "descending";
  const end = align === "end" || (align === undefined && numeric);
  return (
    <th
      scope="col"
      {...props}
      {...(sorted ? { "aria-sort": sort } : {})}
      {...stylex.props(...styles, xstyle)}
    >
      {onSort === undefined ? (
        children
      ) : (
        <button
          type="button"
          onClick={onSort}
          {...stylex.props(
            s.sortButton,
            end && s.sortButtonEnd,
            sorted && s.sortButtonActive,
            focus.ring,
          )}
        >
          {children}
          <span
            {...stylex.props(s.sortIcon, !sorted && s.sortIconIdle)}
            aria-hidden="true"
          >
            {sort === "ascending" ? (
              <Icon icon={iconArrowUp} size="xs" />
            ) : sort === "descending" ? (
              <Icon icon={iconArrowDown} size="xs" />
            ) : (
              <Icon icon={iconChevronsUpDown} size="xs" />
            )}
          </span>
        </button>
      )}
    </th>
  );
}

export interface TableCellProps
  extends
    CellLook,
    Omit<ComponentProps<"td">, "className" | "style" | "align" | "width"> {
  /** Draw this cell as a header for its row. */
  rowHeader?: boolean;
  /** The mono face, for identifiers and codes. */
  mono?: boolean;
  /** Secondary text, for supporting columns. */
  muted?: boolean;
  /** Lets long text wrap, for a column of prose. Cells stay on one line. */
  wrap?: boolean;
}

export function TableCell({
  align,
  numeric,
  width,
  rowHeader,
  mono,
  muted,
  wrap,
  xstyle,
  ...props
}: TableCellProps) {
  const styles = useCell({ align, numeric, width }, false);
  const Cell = rowHeader ? "th" : "td";
  return (
    <Cell
      {...(rowHeader ? { scope: "row" as const } : {})}
      {...props}
      {...stylex.props(
        ...styles,
        rowHeader && s.rowHeader,
        mono && s.mono,
        muted && s.muted,
        wrap && s.wrap,
        xstyle,
      )}
    />
  );
}

const s = stylex.create({
  scroller: {
    position: "relative",
    minWidth: 0,
    maxWidth: "100%",
    overflow: "auto",
    maskImage: {
      default:
        "linear-gradient(to right, var(--ivy-left-edge, black), black 8px, black calc(100% - 8px), var(--ivy-right-edge, black))",
      ":focus-within": "none",
    },
    overscrollBehaviorX: "contain",
    borderRadius: "inherit",
  },
  maxHeight: (maxHeight: number | string) => ({ maxHeight }),
  table: {
    width: "100%",
    borderCollapse: "separate",
    borderSpacing: 0,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    color: color.textPrimary,
  },
  caption: {
    captionSide: "top",
    textAlign: "start",
    paddingBlock: 10,
    paddingInline: 12,
    fontSize: text.titleSize,
    lineHeight: text.titleLeading,
    fontWeight: 600,
  },
  // The last body row drops its rule, so the table's container edge is the
  // only line under it.
  bodyRow: {
    "--ivy-table-rule": {
      default: color.strokeSubtle,
      ":last-child": "transparent",
    },
    // A row is read, not pressed: only a real pointer's hover marks it.
    backgroundColor: {
      default: null,
      ":hover": { default: null, [media.hover]: color.surfaceHover },
    },
  },
  selected: {
    backgroundColor: {
      default: color.surfaceSelected,
      ":hover": color.surfaceSelected,
    },
  },
  // Rules are drawn as inset shadows on cells: a pinned header keeps them,
  // where a collapsed border would scroll away.
  cell: {
    boxSizing: "border-box",
    paddingBlock: 0,
    paddingInline: 12,
    textAlign: "start",
    verticalAlign: "middle",
    backgroundColor: "inherit",
    boxShadow: `inset 0 -1px 0 var(--ivy-table-rule, ${color.strokeSubtle})`,
  },
  headerCell: {
    height: 32,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
    whiteSpace: "nowrap",
  },
  // Records stay on one line and the table scrolls sideways; a column of
  // prose opts into wrapping.
  rowHeader: { fontWeight: 500 },
  dataCell: { whiteSpace: "nowrap" },
  wrap: { whiteSpace: "normal", paddingBlock: 8 },
  footCell: {
    fontWeight: 500,
    boxShadow: `inset 0 1px 0 ${color.strokeDefault}`,
  },
  end: { textAlign: "end" },
  center: { textAlign: "center" },
  numeric: { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" },
  width: (width: number | string) => ({ width }),
  mono: {
    fontFamily: font.mono,
    fontSize: text.smallSize,
    color: color.textSecondary,
  },
  muted: { color: color.textSecondary },
  stickyTop: { position: "sticky", top: 0, zIndex: 2 },
  stickyBottom: { position: "sticky", bottom: 0, zIndex: 2 },
  stickyRecord: {
    position: { default: null, ":nth-child(2)": "sticky" },
    insetInlineStart: {
      default: null,
      ":nth-child(2)": "var(--ivy-selection-width, 44px)",
    },
    zIndex: { default: null, ":nth-child(2)": 1 },
  },
  corner: { zIndex: { default: 2, ":first-child": 3, ":nth-child(2)": 3 } },
  stickyStart: {
    position: { default: null, ":first-child": "sticky" },
    insetInlineStart: { default: null, ":first-child": 0 },
    zIndex: { default: null, ":first-child": 1 },
    boxShadow: {
      default: null,
      ":first-child": `inset 0 -1px 0 var(--ivy-table-rule, ${color.strokeSubtle}), inset -1px 0 0 ${color.strokeSubtle}`,
    },
  },
  // The label stays where a plain header's text would be; the button's
  // padding reaches into the cell's so the hit area is generous.
  sortButton: {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    marginInline: -6,
    paddingBlock: 2,
    paddingInline: 6,
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
    color: {
      default: "inherit",
      ":hover": { default: null, [media.hover]: color.textPrimary },
      ":active": color.textPrimary,
    },
    font: "inherit",
    cursor: "pointer",
    WebkitTapHighlightColor: "transparent",
  },
  sortButtonEnd: { flexDirection: "row-reverse" },
  sortButtonActive: { color: color.textPrimary },
  sortIcon: { display: "grid", placeItems: "center", width: 12, height: 12 },
  sortIconIdle: { opacity: 0.6 },
});

const surfaces = stylex.create({
  canvas: { backgroundColor: color.surfaceCanvas },
  raised: { backgroundColor: color.surfaceRaised },
});

const rowHeight = stylex.create({
  compact: {
    height: 28,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
  },
  regular: { height: size.row },
  relaxed: { height: 44 },
});
