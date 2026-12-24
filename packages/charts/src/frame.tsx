import {
  Disclosure,
  Icon,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@dxnter/ui";
import { iconCircleAlert } from "@dxnter/ui/icons";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useId, useState } from "react";
import type { ReactNode } from "react";

import { useWidth } from "./use-width.ts";

/**
 * Where a chart's data stands. Every state keeps the plot's height, so
 * nothing below the chart moves when data arrives.
 */
export type ChartState = "ready" | "loading" | "empty" | "error";

/** A chart's readings as a table: the fallback for anyone who cannot see it. */
export interface ChartTable {
  columns: ReadonlyArray<{
    readonly label: string;
    readonly numeric?: boolean;
  }>;
  rows: ReadonlyArray<{
    readonly key: string;
    readonly cells: ReadonlyArray<ReactNode>;
  }>;
}

/** What every framed chart takes, besides its data. */
export interface ChartBaseProps {
  /** Names the chart, above it. Keep it short: "Revenue by month". */
  title: ReactNode;
  /** One line under the title: the unit, the period, the source. */
  description?: ReactNode;
  /**
   * Hides the title and description from view while they still name and
   * describe the chart, for a card whose own heading already says what the
   * chart is.
   */
  hideTitle?: boolean;
  /**
   * What the chart shows, in a sentence, for screen readers. Each chart
   * writes one from its data; pass your own to say what matters.
   */
  summary?: string;
  /**
   * A chart with nothing to draw reads as `empty`.
   * @default "ready"
   */
  state?: ChartState;
  /**
   * Shown in place of the plot when there is nothing to draw.
   * @default "Nothing to show yet."
   */
  emptyMessage?: ReactNode;
  /**
   * Shown in place of the plot when the data could not load.
   * @default "This chart could not load."
   */
  errorMessage?: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

export interface ChartFrameProps extends ChartBaseProps {
  /**
   * The plot's height in pixels, in every state; or a function of the
   * plot's width, for a chart whose rows or cells keep their shape.
   */
  height: number | ((width: number) => number);
  /**
   * A Legend, between the title and the plot; or a function of the plot's
   * width, for a chart that names its marks on the plot where there is room
   * and in a legend where there is not.
   */
  legend?: ReactNode | ((width: number) => ReactNode);
  /** Explains which portion of the data fits at this width. */
  caption?: (width: number) => ReactNode;
  /**
   * The widths, in pixels, at which a `legend`, `caption` or `height`
   * given as a function of the width changes: each part reads the same
   * from one breakpoint up to the next. The plot's width is not known
   * until it is measured, as in a page rendered on a server, so the frame
   * first renders each part for every span between breakpoints and a
   * container query shows the one that fits: nothing below the chart moves
   * and no words change when the width is known. A caption that counts
   * what fits needs a breakpoint at every width where its count changes.
   * Without breakpoints, a function legend shows once the plot is measured.
   *
   * Or a function that returns them, for a chart where finding them takes
   * work: the frame calls it only until the plot is measured.
   */
  breakpoints?: ReadonlyArray<number> | (() => ReadonlyArray<number>);
  /**
   * The plot's height as a CSS length of its width, written with `100cqi`,
   * for a `height` function that changes at too many widths to list as
   * breakpoints. It holds the plot's height until the plot is measured, so
   * it must give what `height` gives, to the pixel.
   */
  heightRule?: string;
  /** A Readout, beneath the plot. Its line is held while loading. */
  readout?: ReactNode;
  /** The readings as a table, offered beneath the chart. */
  table?: ChartTable;
  /**
   * Instead of `table`, build the rows only while the table is open.
   * Omit this when there are no rows. An explicit `table` takes precedence.
   */
  getTable?: () => ChartTable;
  /** Draws the plot at the width it is given. */
  children: (width: number) => ReactNode;
}

/**
 * The parts every chart shares: a title and description, a legend, the
 * plot at the width of its container, a readout line, and the data as a
 * table for anyone who cannot see the plot. Loading, empty and error
 * states take the plot's place at its height.
 */
export function ChartFrame({
  title,
  description,
  hideTitle = false,
  summary: descriptionOfData,
  state = "ready",
  emptyMessage = "Nothing to show yet.",
  errorMessage = "This chart could not load.",
  height,
  legend,
  caption,
  readout,
  table: source,
  getTable,
  breakpoints,
  heightRule,
  children,
  xstyle,
}: ChartFrameProps) {
  const summary = state === "ready" ? descriptionOfData : undefined;
  const titleId = useId();
  const summaryId = useId();
  const scope = useId();
  const [ref, width] = useWidth<HTMLDivElement>();
  // The table's rows exist only while it is open. A chart that refreshes
  // would otherwise rebuild every row of a table nobody opened, once per
  // reading, on every refresh. The cost is that the browser's find cannot
  // reach a closed table's readings; the summary and readout still state
  // them.
  const [tableOpen, setTableOpen] = useState(false);
  const hasTable =
    state === "ready" &&
    (source ? source.rows.length > 0 : getTable !== undefined);
  const table = hasTable && tableOpen ? (source ?? getTable?.()) : undefined;
  // Until the plot is measured, on a server and in the render that
  // hydrates its page, the parts that depend on the width are rendered for
  // every span between breakpoints and chosen by container queries. Once
  // measured, the frame renders each part at the width alone.
  const spans =
    width > 0 || breakpoints === undefined
      ? undefined
      : spansOf(
          typeof breakpoints === "function" ? breakpoints() : breakpoints,
        );
  const held = width === 0 && (spans !== undefined || heightRule !== undefined);
  const heightAt = (at: number) =>
    typeof height === "function" ? height(at) : height;
  const plotHeight = heightAt(spans?.[0]?.at ?? width);
  const spanKey = (index: number) => `${scope}:${index}`;
  const note =
    state === "ready" && spans === undefined ? caption?.(width) : null;
  const notes =
    state === "ready" && spans !== undefined && caption
      ? spans.map((span) => caption(span.at))
      : [];
  const rules = held
    ? heldRules({
        spans: spans ?? [],
        spanKey,
        plot: scope,
        heights:
          typeof height === "function" && heightRule === undefined
            ? (spans ?? []).map((span) => heightAt(span.at))
            : undefined,
        heightRule,
      })
    : null;
  return (
    <figure
      aria-labelledby={titleId}
      aria-describedby={summary ? summaryId : undefined}
      aria-busy={state === "loading" || undefined}
      {...stylex.props(s.figure, held && s.container, xstyle)}
    >
      {rules !== null && (
        // Set as HTML: the frame writes these rules from numbers and its
        // own ids, and as text React would escape their quotes.
        <style dangerouslySetInnerHTML={{ __html: rules }} />
      )}
      <figcaption {...stylex.props(s.caption, hideTitle && s.hidden)}>
        <span id={titleId} {...stylex.props(s.title)}>
          {title}
        </span>
        {description != null && (
          <span {...stylex.props(s.description)}>{description}</span>
        )}
        {note != null && <span {...stylex.props(s.description)}>{note}</span>}
        {notes.map(
          (item, index) =>
            item != null && (
              <span key={spanKey(index)} data-frame-span={spanKey(index)}>
                <span {...stylex.props(s.description)}>{item}</span>
              </span>
            ),
        )}
      </figcaption>
      {typeof legend === "function"
        ? spans !== undefined
          ? spans.map((span, index) => {
              const item = legend(span.at);
              return item == null ? null : (
                <div key={spanKey(index)} data-frame-span={spanKey(index)}>
                  {item}
                </div>
              );
            })
          : width > 0
            ? legend(width)
            : null
        : legend}
      <div
        ref={ref}
        {...stylex.props(s.plot, s.height(plotHeight))}
        data-state={state}
        data-frame-plot={held ? scope : undefined}
      >
        {state === "loading" ? (
          <Skeleton shape="block" height={held ? "100%" : plotHeight} />
        ) : state === "empty" ? (
          <div {...stylex.props(s.placeholder, s.empty)}>{emptyMessage}</div>
        ) : state === "error" ? (
          <div role="alert" {...stylex.props(s.placeholder, s.error)}>
            <Icon icon={iconCircleAlert} size="sm" />
            {errorMessage}
          </div>
        ) : width > 0 ? (
          children(width)
        ) : null}
      </div>
      {readout !== undefined &&
        (state === "ready" ? readout : <div {...stylex.props(s.held)} />)}
      {summary && (
        <p id={summaryId} {...stylex.props(s.hidden)}>
          {summary}
        </p>
      )}
      {hasTable && (
        <Disclosure
          summary="View as table"
          size="sm"
          open={tableOpen}
          onOpenChange={setTableOpen}
        >
          {table && (
            <Table
              density="compact"
              surface="raised"
              stickyHeader
              maxHeight={320}
              aria-label={typeof title === "string" ? title : "Chart data"}
            >
              <TableHeader>
                <TableRow>
                  {table.columns.map((column) => (
                    <TableHead key={column.label} numeric={column.numeric}>
                      {column.label}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {table.rows.map((row) => (
                  <TableRow key={row.key}>
                    {row.cells.map((cell, i) => (
                      <TableCell
                        // oxlint-disable-next-line react/no-array-index-key -- a row's cells are its columns, in order.
                        key={i}
                        numeric={table.columns[i]?.numeric}
                      >
                        {cell}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Disclosure>
      )}
    </figure>
  );
}

/** A run of widths, `from` up to `to`, and the width its parts are drawn at. */
interface Span {
  from: number;
  to: number;
  at: number;
}

/**
 * The spans between breakpoints. A chart measures whole pixels, so a
 * breakpoint is the first whole width at or past it. Each span's parts are
 * drawn at its widest width, or at its start for the last span.
 */
function spansOf(breakpoints: ReadonlyArray<number>): Array<Span> {
  const edges = [
    ...new Set(
      breakpoints.flatMap((at) =>
        Number.isFinite(at) && at > 0 ? [Math.ceil(at)] : [],
      ),
    ),
  ].sort((a, b) => a - b);
  return [0, ...edges].map((from, index) => {
    const to = edges[index] ?? Infinity;
    return { from, to, at: to === Infinity ? from : to - 1 };
  });
}

/**
 * The rules that show each span's parts in a container of its width, and
 * hold the plot's height, until the plot is measured. They are marked
 * important to win over the atomic classes of the parts they hold.
 */
function heldRules({
  spans,
  spanKey,
  plot,
  heights,
  heightRule,
}: {
  spans: ReadonlyArray<Span>;
  spanKey: (index: number) => string;
  plot: string;
  heights: ReadonlyArray<number> | undefined;
  heightRule: string | undefined;
}): string {
  const plotSelector = `[data-frame-plot="${plot}"]`;
  const shown = spans.map((span, index) => {
    const query = [
      `(width >= ${span.from}px)`,
      ...(span.to === Infinity ? [] : [`(width < ${span.to}px)`]),
    ].join(" and ");
    const height = heights?.[index];
    const plotRule =
      height === undefined
        ? ""
        : `${plotSelector}{height:${height}px!important}`;
    return `@container ${query}{[data-frame-span="${spanKey(index)}"]{display:contents!important}${plotRule}}`;
  });
  return [
    ...spans.map(
      (_, index) =>
        `[data-frame-span="${spanKey(index)}"]{display:none!important}`,
    ),
    ...(heightRule === undefined
      ? []
      : [`${plotSelector}{height:${heightRule}!important}`]),
    ...shown,
  ].join("");
}

const s = stylex.create({
  figure: {
    display: "flex",
    flexDirection: "column",
    gap: 12,
    minWidth: 0,
    margin: 0,
    color: color.textPrimary,
  },
  // Until the plot is measured: the container the held parts query.
  container: { containerType: "inline-size" },
  caption: { display: "flex", flexDirection: "column", gap: 2 },
  title: {
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    fontWeight: 500,
  },
  description: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
  },
  plot: {
    position: "relative",
    minWidth: 0,
    fontSize: text.microSize,
    lineHeight: text.microLeading,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
  height: (height: number) => ({ height }),
  placeholder: {
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: "100%",
    paddingInline: 16,
    textAlign: "center",
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: color.strokeSubtle,
  },
  empty: { color: color.textMuted },
  error: { color: color.dangerText, borderColor: color.dangerStroke },
  held: { minHeight: text.bodyLeading },
  hidden: {
    position: "absolute",
    width: 1,
    height: 1,
    margin: 0,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
  },
});
