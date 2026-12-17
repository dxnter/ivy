import { color, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { ink, rampColor } from "./color.ts";
import { numberIn } from "./format.ts";
import type { Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { useMarks } from "./interaction.ts";
import { Readout } from "./readout.tsx";

export interface HeatmapCategory {
  id: string;
  label: string;
}

export interface HeatmapProps extends ChartBaseProps {
  rows: ReadonlyArray<HeatmapCategory>;
  columns: ReadonlyArray<HeatmapCategory>;
  /** One row per category, in the supplied order. Zero is observed, null is missing. */
  values: ReadonlyArray<ReadonlyArray<number | null>>;
  format?: Formatter;
  /**
   * A BCP 47 tag for the values it writes where `format` is left out.
   * Defaults to the runtime's.
   */
  locale?: string;
}

const rampSteps = [1, 2, 3, 4, 5] as const;
export function HeatKey({ most, format }: { most: number; format: Formatter }) {
  return (
    <div {...stylex.props(s.key)}>
      <span {...stylex.props(s.keyItem)}>
        <span>0</span>
        <span {...stylex.props(s.swatch, s.fill(ink.selected))} />
        {most > 0 &&
          rampSteps.map((step) => (
            <span
              key={step}
              {...stylex.props(s.swatch, s.fill(rampColor(step)))}
            />
          ))}
        {most > 0 && <span>{format(most)}</span>}
      </span>
      <span {...stylex.props(s.keyItem)}>
        <span {...stylex.props(s.swatch, s.hatch)} />
        No reading
      </span>
    </div>
  );
}

const unique = (categories: ReadonlyArray<HeatmapCategory>) =>
  new Set(categories.map((item) => item.id)).size === categories.length;

/** Magnitude at the intersection of two ordered categories. */
export function Heatmap({
  rows,
  columns,
  values,
  locale,
  format = numberIn(locale),
  state = "ready",
  summary,
  ...frame
}: HeatmapProps) {
  const width = columns.length;
  const invalid =
    !unique(rows) ||
    !unique(columns) ||
    values.length !== rows.length ||
    values.some(
      (row) =>
        row.length !== width ||
        row.some(
          (value) => value !== null && (!Number.isFinite(value) || value < 0),
        ),
    );
  const write = (value: number | null) =>
    value === null ? "No reading" : format(value);
  const matrix = invalid
    ? []
    : rows.map((row, i) =>
        columns.map((column, j) => ({
          row,
          column,
          value: values[i]?.[j] ?? null,
          key: JSON.stringify([row.id, column.id]),
        })),
      );
  const cells = matrix.flat();
  const known = cells.filter((cell) => cell.value !== null);
  const most = known.reduce((max, cell) => Math.max(max, cell.value ?? 0), 0);
  const keys = cells.map((cell) => cell.key);
  const marks = useMarks({
    keys,
    move: (current, key) => {
      const index = keys.indexOf(current);
      const col = index % width;
      switch (key) {
        case "ArrowLeft":
          return keys[col === 0 ? index : index - 1];
        case "ArrowRight":
          return keys[col === width - 1 ? index : index + 1];
        case "ArrowUp":
          return keys[index - width] ?? current;
        case "ArrowDown":
          return keys[index + width] ?? current;
        case "Home":
          return keys[index - col];
        case "End":
          return keys[index - col + width - 1];
        default:
          return undefined;
      }
    },
  });
  const active = cells.find((cell) => cell.key === marks.active);
  const resolved =
    state !== "ready"
      ? state
      : invalid
        ? "error"
        : known.length
          ? "ready"
          : "empty";
  return (
    <ChartFrame
      {...frame}
      state={resolved}
      {...(invalid && state === "ready"
        ? {
            errorMessage:
              "Use unique categories and supply a nonnegative value or null for every cell.",
          }
        : {})}
      height={Math.min(400, Math.max(136, rows.length * 40 + 64))}
      summary={
        summary ??
        `${rows.length} rows and ${width} columns. ${known.length} readings, ${cells.length - known.length} missing. Maximum ${format(most)}.`
      }
      legend={
        resolved === "ready" ? <HeatKey most={most} format={format} /> : null
      }
      readout={
        <Readout
          value={active ? write(active.value) : undefined}
          detail={active && `${active.row.label} · ${active.column.label}`}
          idle="Select a cell to read its value."
        />
      }
      table={{
        columns: [
          { label: "Row" },
          { label: "Column" },
          { label: "Value", numeric: true },
        ],
        rows: cells.map((cell) => ({
          key: cell.key,
          cells: [cell.row.label, cell.column.label, write(cell.value)],
        })),
      }}
    >
      {() => (
        <div {...stylex.props(s.scroll)} {...marks.container}>
          <table
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- a native table provides the grid's row, cell and header semantics. useMarks adds roving focus.
            role="grid"
            aria-label={
              typeof frame.title === "string" ? frame.title : "Readings"
            }
            {...stylex.props(s.grid)}
          >
            <thead>
              <tr>
                <th scope="col" {...stylex.props(s.header, s.side, s.corner)}>
                  Row
                </th>
                {columns.map((column) => (
                  <th key={column.id} scope="col" {...stylex.props(s.header)}>
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.map((line, i) => (
                <tr key={rows[i]?.id}>
                  <th scope="row" {...stylex.props(s.header, s.side)}>
                    {rows[i]?.label}
                  </th>
                  {line.map(({ row, column, value, key }) => (
                    <td
                      key={key}
                      aria-label={`${row.label}, ${column.label}, ${write(value)}`}
                      {...marks.mark(key)}
                      {...stylex.props(
                        s.cell,
                        value === null
                          ? s.hatch
                          : s.fill(
                              value === 0
                                ? ink.selected
                                : rampColor(Math.ceil(5 * (value / most))),
                            ),
                        marks.active === key && s.active,
                        marks.ring === key && s.ring,
                      )}
                    />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ChartFrame>
  );
}

const s = stylex.create({
  scroll: {
    height: "100%",
    overflow: "auto",
    scrollPaddingInlineStart: 124,
    scrollPaddingBlockStart: 48,
  },
  grid: {
    width: "100%",
    borderSpacing: 3,
    borderCollapse: "separate",
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
  },
  header: {
    boxSizing: "border-box",
    position: "sticky",
    top: 0,
    zIndex: 1,
    minWidth: 30,
    height: 36,
    paddingInline: 4,
    fontWeight: 500,
    backgroundColor: color.surfaceRaised,
    color: color.textSecondary,
  },
  side: {
    insetInlineStart: 0,
    top: "auto",
    textAlign: "start",
    minWidth: 48,
    maxWidth: 112,
    overflowWrap: "break-word",
  },
  corner: { top: 0, zIndex: 2 },
  cell: {
    minWidth: 30,
    height: 36,
    padding: 0,
    borderRadius: 3,
    cursor: "crosshair",
    outline: "none",
    scrollMargin: 3,
  },
  active: {
    outlineWidth: 1,
    outlineStyle: "solid",
    outlineColor: color.textPrimary,
  },
  ring: {
    outlineWidth: 2,
    outlineStyle: "solid",
    outlineColor: color.focus,
    outlineOffset: 1,
  },
  hatch: {
    backgroundImage: `repeating-linear-gradient(135deg,transparent 0 3px,${color.strokeStrong} 3px 4px)`,
  },
  key: {
    display: "flex",
    alignItems: "center",
    columnGap: 12,
    rowGap: 4,
    flexWrap: "wrap",
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
  },
  keyItem: { display: "inline-flex", alignItems: "center", gap: 4 },
  swatch: { width: 10, height: 10, borderRadius: 2, flexShrink: 0 },
  fill: (fill: string) => ({ backgroundColor: fill }),
});
