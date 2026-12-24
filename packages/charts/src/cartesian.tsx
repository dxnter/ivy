import { color } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useId, useRef } from "react";
import type { ReactNode, RefObject } from "react";
import { Tooltip, usePlotArea } from "recharts";
import type { CursorDefinition, PlotArea } from "recharts";

import { ink } from "./color.ts";
import type { ChartColor } from "./color.ts";
import type { Formatter } from "./format.ts";
import { useInspection } from "./interaction.ts";
import type { Scale } from "./scale.ts";

// What the Recharts charts share: axis and grid styling from tokens, and one
// way of inspecting a category. Recharts draws; Ivy owns the interaction, so
// a mouse, a finger and the keyboard all read a chart the same way and the
// readout below it always reports the category Recharts highlights.

/** A row of a chart's data: a category or time, and each series' value. */
export type Datum = Readonly<
  Record<string, string | number | null | undefined>
>;

/** A series drawn from each datum's value at `key`. */
export interface Series {
  /** The key of the series' value in each datum. */
  key: string;
  /** The series' name, in the legend and the readout. */
  label: string;
  /** A data slot or the diverging pair; defaults to the series' position. */
  color?: ChartColor;
  /** How this series' values are written, where it differs from the chart's. */
  format?: Formatter;
}

/** Axis props for Recharts: no lines or ticks, muted labels in micro text. */
export const axisProps = {
  tickLine: false,
  // No tick marks, so no room held for them: tickMargin alone sets the gap.
  tickSize: 0,
  axisLine: false,
  tick: { fill: ink.muted },
  tickMargin: 6,
} as const;

/** Horizontal guides at each value tick, in the subtle stroke. */
export const gridProps = { stroke: ink.grid, strokeWidth: 1 } as const;

// An estimate of a label's width in micro text, whose tabular figures and
// lowercase run a little over half its 11px size: enough to size a value
// axis to its longest tick without measuring text.
const characterWidth = 6.4;

/** The width a value axis needs for its longest tick label. */
export function axisWidth(scale: Scale, format: Formatter): number {
  const longest = Math.max(...scale.ticks.map((tick) => format(tick).length));
  return Math.ceil(longest * characterWidth) + 12;
}

/**
 * How far a tick label centered on the plot's edge runs past it: the room
 * a margin must hold so the last label is not cut off.
 */
export function overhang(label: string): number {
  return Math.ceil((label.length * characterWidth) / 2);
}

/** The width a category axis needs, held between a floor and a ceiling. */
export function labelWidth(
  labels: ReadonlyArray<string>,
  [least, most]: readonly [number, number],
): number {
  const longest = labels.reduce(
    (width, label) => Math.max(width, label.length),
    0,
  );
  // The tick margin comes out of the axis width, so hold room for it too.
  return Math.min(
    most,
    Math.max(least, Math.ceil(longest * characterWidth) + axisProps.tickMargin),
  );
}

/**
 * A tick label that stays on one line. Recharts wraps tick text at spaces
 * against a width it measures without Ivy's micro size, so "200 mm" would
 * break; a no-break space keeps the label whole.
 */
export function unbroken(label: string): string {
  return label.replaceAll(" ", "\u00a0");
}

/** A label cut to fit `width` pixels, with an ellipsis where it was cut. */
export function truncate(label: string, width: number): string {
  const room = Math.max(1, Math.floor(width / characterWidth));
  return label.length <= room ? label : `${label.slice(0, room - 1)}…`;
}

function PlotAreaProbe({ areaRef }: { areaRef: RefObject<PlotArea | null> }) {
  const plot = usePlotArea();
  useEffect(() => {
    areaRef.current = plot ?? null;
  }, [areaRef, plot]);
  return null;
}

// Recharts' tooltip is the one place it tracks an active category: Ivy sets
// it, so Recharts draws its cursor and active dots there, and renders
// nothing of its own.
const nothing = () => null;

