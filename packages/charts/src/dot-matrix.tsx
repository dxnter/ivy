import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";
import { type ChartColor, chartColor, ink } from "./color.ts";
import { type Formatter, formatNumber } from "./format.ts";
import { type ChartBaseProps, ChartFrame } from "./frame.tsx";
import { useMarks } from "./interaction.ts";
import { Readout } from "./readout.tsx";

export interface DotMatrixProps extends ChartBaseProps {
  /** The rows' labels, top to bottom: "Mon", "Tue", … */
  rows: readonly string[];
  /** The columns' labels, left to right: "12a", "1a", … */
  columns: readonly string[];
  /** The values, one array per row with one value per column; null is no reading. */
  values: readonly (readonly (number | null)[])[];
  /** How values are written. */
  format?: Formatter;
  /** Names a cell in the readout and to screen readers. Defaults to "row, column". */
  describe?: (row: number, column: number) => string;
  /**
   * Label every nth column, counting from the first. Defaults to as many as
   * fit.
   */
  every?: number;
  /**
   * Whether to label a column, by its index; wins over `every`. For labels
   * that fall on round values when the columns do not start on one: with
   * columns from 5 AM, `(column) => (column + 5) % 3 === 0` labels 6 AM,
   * 9 AM and on.
   */
  showTick?: (column: number) => boolean;
  /** Defaults to the first data slot. */
  color?: ChartColor;
  /** The readout while nothing is inspected: what a dot means. */
  idle?: ReactNode;
}

const rowHeight = 24;
const labelColumn = 36;
const axisRow = 20;

/**
 * Values on a grid of two categories, such as weekday by hour: a dot per
 * cell, its area in proportion to the value. The grid is one tab stop; the
 * arrow keys move across and down it, a finger scrubs along a row, and the
 * readout reports the cell.
 */
