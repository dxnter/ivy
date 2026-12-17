import { Button, Pressable } from "@dxnter/ui";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";

import { chartColor } from "./color.ts";
import { numberIn, percentIn } from "./format.ts";
import type { Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { useMarks } from "./interaction.ts";
import { Readout } from "./readout.tsx";

/** One measured path, root first. Its weight belongs to the last frame. */
export interface FlameSample {
  frames: ReadonlyArray<string>;
  value: number;
  /** The sample continued below the last known frame. */
  truncated?: boolean;
}

export interface FlameGraphProps extends ChartBaseProps {
  data: ReadonlyArray<FlameSample>;
  /** An empty path shows all roots. */
  path?: ReadonlyArray<string>;
  onPathChange?: (path: Array<string>) => void;
  /** The denominator of every percentage, independent of plot width. */
  relativeTo?: "total" | "focus";
  format?: Formatter;
  /**
   * A BCP 47 tag for the shares it writes, and the values where `format`
   * is left out. Defaults to the runtime's.
   */
  locale?: string;
}

interface Frame {
  name: string;
  key: string;
  path: Array<string>;
  children: Map<string, Frame>;
  inclusive: number;
  self: number;
  omitted: number;
}

function frame(path: Array<string>): Frame {
  return {
    name: path.at(-1) ?? "All frames",
    key: JSON.stringify(path),
    path,
    children: new Map(),
    inclusive: 0,
    self: 0,
    omitted: 0,
  };
}

// Aggregate before laying out siblings. The same name can appear under
// several parents, or recursively, and input paths need not be adjacent.
function aggregate(data: ReadonlyArray<FlameSample>) {
  const root = frame([]);
  for (const sample of data) {
    if (
      !(sample.value > 0 && Number.isFinite(sample.value)) ||
      !sample.frames.length
    ) {
      continue;
    }
    root.inclusive += sample.value;
    let parent = root;
    for (const name of sample.frames) {
      let child = parent.children.get(name);
      if (!child) {
        child = frame([...parent.path, name]);
        parent.children.set(name, child);
      }
      child.inclusive += sample.value;
      parent = child;
    }
    if (sample.truncated) {
      parent.omitted += sample.value;
    } else {
      parent.self += sample.value;
    }
  }
  return root;
}

const rowHeight = 32;

/** A stack rises from its root. Each frame spans its own weight and all its descendants. */
export function FlameGraph({
  data,
  path,
  onPathChange,
  relativeTo = "total",
  locale,
  format = numberIn(locale),
  state = "ready",
  summary,
  ...props
}: FlameGraphProps) {
  const formatShare = percentIn(locale);
  const root = aggregate(data);
  const [local, setLocal] = useState<Array<string>>([]);
  const trail = [root];
  let focus = root;
  for (const name of path ?? local) {
    const next = focus.children.get(name);
    if (!next) {
      break;
    }
    focus = next;
    trail.push(next);
  }
  const zoom = (node: Frame) => {
    if (path === undefined) {
      setLocal(node.path);
    }
    onPathChange?.(node.path);
  };
  const cells: Array<{ node: Frame; left: number; depth: number }> = [];
  const place = (node: Frame, left: number, depth: number) => {
    if (node !== root) {
      cells.push({ node, left, depth });
    }
    let start = left;
    for (const child of [...node.children.values()].sort(
      (a, b) => b.inclusive - a.inclusive,
    )) {
      place(child, start, depth + 1);
      start += child.inclusive;
    }
  };
  place(focus, 0, focus === root ? -1 : 0);
  const marks = useMarks({ keys: cells.map((c) => c.node.key) });
  const active = cells.find((c) => c.node.key === marks.active)?.node;
  const unit = relativeTo === "focus" ? focus.inclusive : root.inclusive;
  const share = (node: Frame) => formatShare(node.inclusive / unit);
  const describe = (node: Frame) =>
    [
      format(node.inclusive) + " inclusive",
      format(node.self) + " self",
      ...(node.omitted ? [format(node.omitted) + " truncated"] : []),
      share(node) + (relativeTo === "focus" ? " of focus" : " of total"),
    ].join(" · ");
  const ready = state === "ready" && !cells.length ? "empty" : state;
  const depth = cells.reduce((n, c) => Math.max(n, c.depth + 1), 1);
  return (
    <ChartFrame
      {...props}
      state={ready}
      height={rowHeight * depth}
      summary={
        summary ??
        "Frames rise from the bottom. Select one to zoom in. Total weight " +
          format(root.inclusive) +
          "."
      }
      legend={
        ready === "ready" && (
          <nav aria-label="Frame path" {...stylex.props(s.path)}>
            {trail.map((node) => (
              <Button
                key={node.key}
                size="sm"
                variant="ghost"
                aria-current={node === focus ? "location" : undefined}
                onClick={() => zoom(node)}
              >
                {node.name}
              </Button>
            ))}
          </nav>
        )
      }
      readout={
        active ? (
          <Readout
            value={active.name}
            detail={describe(active)}
            announce={marks.ring !== null}
          />
        ) : (
          <Readout
            idle={
              focus === root
                ? format(root.inclusive) + " total"
                : focus.name + " · " + describe(focus)
            }
          />
        )
      }
      table={{
        columns: [
          { label: "Path" },
          { label: "Inclusive", numeric: true },
          { label: "Self", numeric: true },
          { label: "Truncated", numeric: true },
          {
            label: relativeTo === "total" ? "Share of total" : "Share of focus",
            numeric: true,
          },
        ],
        rows: cells.map(({ node }) => ({
          key: node.key,
          cells: [
            node.path.join(" › "),
            format(node.inclusive),
            format(node.self),
            format(node.omitted),
            share(node),
          ],
        })),
      }}
    >
      {(width) => (
        <div
          role="group"
          aria-label="Frames"
          {...marks.container}
          {...stylex.props(s.plot)}
        >
          {cells.map(({ node, left, depth }) => {
            const w = (width * node.inclusive) / focus.inclusive;
            const fill = chartColor(
              depth % 3 === 0 ? 1 : depth % 3 === 1 ? 3 : 6,
            );
            return (
              <Pressable
                key={node.key}
                {...marks.mark(node.key)}
                aria-label={node.name + ", " + describe(node)}
                onClick={() => zoom(node)}
                xstyle={[
                  s.cell,
                  s.position(
                    (width * left) / focus.inclusive,
                    w,
                    depth * rowHeight,
                    fill,
                  ),
                  active === node && s.active,
                ]}
              >
                {w > 28 && node.name}
              </Pressable>
            );
          })}
        </div>
      )}
    </ChartFrame>
  );
}

const s = stylex.create({
  path: { display: "flex", flexWrap: "wrap", gap: 4 },
  plot: {
    position: "relative",
    height: "100%",
    touchAction: "pan-y",
    overflow: "hidden",
  },
  cell: {
    position: "absolute",
    height: rowHeight - 1,
    fontSize: text.captionSize,
    padding: 0,
    textIndent: 6,
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
    overflow: "hidden",
    borderRadius: radius.control,
    borderInlineEndWidth: 1,
    borderInlineEndStyle: "solid",
    borderInlineEndColor: color.surfaceRaised,
  },
  position: (left: number, width: number, bottom: number, fill: string) => ({
    left,
    width,
    bottom,
    backgroundColor:
      "color-mix(in oklab, " + fill + " 24%, " + color.surfaceRaised + ")",
  }),
  active: { boxShadow: "inset 0 0 0 1px " + color.textPrimary },
});
