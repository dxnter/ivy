import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";
import { Sankey as RechartsSankey } from "recharts";
import type { SankeyLinkProps, SankeyNodeProps } from "recharts";

import { truncate } from "./cartesian.tsx";
import { chartColor, ink, slotAt } from "./color.ts";
import type { ChartColor } from "./color.ts";
import { formatNumber } from "./format.ts";
import type { Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { useMarks } from "./interaction.ts";
import { Readout } from "./readout.tsx";

/** A node of a sankey: a source, a stage or a destination of the flow. */
export interface SankeyNode {
  name: string;
  /** Defaults to the node's position, then `"other"`. */
  color?: ChartColor;
}

/** A flow from one node to another, by their positions in `nodes`. */
export interface SankeyLink {
  source: number;
  target: number;
  value: number;
}

export interface SankeyProps extends ChartBaseProps {
  nodes: ReadonlyArray<SankeyNode>;
  links: ReadonlyArray<SankeyLink>;
  /** How values are written. */
  format?: Formatter;
  /**
   * The plot's height.
   * @default 280
   */
  height?: number;
  /** The readout while nothing is inspected. */
  idle?: ReactNode;
}

const nodeWidth = 10;
const characterWidth = 6.4;

/**
 * Flows between stages, such as income through a budget into spending:
 * each band's width is its value. Pointing at a node or a band lights it
 * and what it connects to and reads it out; the keyboard steps through the
 * nodes, then the bands.
 */
export function Sankey({
  nodes,
  links,
  format = formatNumber,
  height = 280,
  idle,
  state = "ready",
  summary,
  ...frame
}: SankeyProps) {
  const flows = links.filter(
    (link) =>
      Number.isFinite(link.value) &&
      link.value > 0 &&
      nodes[link.source] !== undefined &&
      nodes[link.target] !== undefined,
  );
  const keys = [
    ...nodes.map((_, i) => `n${i}`),
    ...flows.map((_, i) => `l${i}`),
  ];
  const marks = useMarks({ keys });
  const colorOf = (index: number) =>
    chartColor(nodes[index]?.color ?? slotAt(index));
  const inflow = (index: number) =>
    flows
      .filter((link) => link.target === index)
      .reduce((sum, link) => sum + link.value, 0);
  const outflow = (index: number) =>
    flows
      .filter((link) => link.source === index)
      .reduce((sum, link) => sum + link.value, 0);
  const throughput = (index: number) => Math.max(inflow(index), outflow(index));
  const activeNode = marks.active?.startsWith("n")
    ? Number(marks.active.slice(1))
    : null;
  const activeLink = marks.active?.startsWith("l")
    ? Number(marks.active.slice(1))
    : null;
  const touches = (link: SankeyLink) =>
    activeNode !== null
      ? link.source === activeNode || link.target === activeNode
      : activeLink !== null
        ? flows[activeLink] === link
        : true;
  const nameOf = (index: number) => nodes[index]?.name ?? "";
  const flowName = (link: SankeyLink) =>
    `${nameOf(link.source)} to ${nameOf(link.target)}`;
  const resolved = state === "ready" && flows.length === 0 ? "empty" : state;
  const readout =
    activeNode !== null ? (
      <Readout
        value={format(throughput(activeNode))}
        detail={nameOf(activeNode)}
      />
    ) : activeLink !== null && flows[activeLink] ? (
      <Readout
        value={format(flows[activeLink].value)}
        detail={flowName(flows[activeLink])}
      />
    ) : (
      <Readout idle={idle} />
    );
  const sources = nodes
    .map((_, i) => i)
    .filter((i) => inflow(i) === 0 && outflow(i) > 0);
  return (
    <ChartFrame
      {...frame}
      state={resolved}
      height={height}
      summary={
        summary ??
        `Sankey of ${flows.length} flows between ${nodes.length} nodes. ${sources.map((i) => `${nameOf(i)} sends ${format(outflow(i))}`).join(", ")}.`
      }
      readout={readout}
      table={{
        columns: [
          { label: "From" },
          { label: "To" },
          { label: "Value", numeric: true },
        ],
        rows: flows.map((link, i) => ({
          key: String(i),
          cells: [nameOf(link.source), nameOf(link.target), format(link.value)],
        })),
      }}
    >
      {(width) => {
        const node = (props: SankeyNodeProps) => {
          const { x, y, width: wide, height: tall, index } = props;
          const key = `n${index}`;
          const label = nameOf(index);
          const value = format(throughput(index));
          const room = width - (x + wide) - 8;
          const right =
            room >=
            Math.min(120, (label.length + value.length + 1) * characterWidth);
          const textWidth = right ? room : x - 8;
          const dim =
            marks.active !== null &&
            activeNode !== index &&
            !(
              activeLink !== null &&
              flows[activeLink] &&
              (flows[activeLink].source === index ||
                flows[activeLink].target === index)
            );
          return (
            <g
              key={key}
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an SVG mark; an img element cannot sit inside an svg.
              role="img"
              aria-label={`${label}: ${value}`}
              {...marks.mark(key)}
              {...stylex.props(s.mark)}
            >
              {marks.ring === key && (
                <rect
                  x={x - 3}
                  y={y - 3}
                  width={wide + 6}
                  height={tall + 6}
                  rx={4}
                  fill="none"
                  stroke={ink.focus}
                  strokeWidth={2}
                />
              )}
              <rect
                x={x}
                y={y}
                width={wide}
                height={Math.max(1, tall)}
                rx={2}
                fill={colorOf(index)}
                opacity={dim ? 0.35 : 1}
              />
              <text
                x={right ? x + wide + 6 : x - 6}
                y={y + tall / 2}
                textAnchor={right ? "start" : "end"}
                dominantBaseline="central"
                fill={ink.secondary}
                opacity={dim ? 0.5 : 1}
                // A halo in the surface color keeps the label legible
                // where it crosses a flow.
                stroke={ink.surface}
                strokeWidth={3}
                strokeLinejoin="round"
                paintOrder="stroke"
              >
                {truncate(
                  label,
                  Math.max(24, textWidth - value.length * characterWidth - 4),
                )}
                <tspan dx={4} fill={ink.muted}>
                  {value}
                </tspan>
              </text>
            </g>
          );
        };
        const link = (props: SankeyLinkProps) => {
          const {
            sourceX,
            targetX,
            sourceY,
            targetY,
            sourceControlX,
            targetControlX,
            linkWidth,
            index,
          } = props;
          const flow = flows[index];
          const key = `l${index}`;
          const d = `M${sourceX},${sourceY} C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`;
          const lit = flow ? touches(flow) : true;
          return (
            <g
              key={key}
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an SVG mark; an img element cannot sit inside an svg.
              role="img"
              aria-label={
                flow ? `${flowName(flow)}: ${format(flow.value)}` : ""
              }
              {...marks.mark(key)}
              {...stylex.props(s.mark)}
            >
              {marks.ring === key && (
                <path
                  d={d}
                  fill="none"
                  stroke={ink.focus}
                  strokeWidth={linkWidth + 4}
                  strokeOpacity={0.9}
                />
              )}
              <path
                d={d}
                fill="none"
                stroke={flow ? colorOf(flow.source) : ink.muted}
                strokeWidth={Math.max(1, linkWidth)}
                strokeOpacity={
                  marks.active === null
                    ? 0.3
                    : marks.active === key
                      ? 0.6
                      : lit
                        ? 0.45
                        : 0.1
                }
              />
            </g>
          );
        };
        return (
          <div
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the flows' marks, one tab stop with arrow keys.
            role="group"
            aria-label={
              typeof frame.title === "string" ? frame.title : "Sankey"
            }
            {...marks.container}
            {...stylex.props(s.surface)}
          >
            <RechartsSankey
              width={width}
              height={height}
              data={{
                nodes: nodes.map((item) => ({ name: item.name })),
                links: flows.map((item) => ({ ...item })),
              }}
              node={node}
              link={link}
              nodeWidth={nodeWidth}
              nodePadding={14}
              iterations={32}
              margin={{ top: 4, right: 4, bottom: 4, left: 4 }}
            />
          </div>
        );
      }}
    </ChartFrame>
  );
}

const s = stylex.create({
  surface: {
    touchAction: "pan-y",
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTouchCallout: "none",
    WebkitTapHighlightColor: "transparent",
  },
  mark: { outline: "none", cursor: "default" },
});
