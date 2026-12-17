import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { chartColor, ink, slotAt } from "./color.ts";
import type { ChartColor } from "./color.ts";
import { numberIn, percentIn } from "./format.ts";
import type { Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { useMarks } from "./interaction.ts";
import { Readout } from "./readout.tsx";

/** A tile of a treemap: one part of the whole. */
export interface TreemapDatum {
  label: string;
  /** The part's size. Parts of zero or less are left out. */
  value: number;
  /** A data slot; defaults to the tile's rank, then `"other"`. */
  color?: ChartColor;
}

export interface TreemapProps extends ChartBaseProps {
  data: ReadonlyArray<TreemapDatum>;
  /** How values are written. */
  format?: Formatter;
  /**
   * A BCP 47 tag for the shares it writes, and the values where `format`
   * is left out. Defaults to the runtime's.
   */
  locale?: string;
  /**
   * The plot's height.
   * @default 240
   */
  height?: number;
  /** The readout while nothing is inspected. Defaults to the total. */
  idle?: ReactNode;
  /**
   * Parts under this share of the total, from 0 to 1, are drawn as one tile in
   * the reserved `data-other` gray, last, when there are two or more of them. A
   * part on its own keeps its tile. 0 groups none.
   * @default 0
   */
  minShare?: number;
  /**
   * What the tile of grouped parts is called.
   * @default "Other"
   */
  otherLabel?: string;
}

/** A tile's place, in pixels. */
export interface Tile {
  x: number;
  y: number;
  width: number;
  height: number;
}

// The worst aspect ratio in a row of areas laid along a side: squarified
// layout adds to a row only while that makes the row's tiles squarer.
function worst(row: ReadonlyArray<number>, side: number): number {
  const sum = row.reduce((total, area) => total + area, 0);
  const most = Math.max(...row);
  const least = Math.min(...row);
  return Math.max(
    (side * side * most) / (sum * sum),
    (sum * sum) / (side * side * least),
  );
}

/**
 * Squarified treemap layout (Bruls, Huizing and van Wijk): tiles for
 * `values`, largest first, in a `width` by `height` box, each as close to
 * square as the order allows. Returns one tile per value, in order.
 */
export function squarify(
  values: ReadonlyArray<number>,
  width: number,
  height: number,
): Array<Tile> {
  const total = values.reduce((sum, value) => sum + value, 0);
  if (total <= 0 || width <= 0 || height <= 0) {
    return values.map(() => ({ x: 0, y: 0, width: 0, height: 0 }));
  }
  const areas = values.map((value) => (value / total) * width * height);
  const tiles: Array<Tile> = [];
  let box = { x: 0, y: 0, width, height };
  let row: Array<number> = [];
  const lay = (areasInRow: ReadonlyArray<number>) => {
    const sum = areasInRow.reduce((total, area) => total + area, 0);
    if (box.width >= box.height) {
      // A column down the left of what is left.
      const columnWidth = sum / box.height;
      let y = box.y;
      for (const area of areasInRow) {
        const tall = area / columnWidth;
        tiles.push({ x: box.x, y, width: columnWidth, height: tall });
        y += tall;
      }
      box = { ...box, x: box.x + columnWidth, width: box.width - columnWidth };
    } else {
      // A row across the top of what is left.
      const rowHeight = sum / box.width;
      let x = box.x;
      for (const area of areasInRow) {
        const wide = area / rowHeight;
        tiles.push({ x, y: box.y, width: wide, height: rowHeight });
        x += wide;
      }
      box = { ...box, y: box.y + rowHeight, height: box.height - rowHeight };
    }
  };
  for (const area of areas) {
    const side = Math.min(box.width, box.height);
    if (row.length === 0 || worst([...row, area], side) <= worst(row, side)) {
      row.push(area);
    } else {
      lay(row);
      row = [area];
    }
  }
  if (row.length) {
    lay(row);
  }
  return tiles;
}

/**
 * Parts of one whole as tiles whose areas are their shares, largest at the
 * top left. A tile names its part where it has room; every tile reads out on
 * hover, a tap or focus, and the arrow keys move through them by size.
 */
export function Treemap({
  data,
  locale,
  format = numberIn(locale),
  height = 240,
  idle,
  minShare = 0,
  otherLabel = "Other",
  state = "ready",
  summary,
  ...frame
}: TreemapProps) {
  const formatShare = percentIn(locale);
  const sorted = data
    .filter((item) => Number.isFinite(item.value) && item.value > 0)
    .toSorted((a, b) => b.value - a.value);
  const total = sorted.reduce((sum, item) => sum + item.value, 0);
  const small = sorted.filter((item) => item.value < total * minShare);
  // How many parts each tile holds: one, or the grouped parts for other.
  const grouped = small.length >= 2 ? small.length : 0;
  const parts: ReadonlyArray<TreemapDatum> = grouped
    ? [
        ...sorted.filter((item) => item.value >= total * minShare),
        {
          label: otherLabel,
          value: small.reduce((sum, item) => sum + item.value, 0),
          color: "other",
        },
      ]
    : sorted;
  const nameOf = (item: TreemapDatum) =>
    grouped && item === parts.at(-1)
      ? `${item.label} (${grouped} parts)`
      : item.label;
  const marks = useMarks({ keys: parts.map((item) => item.label) });
  const share = (value: number) => formatShare(total ? value / total : 0);
  const active = parts.find((item) => item.label === marks.active);
  const resolved = state === "ready" && total === 0 ? "empty" : state;
  return (
    <ChartFrame
      {...frame}
      state={resolved}
      height={height}
      summary={
        summary ??
        `Treemap of ${parts.length} parts totaling ${format(total)}. ${parts
          .slice(0, 3)
          .map((item) => `${item.label} ${share(item.value)}`)
          .join(", ")}${parts.length > 3 ? ", and more" : ""}.`
      }
      readout={
        active ? (
          <Readout
            value={share(active.value)}
            detail={`${nameOf(active)} · ${format(active.value)}`}
          />
        ) : (
          <Readout idle={idle ?? `${format(total)} in all`} />
        )
      }
      table={{
        columns: [
          { label: "Part" },
          { label: "Value", numeric: true },
          { label: "Share", numeric: true },
        ],
        rows: parts.map((item) => ({
          key: item.label,
          cells: [nameOf(item), format(item.value), share(item.value)],
        })),
      }}
    >
      {(width) => {
        const tiles = squarify(
          parts.map((item) => item.value),
          width,
          height,
        );
        return (
          <ul
            aria-label={typeof frame.title === "string" ? frame.title : "Parts"}
            {...marks.container}
            {...stylex.props(s.map)}
          >
            {parts.map((item, i) => {
              const tile = tiles[i];
              if (!tile) {
                return null;
              }
              const fill = chartColor(item.color ?? slotAt(i));
              // Room for the key inside the padding; under it, a line of
              // name, then the share. A sliver drops all three, so it keeps
              // the size of its share and stays inside the plot.
              const keyed = tile.width >= keyRoom && tile.height >= keyRoom;
              const named = tile.width >= 64 && tile.height >= 52;
              const shared = named && tile.height >= 74;
              return (
                <li
                  key={item.label}
                  aria-label={`${nameOf(item)}: ${format(item.value)}, ${share(item.value)}`}
                  {...marks.mark(item.label)}
                  {...stylex.props(
                    s.tile,
                    !keyed && s.sliver,
                    s.place(
                      tile.x + inset(tile.width),
                      tile.y + inset(tile.height),
                      tile.width - inset(tile.width) * 2,
                      tile.height - inset(tile.height) * 2,
                    ),
                    s.fill(fill),
                    marks.active === item.label && s.active,
                    marks.ring === item.label && s.ring,
                    marks.ring === item.label && !keyed && s.sliverRing,
                  )}
                >
                  {keyed && (
                    <span
                      aria-hidden="true"
                      {...stylex.props(s.key, s.keyFill(fill))}
                    />
                  )}
                  {named && <span {...stylex.props(s.name)}>{item.label}</span>}
                  {shared && (
                    <span {...stylex.props(s.share)}>{share(item.value)}</span>
                  )}
                </li>
              );
            })}
          </ul>
        );
      }}
    </ChartFrame>
  );
}

// Tiles sit 2px apart: each gives up 1px on every side, or what it has
// of that, so a sliver's box never runs past its share.
const gutter = 1;
const inset = (side: number) => Math.min(gutter, side / 2);

// A tile holds its key only with room for the key's 10px and 8px of
// padding around it, inside the gutter.
const keyRoom = 2 * gutter + 2 * 8 + 10;

const s = stylex.create({
  map: {
    position: "relative",
    height: "100%",
    margin: 0,
    padding: 0,
    listStyle: "none",
    touchAction: "pan-y",
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTouchCallout: "none",
    WebkitTapHighlightColor: "transparent",
  },
  tile: {
    boxSizing: "border-box",
    position: "absolute",
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    justifyContent: "flex-end",
    gap: 2,
    padding: 8,
    overflow: "hidden",
    borderRadius: radius.control,
    color: color.textPrimary,
    cursor: "default",
    outline: "none",
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
  },
  place: (left: number, top: number, width: number, height: number) => ({
    left,
    top,
    width,
    height,
  }),
  // The part's color mixed into the surface, so its name reads on it in
  // both themes; the full color is kept for the key.
  fill: (fill: string) => ({
    backgroundColor: `color-mix(in oklab, ${fill} 24%, ${ink.surface})`,
  }),
  // No padding, which would hold the box open past a sliver's share.
  sliver: { padding: 0 },
  active: { boxShadow: `inset 0 0 0 2px ${color.textSecondary}` },
  ring: {
    outlineStyle: "solid",
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: -2,
  },
  // Too thin to show a ring inside it: the ring goes around it instead.
  sliverRing: { outlineOffset: 0 },
  key: {
    position: "absolute",
    top: 8,
    left: 8,
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  keyFill: (fill: string) => ({ backgroundColor: fill }),
  name: {
    maxWidth: "100%",
    fontWeight: 500,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  share: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textSecondary,
    fontVariantNumeric: "tabular-nums",
  },
});