export function DotMatrix({
  rows,
  columns,
  values,
  format = formatNumber,
  describe,
  every,
  showTick,
  color: slot = 1,
  idle,
  state = "ready",
  summary,
  ...frame
}: DotMatrixProps) {
  const keyOf = (row: number, column: number) => `${row}:${column}`;
  const keys = rows.flatMap((_, row) =>
    columns.map((__, column) => keyOf(row, column)),
  );
  const cells = values
    .flat()
    .filter(
      (value): value is number => value !== null && Number.isFinite(value),
    );
  const most = Math.max(0, ...cells);
  let peak: string | undefined;
  rows.forEach((_, row) => {
    columns.forEach((__, column) => {
      const value = values[row]?.[column];
      if (value != null && value === most) peak ??= keyOf(row, column);
    });
  });
  const marks = useMarks({
    keys,
    initial: peak ?? keys[0],
    move: (current, key) => {
      const [row = 0, column = 0] = current.split(":").map(Number);
      const next =
        key === "ArrowLeft"
          ? [row, column - 1]
          : key === "ArrowRight"
            ? [row, column + 1]
            : key === "ArrowUp"
              ? [row - 1, column]
              : key === "ArrowDown"
                ? [row + 1, column]
                : key === "Home"
                  ? [row, 0]
                  : key === "End"
                    ? [row, columns.length - 1]
                    : undefined;
      if (!next) return undefined;
      const [r = 0, c = 0] = next;
      return keyOf(
        Math.min(rows.length - 1, Math.max(0, r)),
        Math.min(columns.length - 1, Math.max(0, c)),
      );
    },
  });
  const cellName = (row: number, column: number) =>
    describe?.(row, column) ?? `${rows[row]}, ${columns[column]}`;
  const readingAt = (row: number, column: number) =>
    values[row]?.[column] ?? null;
  const write = (value: number | null) =>
    value === null ? "No reading" : format(value);
  const [activeRow, activeColumn] =
    marks.active === null ? [] : marks.active.split(":").map(Number);
  const height = rows.length * rowHeight + axisRow;
  const resolved = state === "ready" && most <= 0 ? "empty" : state;
  const fill = chartColor(slot);
  const [peakRow = 0, peakColumn = 0] = (peak ?? "0:0").split(":").map(Number);
  return (
    <ChartFrame
      {...frame}
      state={resolved}
      height={height}
      summary={
        summary ??
        `Dot matrix of ${rows.length} rows by ${columns.length} columns. The largest value, ${format(most)}, is at ${cellName(peakRow, peakColumn)}.`
      }
      readout={
        activeRow !== undefined && activeColumn !== undefined ? (
          <Readout
            value={write(readingAt(activeRow, activeColumn))}
            detail={cellName(activeRow, activeColumn)}
          />
        ) : (
          <Readout idle={idle} />
        )
      }
      table={{
        columns: [
          { label: "" },
          ...columns.map((label) => ({ label, numeric: true })),
        ],
        rows: rows.map((label, row) => ({
          key: label,
          cells: [
            label,
            ...columns.map((_, column) => write(readingAt(row, column))),
          ],
        })),
      }}
    >
      {(width) => {
        const cell = (width - labelColumn) / Math.max(1, columns.length);
        // Each dot's area tracks its value, up to the cell it sits in.
        const largest = Math.max(2, Math.min(cell, rowHeight) / 2 - 2);
        const labelEvery =
          every ?? Math.max(1, Math.ceil(28 / Math.max(1, cell)));
        const labeled =
          showTick ?? ((column: number) => column % labelEvery === 0);
        return (
          // biome-ignore lint/a11y/useSemanticElements: an SVG grid of marks; the ARIA grid pattern gives it two-dimensional arrow keys from one tab stop.
          <div
            role="grid"
            aria-label={
              typeof frame.title === "string" ? frame.title : "Dot matrix"
            }
            aria-rowcount={rows.length}
            aria-colcount={columns.length}
            {...marks.container}
            {...stylex.props(s.surface)}
          >
            <svg
              role="none"
              width={width}
              height={height}
              {...stylex.props(s.svg)}
            >
              {/* biome-ignore lint/a11y/noAriaHiddenOnFocusable: SVG text is never focusable */}
              <g aria-hidden="true">
                {rows.map((label, row) => (
                  <text
                    key={label}
                    x={0}
                    y={row * rowHeight + rowHeight / 2}
                    dominantBaseline="central"
                    fill={ink.muted}
                  >
                    {label}
                  </text>
                ))}
                {columns.map((label, column) =>
                  labeled(column) ? (
                    <text
                      key={label}
                      x={labelColumn + column * cell + cell / 2}
                      y={rows.length * rowHeight + axisRow / 2 + 2}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={ink.muted}
                    >
                      {label}
                    </text>
                  ) : null,
                )}
              </g>
              {rows.map((label, row) => (
                // biome-ignore lint/a11y/useSemanticElements: a row of the SVG grid.
                <g key={label} role="row">
                  {columns.map((columnLabel, column) => {
                    const key = keyOf(row, column);
                    const value = readingAt(row, column);
                    const x = labelColumn + column * cell;
                    const y = row * rowHeight;
                    const active = marks.active === key;
                    const share = value !== null && most > 0 ? value / most : 0;
                    return (
                      // biome-ignore lint/a11y/useSemanticElements: a cell of the SVG grid, a mark.
                      <g
                        key={columnLabel}
                        role="gridcell"
                        aria-label={`${cellName(row, column)}: ${write(value)}`}
                        {...marks.mark(key)}
                        {...stylex.props(s.mark)}
                      >
                        <rect
                          x={x + 1}
                          y={y + 1}
                          width={Math.max(0, cell - 2)}
                          height={rowHeight - 2}
                          rx={Math.min(cell - 2, rowHeight - 2) / 2}
                          fill={active ? ink.hover : "transparent"}
                          stroke={
                            marks.ring === key ? ink.focus : "transparent"
                          }
                          strokeWidth={2}
                        />
                        {share > 0 ? (
                          <circle
                            cx={x + cell / 2}
                            cy={y + rowHeight / 2}
                            r={Math.max(1.5, largest * Math.sqrt(share))}
                            fill={fill}
                            opacity={0.4 + 0.6 * share}
                          />
                        ) : (
                          <circle
                            cx={x + cell / 2}
                            cy={y + rowHeight / 2}
                            r={1.5}
                            fill={ink.selected}
                          />
                        )}
                      </g>
                    );
                  })}
                </g>
              ))}
            </svg>
          </div>
        );
      }}
    </ChartFrame>
  );
}

const s = stylex.create({
  svg: { display: "block", overflow: "visible" },
  surface: {
    touchAction: "pan-y",
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTouchCallout: "none",
    WebkitTapHighlightColor: "transparent",
  },
  mark: { outline: "none", cursor: "default" },
});