export interface CategoryInspection {
  /** The inspected category's index, or null. */
  index: number | null;
  /** Whether the keyboard chose it, so the readout announces it. */
  keyboard: boolean;
  /** Place inside the Recharts chart: measures the plot, draws the cursor. */
  layer: (cursor: CursorDefinition) => ReactNode;
  /** Wraps the Recharts chart: takes focus, pointer and touch. */
  surface: (props: { label: string; children: ReactNode }) => ReactNode;
}

/**
 * Inspection of a Recharts chart by category. The categories run along x
 * (`columns`) or down y (`rows`), spaced in bands (bars) or at points
 * (lines). At `step` points, a value that holds until the next point, the
 * pointer reads the point whose run it is over rather than the nearest
 * one, and the last point the last few pixels before the plot's edge. A
 * mouse reads the category it hovers; a finger reads where it
 * lands and scrubs as it drags sideways, while a vertical drag still
 * scrolls the page; the chart is one tab stop and the arrow keys, Home and
 * End move through its categories.
 */
export function useCategoryInspection(
  count: number,
  {
    along = "columns",
    spacing = "band",
    onActivate,
    selection,
  }: {
    along?: "columns" | "rows";
    onActivate?: ((index: number) => void) | undefined;
    selection?: string | undefined;
    spacing?: "band" | "point" | "step";
  } = {},
): CategoryInspection {
  const area = useRef<PlotArea | null>(null);
  const instructions = useId();
  const clamp = (index: number) => Math.min(count - 1, Math.max(0, index));
  const { selected, keyboard, handlers } = useInspection<number>({
    onActivate,
    vertical: along === "rows",
    pick: (event) => {
      const plot = area.current;
      if (!plot || count === 0) {
        return null;
      }
      const bounds = event.currentTarget.getBoundingClientRect();
      const offset =
        along === "columns"
          ? event.clientX - bounds.left - plot.x
          : event.clientY - bounds.top - plot.y;
      const length = along === "columns" ? plot.width : plot.height;
      if (spacing === "band") {
        return clamp(Math.floor(offset / (length / count)));
      }
      const gap = length / Math.max(1, count - 1);
      if (spacing === "point") {
        return clamp(Math.round(offset / gap));
      }
      // The last point has no run after it: it takes a finger's width
      // before the edge, or half a run where runs are narrower.
      return length - offset <= Math.min(gap / 2, 12)
        ? count - 1
        : clamp(Math.floor(offset / gap));
    },
    step: (current, key) =>
      count === 0
        ? null
        : key === "Home"
          ? 0
          : key === "End"
            ? count - 1
            : current === null
              ? key === "ArrowLeft"
                ? count - 1
                : 0
              : clamp(current + (key === "ArrowLeft" ? -1 : 1)),
  });
  const index = selected !== null && selected < count ? selected : null;
  return {
    index,
    keyboard,
    layer: (cursor) => (
      <>
        <PlotAreaProbe areaRef={area} />
        <Tooltip
          active={index !== null}
          {...(index === null ? {} : { defaultIndex: index })}
          content={nothing}
          cursor={cursor}
          isAnimationActive={false}
          wrapperStyle={{ display: "none" }}
        />
      </>
    ),
    surface: ({ label, children }) => (
      <div
        role="group"
        aria-label={label}
        aria-describedby={instructions}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the plot is one tab stop, read a category at a time with the arrow keys.
        tabIndex={count > 0 ? 0 : -1}
        {...handlers}
        {...stylex.props(s.surface)}
      >
        {children}
        <span id={instructions} {...stylex.props(s.hidden)}>
          Use the arrow keys to read each {along === "rows" ? "row" : "column"}.
          {onActivate && " Press Enter or Space to toggle selection."}
          {selection !== undefined && " Selected: " + selection + "."}
        </span>
      </div>
    ),
  };
}

const s = stylex.create({
  surface: {
    position: "relative",
    height: "100%",
    // A vertical drag scrolls the page; a sideways one scrubs the chart.
    touchAction: "pan-y",
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTouchCallout: "none",
    WebkitTapHighlightColor: "transparent",
    borderRadius: 4,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: 2,
  },
  hidden: {
    position: "absolute",
    width: 1,
    height: 1,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
  },
});
