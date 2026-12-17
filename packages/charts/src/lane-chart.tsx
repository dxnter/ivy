import {
  Pressable,
  Icon,
  layoutLanes,
  parseMoment,
  timeScale,
  utcOfMoment,
  weekStartOf,
} from "@dxnter/ui";
import type { Tone } from "@dxnter/ui";
import { iconChevronDown, iconChevronRight } from "@dxnter/ui/icons";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import type { ReactNode } from "react";

import { chartColor } from "./color.ts";
import { numberFormat } from "./format.ts";
import type { Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { useMarks } from "./interaction.ts";
import { Readout } from "./readout.tsx";
import { roundScale } from "./scale.ts";

// Times are wall-clock local times with no zone, read into minutes by
// @dxnter/ui's time scale, the one EventCalendar's grid uses; overlapping
// items share a lane in rows packed by its lane layout. Numbers are
// milliseconds from the start of something, such as a request, and take a
// round linear scale from scale.ts instead of calendar ticks.

/** A row of the chart: a task, a person, a room or a service. */
export interface LaneChartLane {
  /** What items name as their `lane`. */
  id: string;
  /** Nest the lane under this parent. Siblings keep their input order. */
  parentId?: string;
  /** Written beside the lane, or above it on a narrow chart. */
  label: string;
  /** Short secondary content beside the lane name. */
  detail?: ReactNode;
}

/** A span of time in one lane, or a single moment drawn as a milestone. */
export interface LaneChartItem {
  id: string;
  /** The `id` of the lane it sits in. */
  lane: string;
  /**
   * Where it starts: an ISO local date-time, `"2026-12-14T09:30"`, or a
   * date, `"2026-12-14"`, for the start of that day; or a number of
   * milliseconds, such as from the start of a request. Every start, end
   * and `now` in a chart is a string, or every one is a number.
   */
  start: string | number;
  /**
   * Where a bar ends. A date with no time includes that whole day, so a
   * bar from `"2026-12-01"` to `"2026-12-05"` covers five days. A milestone
   * leaves it out.
   */
  end?: string | number;
  /** Its name. Defaults to its lane's label. */
  label?: string;
  /** @default "neutral" */
  tone?: Tone;
  /**
   * How much of it is done, 0 to 1. The done part is drawn solid over a
   * tinted planned bar. Leave it out for a span that is not work, such as a
   * booking: it is drawn solid.
   */
  progress?: number;
  /**
   * A bar covers its start to its end; a milestone is a diamond at its
   * start.
   * @default "bar"
   */
  kind?: "bar" | "milestone";
}

/** One item waiting on another: drawn from the end of `from` to `to`. */
export interface LaneChartLink {
  /** The `id` of the item that comes first. */
  from: string;
  /** The `id` of the item that waits on it. */
  to: string;
}

export interface LaneChartProps extends ChartBaseProps {
  /** Keep one item highlighted as inspection moves between lanes. */
  selectedId?: string | null;
  /** Reports the chosen item id, or null when toggled off. */
  onSelectionChange?: (id: string | null) => void;
  /** Let readers expand and collapse lanes with children. */
  collapsible?: boolean;
  /** Controlled set of folded parent IDs. */
  collapsedIds?: ReadonlyArray<string>;
  onCollapsedChange?: (ids: Array<string>) => void;
  /** The rows, top to bottom. A lane with no items is drawn empty. */
  lanes: ReadonlyArray<LaneChartLane>;
  items: ReadonlyArray<LaneChartItem>;
  /** Items that wait on others, drawn as elbow connectors. */
  links?: ReadonlyArray<LaneChartLink>;
  /**
   * The current time, drawn as a line across the lanes: a string or a
   * number like the items' times. Pass it rather than reading the clock,
   * so a page rendered on a server draws the same line when it hydrates.
   */
  now?: string | number;
  /**
   * How a number is written on a chart of numbers. Defaults to
   * milliseconds, and seconds from 1,000: "840 ms", "1.25 s".
   */
  format?: Formatter;
  /** A BCP 47 tag for dates, times and numbers. Defaults to the runtime's. */
  locale?: string;
}

const minutesPerDay = 1440;
// A micro-text character's width, near enough to fit labels.
const labelCharacter = 6.4;
// Below this width, each lane's label sits above its items.
const stackedBelow = 480;
const axisHeight = 22;
const barHeight = 20;
const rowGap = 4;
const lanePad = 6;
const headHeight = 20;
// The space at each end of the plot, so a diamond on an end stays whole.
const edge = 8;
// Half a milestone's diamond, across its points.
const diamond = 7;
// Between the label column and the plot.
const columnGap = 12;
const labelPad = 6;
// The widest width at which a lane chart looks for changes in its height.
const scanned = 4096;

/** A lane's height with its items in this many rows. */
const laneHeight = (stacked: boolean, count: number) =>
  (stacked ? headHeight : 0) +
  lanePad * 2 +
  count * barHeight +
  (count - 1) * rowGap +
  1;

interface Resolved {
  id: string;
  laneIndex: number;
  start: number;
  end: number;
  milestone: boolean;
  name: string;
  hasLabel: boolean;
  tone: Tone;
  progress: number | undefined;
}

interface Tick {
  value: number;
  label: string;
}

type LabelPlace = "inside" | "right" | "left" | "none";

interface Placed {
  item: Resolved;
  row: number;
  x0: number;
  x1: number;
  label: LabelPlace;
  /** Between the item's end and a name after it, clear of a link's turn. */
  gap: number;
  /** Between the item's start and a name before it. */
  leftGap: number;
}

interface Layout {
  stacked: boolean;
  plotLeft: number;
  plotRight: number;
  labelColumn: number;
  ticks: ReadonlyArray<Tick>;
  centered: boolean;
  x: (value: number) => number;
  lanes: Array<{ top: number; height: number; placed: Array<Placed> }>;
  height: number;
}

const tones: ReadonlySet<Tone> = new Set([
  "neutral",
  "accent",
  "success",
  "warning",
  "danger",
  "info",
]);

/** A moment as a Date whose UTC fields hold its wall-clock time. */
const date = (moment: number) => utcOfMoment(moment);
const yearOf = (moment: number) => date(moment).getUTCFullYear();

/** Where an axis starts and ends, and its labeled ticks. */
interface Axis {
  start: number;
  end: number;
  ticks: Array<Tick>;
}

/** How many characters a label is wide, as near as fitting needs. */
const widthOf = (label: string) => label.length * labelCharacter;

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/**
 * Bars on a time axis, one lane per row: a project's tasks over weeks,
 * bookings per room over a day, or spans of a request in milliseconds.
 * Items that overlap in a lane stack in rows. Work shows its progress, a
 * milestone is a diamond, links draw what waits on what, and `now` draws
 * the current time. A mouse, a finger or the arrow keys read one item at a
 * time.
 */
export function LaneChart({
  lanes: allLanes,
  collapsible = false,
  collapsedIds,
  onCollapsedChange,
  items,
  selectedId,
  onSelectionChange,
  links: allLinks = [],
  now,
  format: formatProp,
  locale: localeProp,
  state = "ready",
  summary,
  ...frame
}: LaneChartProps) {
  const locale =
    localeProp ?? new Intl.DateTimeFormat().resolvedOptions().locale;
  const format = formatProp ?? millisecondsIn(locale);
  const [folds, setFolds] = useState<Array<string>>([]);
  const collapsed = new Set(collapsedIds ?? folds);
  const toggle = (id: string) => {
    const next = collapsed.has(id)
      ? [...collapsed].filter((value) => value !== id)
      : [...collapsed, id];
    if (collapsedIds === undefined) {
      setFolds(next);
    }
    onCollapsedChange?.(next);
  };
  const children = new Map<string | undefined, Array<LaneChartLane>>();
  const known = new Set<string>();
  for (const lane of allLanes) {
    known.add(lane.id);
    const siblings = children.get(lane.parentId) ?? [];
    siblings.push(lane);
    children.set(lane.parentId, siblings);
  }
  // Walk the entire forest, including folded branches. Unreachable rows
  // have a missing parent or form a cycle. Hidden times still set the axis.
  const lanes: Array<LaneChartLane> = [];
  const laneIndex = new Map<string, number>();
  const depths = new Map<string, number>();
  const pending = (children.get(undefined) ?? [])
    .map((lane) => ({ lane, depth: 0, hidden: false }))
    .reverse();
  while (pending.length) {
    const node = pending.pop();
    if (!node || depths.has(node.lane.id)) {
      continue;
    }
    const { lane, depth, hidden } = node;
    depths.set(lane.id, depth);
    if (!hidden) {
      laneIndex.set(lane.id, lanes.length);
      lanes.push(lane);
    }
    const folded = hidden || (collapsible && collapsed.has(lane.id));
    for (const child of (children.get(lane.id) ?? []).toReversed()) {
      pending.push({ lane: child, depth: depth + 1, hidden: folded });
    }
  }
  const indent = (lane: LaneChartLane) =>
    Math.min(6, depths.get(lane.id) ?? 0) * 12;
  const canFold = (lane: LaneChartLane) => collapsible && children.has(lane.id);

  // Read every time on one kind of scale: strings on a calendar, numbers
  // on a linear one.
  const times = [
    ...items.flatMap((item) =>
      item.end === undefined ? [item.start] : [item.start, item.end],
    ),
    ...(now === undefined ? [] : [now]),
  ];
  const numeric = times.length > 0 && times.every((t) => typeof t === "number");
  const mixed = !numeric && times.some((t) => typeof t === "number");
  const read = (value: string | number | undefined, end: boolean) => {
    if (value === undefined) {
      return null;
    }
    if (typeof value === "number") {
      return Number.isFinite(value) ? value : null;
    }
    const moment = parseMoment(value);
    // A date with no time ends with its day.
    return moment !== null && end && !value.includes("T")
      ? moment + minutesPerDay
      : moment;
  };

  let error: string | null = mixed
    ? "Supply every start, end and now as ISO local times, or every one as a number."
    : null;
  if (depths.size !== allLanes.length) {
    error = "Supply unique lane IDs and parents that form a tree.";
  }
  const resolved: Array<Resolved> = [];
  const ids = new Set<string>();
  for (const item of items) {
    const lane = laneIndex.get(item.lane) ?? -1;
    const milestone = item.kind === "milestone";
    const start = read(item.start, false);
    const end = milestone ? start : read(item.end, true);
    if (error) {
      break;
    }
    if (!known.has(item.lane)) {
      error = `Supply a lane from lanes for ${item.id}.`;
    } else if (ids.has(item.id)) {
      error = `Supply a unique id for every item: ${item.id} repeats.`;
    } else if (start === null || end === null) {
      error = `Supply a valid start and end for ${item.id}.`;
    } else if (end < start) {
      error = `Supply an end after the start for ${item.id}.`;
    } else {
      ids.add(item.id);
      const progress =
        item.progress === undefined || !Number.isFinite(item.progress)
          ? undefined
          : Math.min(1, Math.max(0, item.progress));
      resolved.push({
        id: item.id,
        laneIndex: lane,
        start,
        end,
        milestone,
        name: item.label ?? lanes[lane]?.label ?? item.id,
        hasLabel: item.label !== undefined,
        tone: item.tone && tones.has(item.tone) ? item.tone : "neutral",
        progress: milestone ? undefined : progress,
      });
    }
  }
  if (
    !error &&
    allLinks.some((link) => !ids.has(link.from) || !ids.has(link.to))
  ) {
    error = "Supply links between items that exist.";
  }
  const nowValue = read(now, false);

  const frameState =
    state !== "ready"
      ? state
      : error
        ? "error"
        : !resolved.length
          ? "empty"
          : "ready";

  // Reading order: lane by lane, then by start.
  const order = resolved
    .filter((item) => item.laneIndex >= 0)
    .toSorted(
      (a, b) => a.laneIndex - b.laneIndex || a.start - b.start || b.end - a.end,
    );
  const byId = new Map(order.map((item) => [item.id, item]));
  const links = allLinks.filter(
    (link) => byId.has(link.from) && byId.has(link.to),
  );
  // With nothing to place, the axis still has a span, so every state keeps
  // the lanes' height.
  const low = resolved.length
    ? Math.min(...resolved.map((item) => item.start))
    : 0;
  // A chart whose every time falls on midnight is a chart of days.
  const daily =
    !numeric &&
    resolved.every(
      (item) =>
        item.start % minutesPerDay === 0 && item.end % minutesPerDay === 0,
    ) &&
    (nowValue === null || nowValue % minutesPerDay === 0);
  // On a chart of days, a milestone's day is part of the span.
  const high = resolved.length
    ? Math.max(
        ...resolved.map((item) =>
          item.milestone && daily ? item.start + minutesPerDay : item.end,
        ),
      )
    : minutesPerDay;
  const yearly =
    !numeric && resolved.length > 0 && yearOf(low) !== yearOf(high - 1);
  const multiDay =
    !numeric &&
    resolved.length > 0 &&
    Math.floor(low / minutesPerDay) !== Math.floor((high - 1) / minutesPerDay);

  const dates = dateTexts(locale, { daily, yearly, multiDay });
  const durationText = durationsIn(locale);
  const rangeText = (item: Resolved) =>
    numeric
      ? item.milestone
        ? format(item.start)
        : `${format(item.start)} – ${format(item.end)}`
      : item.milestone
        ? dates.moment(item.start)
        : dates.range(item.start, item.end);
  const lengthText = (item: Resolved) =>
    numeric
      ? format(item.end - item.start)
      : durationText(item.end - item.start, daily);
  const waitsOn = new Map<string, Array<string>>();
  for (const link of links) {
    const from = byId.get(link.from);
    if (from) {
      waitsOn.set(link.to, [...(waitsOn.get(link.to) ?? []), from.name]);
    }
  }
  const facts = (item: Resolved) => [
    ...(item.hasLabel ? [lanes[item.laneIndex]?.label ?? ""] : []),
    rangeText(item),
    item.milestone ? "Milestone" : lengthText(item),
    ...(item.progress === undefined
      ? []
      : [`${formatShare(locale)(item.progress)} done`]),
    ...(waitsOn.has(item.id)
      ? [`After ${waitsOn.get(item.id)?.join(", ")}`]
      : []),
  ];

  const marks = useMarks({
    keys: order.map((item) => item.id),
    move: (current, key) => {
      const at = order.findIndex((item) => item.id === current);
      const item = order[at];
      if (!item) {
        return undefined;
      }
      const inLane = order.filter(
        (other) => other.laneIndex === item.laneIndex,
      );
      switch (key) {
        case "ArrowRight":
          return order[Math.min(order.length - 1, at + 1)]?.id;
        case "ArrowLeft":
          return order[Math.max(0, at - 1)]?.id;
        case "Home":
          return inLane[0]?.id;
        case "End":
          return inLane.at(-1)?.id;
        case "ArrowDown":
        case "ArrowUp": {
          const down = key === "ArrowDown";
          const lane = (down ? order : order.toReversed()).find((other) =>
            down
              ? other.laneIndex > item.laneIndex
              : other.laneIndex < item.laneIndex,
          )?.laneIndex;
          if (lane === undefined) {
            return current;
          }
          // The item nearest in time in the next lane that has any.
          return order
            .filter((other) => other.laneIndex === lane)
            .reduce((best, other) =>
              Math.abs(other.start - item.start) <
              Math.abs(best.start - item.start)
                ? other
                : best,
            ).id;
        }
        default:
          return undefined;
      }
    },
  });

  const sources = new Set(links.map((link) => link.from));
  // Each lane's items, in reading order.
  const inLanes = lanes.map((_, lane) =>
    order.filter((item) => item.laneIndex === lane),
  );
  const longestLane = Math.max(
    0,
    ...lanes.map(
      (lane) =>
        lane.label.length +
        (indent(lane) + (canFold(lane) ? 20 : 0)) / 7 +
        (lane.detail == null ? 0 : 10),
    ),
  );
  const axisAt = numeric
    ? numberAxes(Math.min(0, low), high, format)
    : timeAxes(low, high, {
        daily,
        multiDay,
        yearly,
        week: weekStartOf(locale),
        texts: dates,
      });
  /** Where the plot sits at a width, and the pixel of each time. */
  const plotAt = (width: number) => {
    const stacked = width < stackedBelow;
    const labelColumn = stacked
      ? 0
      : Math.round(
          Math.min(Math.max(72, longestLane * 7 + 4), 180, width * 0.32),
        );
    const plotLeft = stacked ? edge : labelColumn + columnGap;
    const plotRight = Math.max(plotLeft + 1, width - edge);
    const plotWidth = plotRight - plotLeft;
    const axis = axisAt(plotWidth);
    const span = Math.max(1e-9, axis.end - axis.start);
    const scale = timeScale(axis.start, axis.end, (60 * plotWidth) / span);
    const exact = (value: number) => plotLeft + scale.toPixels(value);
    const x = (value: number) => Math.round(exact(value));
    return { stacked, labelColumn, plotLeft, plotRight, axis, exact, x };
  };
  /**
   * Where a lane's items sit, in exact pixels, for packing them into rows.
   * Items share a row where their exact spans do not overlap, so they are
   * drawn apart once rounded to whole pixels; and since the exact spans
   * only spread as the plot widens, an item never needs more rows at a
   * wider width on the same axis.
   */
  const spansIn = (
    own: ReadonlyArray<Resolved>,
    exact: (value: number) => number,
  ) =>
    own.map((item) => {
      const x0 = exact(item.start);
      return item.milestone
        ? { start: x0 - diamond, end: x0 + diamond + 1 }
        : { start: x0, end: Math.max(exact(item.end), x0 + 3) };
    });
  /** The plot's height at a width, as layoutAt lays it out, without labels. */
  const heightAt = (width: number) => {
    const { stacked, exact } = plotAt(width);
    return inLanes.reduce(
      (top, own) => top + laneHeight(stacked, rowsNeeded(spansIn(own, exact))),
      axisHeight + 1,
    );
  };
  /**
   * Every width at which the plot's height changes, so the frame holds the
   * right height before the plot is measured. On one axis, and on one side
   * of the width where the labels move beside their lanes, the height only
   * falls as the plot widens, so halving a run of widths finds each change
   * without reading every width; the axis itself changes the same way, a
   * finer unit or more intervals at each step. It reads up to `scanned`.
   */
  const heightChanges = () => {
    const heights = new Map<number, number>();
    const heightOf = (width: number) => {
      let height = heights.get(width);
      if (height === undefined) {
        height = heightAt(width);
        heights.set(width, height);
      }
      return height;
    };
    const changes: Array<number> = [];
    for (const [from, to] of [
      [1, stackedBelow - 1],
      [stackedBelow, scanned],
    ] as const) {
      const pieces = [
        from,
        ...stepsOf(from, to, (width) => plotAt(width).axis),
        to + 1,
      ];
      for (let i = 0; i < pieces.length - 1; i++) {
        const start = pieces[i] ?? from;
        const end = (pieces[i + 1] ?? to + 1) - 1;
        if (start > 1 && heightOf(start) !== heightOf(start - 1)) {
          changes.push(start);
        }
        changes.push(...stepsOf(start, end, heightOf));
      }
    }
    return changes;
  };
  const layoutAt = (width: number): Layout => {
    const { stacked, labelColumn, plotLeft, plotRight, axis, exact, x } =
      plotAt(width);
    const startOf = (item: Resolved) =>
      x(item.start) - (item.milestone ? diamond : 0);
    const endOf = (item: Resolved) =>
      item.milestone
        ? x(item.start) + diamond
        : Math.max(x(item.end), x(item.start) + 3);
    // A name before an item stays clear of the links into its start: past
    // the turn of a link that routes around, and not at all across one that
    // runs straight in.
    const leftGaps = new Map<string, number>();
    for (const link of links) {
      const from = byId.get(link.from);
      const to = byId.get(link.to);
      if (from && to) {
        const around = startOf(to) - endOf(from) < 12;
        leftGaps.set(
          to.id,
          around ? Math.max(10, leftGaps.get(to.id) ?? 0) : Infinity,
        );
      }
    }
    let top = axisHeight + 1;
    const laid = inLanes.map((own) => {
      const rows = layoutLanes(spansIn(own, exact));
      const count = Math.max(1, ...rows.map((row) => row.lane + 1));
      const placed: Array<Placed> = own.map((item, i) => {
        const x0 = x(item.start);
        return {
          item,
          row: rows[i]?.lane ?? 0,
          x0,
          x1: item.milestone ? x0 : Math.max(x(item.end), x0 + 3),
          label: "none",
          gap: sources.has(item.id) ? 10 : 4,
          leftGap: leftGaps.get(item.id) ?? 4,
        };
      });
      for (let row = 0; row < count; row++) {
        placeLabels(
          placed.filter((place) => place.row === row),
          plotLeft,
          plotRight,
        );
      }
      const height = laneHeight(stacked, count);
      const entry = { top, height, placed };
      top += height;
      return entry;
    });
    const result: Layout = {
      stacked,
      plotLeft,
      plotRight,
      labelColumn,
      ticks: axis.ticks,
      centered: numeric,
      x,
      lanes: laid,
      height: top,
    };
    return result;
  };

  const activeId = marks.active ?? selectedId;
  const active = activeId == null ? undefined : byId.get(activeId);
  const linked = new Set(
    active
      ? links
          .filter((link) => link.from === active.id || link.to === active.id)
          .map((link) => `${link.from}>${link.to}`)
      : [],
  );
  const milestones = order.filter((item) => item.milestone).length;
  const extent = resolved.length
    ? numeric
      ? `${format(low)} – ${format(high)}`
      : dates.span(low, high)
    : "";
  const counted = `${plural(order.length, "item", "items")} in ${plural(lanes.length, "lane", "lanes")}`;
  const nowShown =
    nowValue !== null &&
    resolved.length > 0 &&
    nowValue >= low &&
    nowValue <= high;
  const nowText =
    nowValue === null
      ? ""
      : numeric
        ? format(nowValue)
        : dates.moment(nowValue);
  const described = `${counted}, ${extent}.${milestones ? ` ${plural(milestones, "milestone", "milestones")}.` : ""}${links.length ? ` ${plural(links.length, "link", "links")} between items.` : ""}${nowShown ? ` Now is ${nowText}.` : ""}`;
  const anyProgress = order.some((item) => item.progress !== undefined);

  return (
    <ChartFrame
      {...frame}
      state={frameState}
      height={heightAt}
      // The labels move above their lanes below one width, and items pack
      // into more rows where they crowd: every width where that changes the
      // height, found only until the plot is measured.
      breakpoints={heightChanges}
      {...(error && state === "ready" ? { errorMessage: error } : {})}
      {...(frameState === "ready" ? { summary: summary ?? described } : {})}
      readout={
        active ? (
          <Readout value={active.name} detail={facts(active).join(" · ")} />
        ) : (
          <Readout idle={`${counted} · ${extent}`} />
        )
      }
      table={{
        columns: [
          { label: "Lane" },
          { label: "Item" },
          { label: "Start", numeric },
          { label: "End", numeric },
          { label: "Length", numeric: true },
          ...(anyProgress ? [{ label: "Done", numeric: true }] : []),
          ...(waitsOn.size ? [{ label: "After" }] : []),
        ],
        rows: order.map((item) => ({
          key: item.id,
          cells: [
            lanes[item.laneIndex]?.label ?? "",
            item.name,
            numeric ? format(item.start) : dates.moment(item.start),
            item.milestone
              ? "–"
              : numeric
                ? format(item.end)
                : dates.moment(item.end, true),
            item.milestone ? "Milestone" : lengthText(item),
            ...(anyProgress
              ? [
                  item.progress === undefined
                    ? "–"
                    : formatShare(locale)(item.progress),
                ]
              : []),
            ...(waitsOn.size ? [waitsOn.get(item.id)?.join(", ") ?? "–"] : []),
          ],
        })),
      }}
    >
      {(width) => {
        const layout = layoutAt(width);
        const centers = new Map<
          string,
          { y: number; x0: number; x1: number; milestone: boolean }
        >();
        for (const lane of layout.lanes) {
          for (const place of lane.placed) {
            centers.set(place.item.id, {
              y:
                lane.top +
                (layout.stacked ? headHeight : 0) +
                lanePad +
                place.row * (barHeight + rowGap) +
                barHeight / 2,
              x0: place.item.milestone ? place.x0 - diamond : place.x0,
              x1: place.item.milestone ? place.x1 + diamond : place.x1,
              milestone: place.item.milestone,
            });
          }
        }
        const nowX = nowShown && nowValue !== null ? layout.x(nowValue) : null;
        return (
          <div {...stylex.props(s.plot)}>
            <div aria-hidden="true" {...stylex.props(s.axis)}>
              {layout.ticks.map((tick) => {
                const at = layout.x(tick.value);
                const wide = widthOf(tick.label);
                // A number's label centers on its tick, and an end's stays
                // inside the plot; a period's label starts after its tick.
                const centered = at - wide / 2;
                const anchor = !layout.centered
                  ? "after"
                  : centered < layout.plotLeft - edge
                    ? "after"
                    : centered + wide > width
                      ? "before"
                      : "center";
                const left =
                  anchor === "after"
                    ? at + (layout.centered ? 0 : 4)
                    : anchor === "before"
                      ? at - wide
                      : centered;
                // A label that would still run past the plot's ends is left out.
                if (left < layout.plotLeft - edge || left + wide > width) {
                  return null;
                }
                return (
                  <span
                    key={tick.value}
                    {...stylex.props(
                      s.tickLabel(at),
                      layout.centered && s.tickFlush,
                      anchor === "center" && s.tickCentered,
                      anchor === "before" && s.tickBefore,
                    )}
                  >
                    {tick.label}
                  </span>
                );
              })}
            </div>
            <div
              aria-hidden="true"
              {...stylex.props(
                s.baseline(layout.stacked ? 0 : layout.plotLeft - edge),
              )}
            />
            {layout.ticks.map((tick) => (
              <span
                key={tick.value}
                aria-hidden="true"
                {...stylex.props(s.grid(layout.x(tick.value)))}
              />
            ))}
            <svg
              aria-hidden="true"
              width={width}
              height={layout.height}
              {...stylex.props(s.links)}
            >
              {links.map((link) => {
                const from = centers.get(link.from);
                const to = centers.get(link.to);
                if (!from || !to) {
                  return null;
                }
                const strong = linked.has(`${link.from}>${link.to}`);
                return (
                  <g
                    key={`${link.from}>${link.to}`}
                    {...stylex.props(strong ? s.linkStrong : s.link)}
                  >
                    <path d={elbow(from, to)} fill="none" strokeWidth={1} />
                    <path
                      d={`M${to.x0 - 5} ${to.y - 3.5}L${to.x0} ${to.y}L${to.x0 - 5} ${to.y + 3.5}Z`}
                      stroke="none"
                    />
                  </g>
                );
              })}
            </svg>
            <div
              role="group"
              aria-label="Lanes"
              {...marks.container}
              {...stylex.props(s.lanes)}
            >
              {lanes.map((lane, index) => {
                const laid = layout.lanes[index];
                if (!laid) {
                  return null;
                }
                const rowsTop = (layout.stacked ? headHeight : 0) + lanePad;
                return (
                  <div
                    key={lane.id}
                    role="group"
                    aria-label={lane.label}
                    {...stylex.props(s.lane(laid.top, laid.height))}
                  >
                    <span
                      aria-hidden={!canFold(lane)}
                      {...stylex.props(
                        s.laneLabel,
                        s.indent(indent(lane)),
                        layout.stacked
                          ? s.laneLabelAbove(width - edge * 2)
                          : s.laneLabelBeside(layout.labelColumn),
                      )}
                    >
                      {canFold(lane) ? (
                        <Pressable
                          aria-label={lane.label}
                          aria-expanded={!collapsed.has(lane.id)}
                          onClick={() => toggle(lane.id)}
                          xstyle={s.branch}
                        >
                          <Icon
                            icon={
                              collapsed.has(lane.id)
                                ? iconChevronRight
                                : iconChevronDown
                            }
                            size={14}
                          />
                          {lane.label}
                        </Pressable>
                      ) : (
                        lane.label
                      )}
                      {lane.detail != null && (
                        <span {...stylex.props(s.detail)}>{lane.detail}</span>
                      )}
                    </span>
                    {laid.placed.map((place) => {
                      const { item } = place;
                      const top = rowsTop + place.row * (barHeight + rowGap);
                      const name = `${item.name}${item.hasLabel ? `, ${lane.label}` : ""}: ${facts(
                        item,
                      )
                        .slice(item.hasLabel ? 1 : 0)
                        .join(", ")}`;
                      const mark = marks.mark(item.id);
                      const chosen = item.id === selectedId;
                      const toggle = () =>
                        onSelectionChange?.(chosen ? null : item.id);
                      const markProps = {
                        ...mark,
                        ...(onSelectionChange
                          ? {
                              role: "button" as const,
                              "aria-pressed": chosen,
                              onClick: toggle,
                              onKeyDown: (
                                event: Parameters<typeof mark.onKeyDown>[0],
                              ) => {
                                if (
                                  event.key === "Enter" ||
                                  event.key === " "
                                ) {
                                  event.preventDefault();
                                  toggle();
                                } else {
                                  mark.onKeyDown(event);
                                }
                              },
                            }
                          : { role: "img" as const }),
                        "aria-label": name,
                        "data-row": place.row,
                        "data-label": place.label,
                      };
                      const highlight = [
                        (marks.active === item.id || chosen) && s.active,
                        onSelectionChange && s.selectable,
                        marks.ring === item.id && s.ring,
                      ];
                      const outside =
                        place.label === "right" || place.label === "left" ? (
                          <span
                            aria-hidden="true"
                            {...stylex.props(
                              s.outside(top),
                              place.label === "right"
                                ? s.outsideRight(
                                    place.x1 +
                                      (item.milestone ? diamond : 0) +
                                      place.gap,
                                  )
                                : s.outsideLeft(
                                    width -
                                      place.x0 +
                                      (item.milestone ? diamond : 0) +
                                      place.leftGap,
                                  ),
                            )}
                          >
                            {item.name}
                          </span>
                        ) : null;
                      if (item.milestone) {
                        return (
                          <div key={item.id}>
                            <span
                              {...markProps}
                              {...stylex.props(
                                s.milestone(place.x0, top),
                                ...highlight,
                              )}
                            >
                              <span
                                {...stylex.props(s.diamond, solids[item.tone])}
                              />
                            </span>
                            {outside}
                          </div>
                        );
                      }
                      const tracked = item.progress !== undefined;
                      const done = item.progress ?? 1;
                      const inside = place.label === "inside";
                      return (
                        <div key={item.id}>
                          <span
                            {...markProps}
                            {...stylex.props(
                              s.bar(place.x0, top, place.x1 - place.x0),
                              tracked ? tints[item.tone] : solids[item.tone],
                              ...highlight,
                            )}
                          >
                            {tracked && done > 0 && (
                              <span
                                {...stylex.props(
                                  s.fill(`${done * 100}%`),
                                  solids[item.tone],
                                )}
                              />
                            )}
                            {inside && (
                              <span
                                aria-hidden="true"
                                {...stylex.props(s.inside)}
                              >
                                {item.name}
                              </span>
                            )}
                            {inside && tracked && done > 0 && (
                              <span
                                aria-hidden="true"
                                {...stylex.props(
                                  s.inside,
                                  s.insideDone(`${100 - done * 100}%`),
                                  onSolids[item.tone],
                                )}
                              >
                                {item.name}
                              </span>
                            )}
                          </span>
                          {outside}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
            {nowX !== null && (
              <span aria-hidden="true" {...stylex.props(s.now(nowX))} />
            )}
          </div>
        );
      }}
    </ChartFrame>
  );
}

/**
 * Where each item's name goes in one row of a lane: inside its bar where it
 * fits, then after it or before it where the row is free, then inside cut
 * short where the bar has room for a few letters, and otherwise nowhere:
 * the readout, the table and the item's own name still carry it.
 */
function placeLabels(
  row: ReadonlyArray<Placed>,
  plotLeft: number,
  plotRight: number,
) {
  const sorted = row.toSorted((a, b) => a.x0 - b.x0);
  // The right edge of whatever is already drawn in the row, labels included.
  let taken = plotLeft - edge;
  for (const [i, place] of sorted.entries()) {
    const wide = widthOf(place.item.name);
    const reach = place.item.milestone ? diamond : 0;
    const start = place.x0 - reach;
    const end = place.x1 + reach;
    const next = sorted[i + 1];
    const nextStart = next
      ? next.x0 - (next.item.milestone ? diamond : 0)
      : plotRight + edge;
    const barWidth = place.x1 - place.x0;
    if (!place.item.milestone && wide + labelPad * 2 <= barWidth) {
      place.label = "inside";
      taken = end;
    } else if (end + place.gap + wide <= nextStart - 4) {
      place.label = "right";
      taken = end + place.gap + wide;
    } else if (
      start - place.leftGap - wide >=
      Math.max(taken + 4, plotLeft - edge)
    ) {
      place.label = "left";
      taken = end;
    } else {
      place.label = !place.item.milestone && barWidth >= 32 ? "inside" : "none";
      taken = end;
    }
  }
}

/**
 * An elbow from the end of one item to the start of another: across,
 * down and across, or around the gap between rows when the second starts
 * before the first ends.
 */
function elbow(
  from: { x1: number; y: number },
  to: { x0: number; y: number },
): string {
  // Half a pixel puts a one-pixel line on the pixel grid.
  const fx = from.x1 + 0.5;
  const fy = from.y + 0.5;
  const tx = to.x0 - 0.5;
  const ty = to.y + 0.5;
  if (fy === ty && tx >= fx) {
    return `M${fx} ${fy}H${tx}`;
  }
  if (tx - fx >= 12) {
    const turn = fx + 6;
    return `M${fx} ${fy}H${turn}V${ty}H${tx}`;
  }
  const between = fy + (ty > fy ? 1 : -1) * (barHeight / 2 + rowGap / 2);
  return `M${fx} ${fy}H${fx + 6}V${between}H${tx - 6}V${ty}H${tx}`;
}

// Axes ----------------------------------------------------------------------

/** Milliseconds, and seconds from 1,000: "840 ms", "1.25 s". */
function millisecondsIn(locale: string): Formatter {
  const whole = numberFormat({ maximumFractionDigits: 0 }, locale);
  const seconds = numberFormat({ maximumFractionDigits: 2 }, locale);
  return (value) =>
    Math.abs(value) >= 1000
      ? `${seconds(value / 1000)} s`
      : `${whole(value)} ms`;
}

const formatShare = (locale: string) =>
  numberFormat({ style: "percent", maximumFractionDigits: 0 }, locale);

/** A length of time: "5 days", or "1 hr 30 min". */
function durationsIn(locale: string) {
  const days = numberFormat(
    { style: "unit", unit: "day", unitDisplay: "long" },
    locale,
  );
  const hours = numberFormat(
    { style: "unit", unit: "hour", unitDisplay: "short" },
    locale,
  );
  const minutes = numberFormat(
    { style: "unit", unit: "minute", unitDisplay: "short" },
    locale,
  );
  return (length: number, daily: boolean) => {
    if (daily) {
      return days(length / minutesPerDay);
    }
    const h = Math.floor(length / 60);
    const m = length % 60;
    return h && m ? `${hours(h)} ${minutes(m)}` : h ? hours(h) : minutes(m);
  };
}

interface DateTexts {
  /** A tick's label for a unit of the axis. */
  tick: (moment: number, unit: Unit, first: boolean) => string;
  /** A moment, or a day on a chart of days; `end` reads the day before. */
  moment: (moment: number, end?: boolean) => string;
  /** An item's start to its end. */
  range: (start: number, end: number) => string;
  /** The chart's whole span, with its year. */
  span: (start: number, end: number) => string;
}

// ICU builds differ in their spaces: Node writes thin spaces around a
// range's dash and a narrow one before AM, where browsers may write plain
// ones. Plain spaces everywhere keep a prerendered chart the same once it
// hydrates.
const plain = (value: string) => value.replaceAll(/[\u2009\u202F]/g, " ");

function dateTexts(
  locale: string,
  {
    daily,
    yearly,
    multiDay,
  }: { daily: boolean; yearly: boolean; multiDay: boolean },
): DateTexts {
  const made = new Map<string, Intl.DateTimeFormat>();
  const using = (options: Intl.DateTimeFormatOptions) => {
    const key = JSON.stringify(options);
    let format = made.get(key);
    if (!format) {
      format = new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
      made.set(key, format);
    }
    const formatter = format;
    return {
      format: (value: Date) => plain(formatter.format(value)),
      formatRange: (start: Date, end: Date) =>
        plain(formatter.formatRange(start, end)),
    };
  };
  const day: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    ...(yearly ? { year: "numeric" } : {}),
  };
  const time: Intl.DateTimeFormatOptions = {
    hour: "numeric",
    minute: "2-digit",
  };
  const at: Intl.DateTimeFormatOptions = daily
    ? day
    : multiDay
      ? { ...day, ...time }
      : time;
  return {
    tick: (moment, unit, first) => {
      const value = date(moment);
      if (unit.kind === "minute") {
        if (moment % minutesPerDay === 0 && multiDay) {
          return using({ month: "short", day: "numeric" }).format(value);
        }
        return using(moment % 60 === 0 ? { hour: "numeric" } : time).format(
          value,
        );
      }
      if (unit.kind === "month") {
        if (unit.step === 12) {
          return using({ year: "numeric" }).format(value);
        }
        return using(
          first || value.getUTCMonth() === 0
            ? { month: "short", year: "numeric" }
            : { month: "short" },
        ).format(value);
      }
      return using({ month: "short", day: "numeric" }).format(value);
    },
    moment: (moment, end = false) =>
      using(at).format(date(daily && end ? moment - minutesPerDay : moment)),
    range: (start, end) => {
      const last = daily ? end - minutesPerDay : end;
      if (last <= start) {
        return using(at).format(date(start));
      }
      return using(at).formatRange(date(start), date(last));
    },
    span: (start, end) => {
      const options: Intl.DateTimeFormatOptions = daily
        ? { month: "short", day: "numeric", year: "numeric" }
        : { month: "short", day: "numeric", year: "numeric", ...time };
      const last = daily ? end - minutesPerDay : end;
      return last <= start
        ? using(options).format(date(start))
        : using(options).formatRange(date(start), date(last));
    },
  };
}

type Unit =
  | { kind: "minute"; step: number }
  | { kind: "day" }
  | { kind: "week" }
  | { kind: "month"; step: 1 | 3 | 12 };

// From finest to coarsest. Minute steps divide a day, so they fall on the
// hour and on midnight.
const units: ReadonlyArray<Unit> = [
  ...[1, 5, 10, 15, 30, 60, 120, 180, 360, 720].map((step): Unit => ({
    kind: "minute",
    step,
  })),
  { kind: "day" },
  { kind: "week" },
  { kind: "month", step: 1 },
  { kind: "month", step: 3 },
  { kind: "month", step: 12 },
];

/** The shortest a unit runs, in minutes, for spacing its ticks. */
const unitLength = (unit: Unit) =>
  unit.kind === "minute"
    ? unit.step
    : unit.kind === "day"
      ? minutesPerDay
      : unit.kind === "week"
        ? 7 * minutesPerDay
        : unit.step * 28 * minutesPerDay;

/** The ticks of a unit from `start` to `end`, on its round boundaries. */
function ticksOf(
  unit: Unit,
  start: number,
  end: number,
  week: number,
): Array<number> {
  const ticks: Array<number> = [];
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return ticks;
  }
  if (unit.kind === "minute" || unit.kind === "day") {
    const step = unit.kind === "day" ? minutesPerDay : unit.step;
    for (let t = Math.ceil(start / step) * step; t <= end; t += step) {
      ticks.push(t);
    }
    return ticks;
  }
  if (unit.kind === "week") {
    let day = Math.ceil(start / minutesPerDay);
    // 1970-01-01 was a Thursday, weekday 4.
    while ((((day + 4) % 7) + 7) % 7 !== week) {
      day++;
    }
    for (let t = day * minutesPerDay; t <= end; t += 7 * minutesPerDay) {
      ticks.push(t);
    }
    return ticks;
  }
  const first = utcOfMoment(start);
  let year = first.getUTCFullYear();
  let month = first.getUTCMonth();
  for (;;) {
    if (month % unit.step === 0) {
      const t = Date.UTC(year, month, 1) / 60_000;
      if (t > end) {
        break;
      }
      if (t >= start) {
        ticks.push(t);
      }
    }
    month++;
    if (month === 12) {
      month = 0;
      year++;
    }
  }
  return ticks;
}

/**
 * The widths after `from`, up to `to`, at which a value of the width
 * changes, for a value that never comes back to one it left as the width
 * grows: where the two ends of a run of widths agree, so does every width
 * between, and only runs whose ends differ are halved.
 */
function stepsOf<T>(
  from: number,
  to: number,
  valueAt: (width: number) => T,
): Array<number> {
  const steps: Array<number> = [];
  const split = (low: number, high: number) => {
    if (high <= low || Object.is(valueAt(low), valueAt(high))) {
      return;
    }
    if (high - low === 1) {
      steps.push(high);
      return;
    }
    const middle = Math.floor((low + high) / 2);
    split(low, middle);
    split(middle, high);
  };
  split(from, to);
  return steps;
}

/**
 * How many rows a lane's spans take: as many as overlap at one point, which
 * is the count layoutLanes packs them into, taking each in order of its
 * start into the first row free by then. A row is free again where the
 * span in it ends.
 */
function rowsNeeded(
  spans: ReadonlyArray<{ start: number; end: number }>,
): number {
  const starts = spans.map((span) => span.start).toSorted((a, b) => a - b);
  const ends = spans.map((span) => span.end).toSorted((a, b) => a - b);
  let open = 0;
  let most = 1;
  let ended = 0;
  for (const start of starts) {
    while ((ends[ended] ?? Infinity) <= start) {
      open -= 1;
      ended += 1;
    }
    open += 1;
    most = Math.max(most, open);
  }
  return most;
}

/**
 * A calendar axis at each plot width: the finest unit whose labels fit
 * apart at that width, and the span widened to that unit's boundaries, or
 * to whole days for a unit of a day or longer. The unit changes at few
 * widths, so each unit's labels are written once, however many widths are
 * asked for.
 */
function timeAxes(
  low: number,
  high: number,
  options: {
    daily: boolean;
    multiDay: boolean;
    yearly: boolean;
    week: number;
    texts: DateTexts;
  },
): (width: number) => Axis {
  const raw = Math.max(1, high - low);
  const longest = new Map<Unit, number>();
  const axes = new Map<Unit, Axis>();
  const fits = (unit: Unit, perMinute: number) => {
    if (options.daily && unit.kind === "minute") {
      return false;
    }
    const spacing = unitLength(unit) * perMinute;
    if (spacing < 24) {
      return false;
    }
    let characters = longest.get(unit);
    if (characters === undefined) {
      const ticks = ticksOf(unit, low, high, options.week);
      characters = Math.max(
        0,
        ...ticks.map(
          (tick, i) => options.texts.tick(tick, unit, i === 0).length,
        ),
      );
      longest.set(unit, characters);
    }
    return spacing >= characters * labelCharacter + 12;
  };
  return (width) => {
    const perMinute = width / raw;
    const unit =
      units.find((each) => fits(each, perMinute)) ??
      units.at(-1) ??
      ({ kind: "day" } as const);
    let axis = axes.get(unit);
    if (axis === undefined) {
      const snap = unit.kind === "minute" ? unit.step : minutesPerDay;
      const start = Math.floor(low / snap) * snap;
      const end = Math.max(start + snap, Math.ceil(high / snap) * snap);
      const ticks = ticksOf(unit, start, end, options.week).map((value, i) => ({
        value,
        label: options.texts.tick(value, unit, i === 0),
      }));
      axis = { start, end, ticks };
      axes.set(unit, axis);
    }
    return axis;
  };
}

/**
 * A round linear axis at each plot width, with as many intervals as fit at
 * that width: from two to ten, so ten axes at most.
 */
function numberAxes(
  low: number,
  high: number,
  format: Formatter,
): (width: number) => Axis {
  const axes = new Map<number, Axis>();
  return (width) => {
    const intervals = Math.min(10, Math.max(2, Math.floor(width / 72)));
    let axis = axes.get(intervals);
    if (axis === undefined) {
      const scale = roundScale(low, high === low ? low + 1 : high, intervals);
      axis = {
        start: scale.minimum,
        end: scale.maximum,
        ticks: scale.ticks.map((value) => ({ value, label: format(value) })),
      };
      axes.set(intervals, axis);
    }
    return axis;
  };
}

// Styles --------------------------------------------------------------------

const solids = stylex.create({
  neutral: { backgroundColor: color.textSecondary, color: color.surfaceCanvas },
  accent: { backgroundColor: color.accentSolid, color: color.accentOnSolid },
  success: { backgroundColor: color.successSolid, color: color.successOnSolid },
  warning: { backgroundColor: color.warningSolid, color: color.warningOnSolid },
  danger: { backgroundColor: color.dangerSolid, color: color.dangerOnSolid },
  info: { backgroundColor: color.infoSolid, color: color.infoOnSolid },
});

const onSolids = stylex.create({
  neutral: { color: color.surfaceCanvas },
  accent: { color: color.accentOnSolid },
  success: { color: color.successOnSolid },
  warning: { color: color.warningOnSolid },
  danger: { color: color.dangerOnSolid },
  info: { color: color.infoOnSolid },
});

// A planned bar: the tone's tint inside its stroke, text in the tone.
const tints = stylex.create({
  neutral: {
    backgroundColor: color.surfaceSelected,
    boxShadow: `inset 0 0 0 1px ${color.strokeDefault}`,
    color: color.textSecondary,
  },
  accent: {
    backgroundColor: color.accentSubtle,
    boxShadow: `inset 0 0 0 1px ${color.accentStroke}`,
    color: color.accentText,
  },
  success: {
    backgroundColor: color.successSubtle,
    boxShadow: `inset 0 0 0 1px ${color.successStroke}`,
    color: color.successText,
  },
  warning: {
    backgroundColor: color.warningSubtle,
    boxShadow: `inset 0 0 0 1px ${color.warningStroke}`,
    color: color.warningText,
  },
  danger: {
    backgroundColor: color.dangerSubtle,
    boxShadow: `inset 0 0 0 1px ${color.dangerStroke}`,
    color: color.dangerText,
  },
  info: {
    backgroundColor: color.infoSubtle,
    boxShadow: `inset 0 0 0 1px ${color.infoStroke}`,
    color: color.infoText,
  },
});

const s = stylex.create({
  preview: { display: "block", minWidth: 0 },
  plot: {
    position: "relative",
    height: "100%",
    direction: "ltr",
  },
  axis: {
    position: "absolute",
    top: 0,
    insetInline: 0,
    height: axisHeight,
  },
  tickLabel: (left: number) => ({
    position: "absolute",
    top: 0,
    left,
    paddingInlineStart: 4,
    whiteSpace: "nowrap",
    fontSize: text.microSize,
    lineHeight: text.microLeading,
    color: color.textMuted,
  }),
  tickFlush: { paddingInlineStart: 0 },
  tickCentered: { transform: "translateX(-50%)" },
  tickBefore: { transform: "translateX(-100%)" },
  baseline: (left: number) => ({
    position: "absolute",
    top: axisHeight,
    left,
    right: 0,
    height: 1,
    backgroundColor: color.strokeDefault,
  }),
  grid: (left: number) => ({
    position: "absolute",
    top: axisHeight - 4,
    bottom: 0,
    left,
    width: 1,
    backgroundColor: color.strokeSubtle,
  }),
  links: {
    position: "absolute",
    top: 0,
    left: 0,
    overflow: "visible",
    pointerEvents: "none",
  },
  link: { stroke: color.strokeStrong, fill: color.strokeStrong },
  linkStrong: { stroke: color.textSecondary, fill: color.textSecondary },
  lanes: {
    position: "absolute",
    inset: 0,
    touchAction: "pan-y",
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTouchCallout: "none",
    WebkitTapHighlightColor: "transparent",
  },
  lane: (top: number, height: number) => ({
    position: "absolute",
    top,
    insetInline: 0,
    boxSizing: "border-box",
    height,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
  }),
  detail: {
    marginInlineStart: 6,
    fontSize: text.captionSize,
    color: color.textMuted,
  },
  selectable: { cursor: "pointer" },
  indent: (amount: number) => ({ paddingInlineStart: amount }),
  branch: {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    font: "inherit",
    color: color.textPrimary,
    verticalAlign: "top",
    padding: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    cursor: "pointer",
    maxWidth: "100%",
    height: "100%",
  },
  laneLabel: {
    boxSizing: "border-box",
    position: "absolute",
    top: lanePad,
    left: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: text.smallSize,
    color: color.textPrimary,
  },
  laneLabelBeside: (width: number) => ({
    width,
    height: barHeight,
    lineHeight: `${barHeight}px`,
  }),
  laneLabelAbove: (width: number) => ({
    left: edge,
    width,
    height: headHeight - 2,
    lineHeight: `${headHeight - 2}px`,
  }),
  bar: (left: number, top: number, width: number) => ({
    position: "absolute",
    top,
    left,
    boxSizing: "border-box",
    // One pixel apart from a bar that starts where it ends.
    width: Math.max(2, width - 1),
    height: barHeight,
    overflow: "hidden",
    borderRadius: 4,
    cursor: "crosshair",
    outline: "none",
  }),
  fill: (width: string) => ({
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    width,
    pointerEvents: "none",
  }),
  inside: {
    position: "absolute",
    inset: 0,
    paddingInline: labelPad,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: text.microSize,
    lineHeight: `${barHeight}px`,
    fontWeight: 500,
    pointerEvents: "none",
  },
  // The name again over the done part, in the color that reads on it.
  insideDone: (hidden: string) => ({
    clipPath: `inset(0 ${hidden} 0 0)`,
  }),
  outside: (top: number) => ({
    position: "absolute",
    top,
    whiteSpace: "nowrap",
    fontSize: text.microSize,
    lineHeight: `${barHeight}px`,
    color: color.textSecondary,
    pointerEvents: "none",
  }),
  outsideRight: (left: number) => ({ left }),
  outsideLeft: (right: number) => ({ right }),
  milestone: (x: number, top: number) => ({
    position: "absolute",
    top,
    left: x - barHeight / 2,
    display: "grid",
    placeItems: "center",
    width: barHeight,
    height: barHeight,
    borderRadius: radius.control,
    cursor: "crosshair",
    outline: "none",
  }),
  diamond: {
    width: 10,
    height: 10,
    borderRadius: 2,
    transform: "rotate(45deg)",
    pointerEvents: "none",
  },
  active: {
    outlineWidth: 1,
    outlineStyle: "solid",
    outlineColor: color.textPrimary,
    outlineOffset: 1,
  },
  ring: {
    outlineWidth: 2,
    outlineStyle: "solid",
    outlineColor: color.focus,
    outlineOffset: 1,
    zIndex: 1,
  },
  now: (left: number) => ({
    position: "absolute",
    top: axisHeight - 3,
    bottom: 0,
    left: left - 1,
    width: 2,
    backgroundColor: color.accentSolid,
    pointerEvents: "none",
    "::before": {
      content: "''",
      position: "absolute",
      top: -3,
      left: -3,
      width: 8,
      height: 8,
      borderRadius: radius.pill,
      backgroundColor: color.accentSolid,
    },
  }),
});

export interface LanePreviewProps {
  /** A short accessible summary. The preview has no interactive controls. */
  label: string;
  /** Finite numeric intervals, one row per item in input order. */
  items: ReadonlyArray<
    Pick<LaneChartItem, "id" | "tone"> & { start: number; end: number }
  >;
  /** Maximum rows. A highlighted item takes priority within its band. */
  maxRows?: number;
  highlightedId?: string;
  height?: number;
}

/** A timeline for a list row. Keep the full time extent even when sampling. */
export function LanePreview({
  label,
  items,
  maxRows = 6,
  highlightedId,
  height = 32,
}: LanePreviewProps) {
  const valid = items.filter(
    (item) =>
      Number.isFinite(item.start) &&
      Number.isFinite(item.end) &&
      item.end >= item.start,
  );
  const limit = Number.isSafeInteger(maxRows) && maxRows > 0 ? maxRows : 6;
  const count = Math.min(valid.length, limit);
  const low = valid.reduce((v, item) => Math.min(v, item.start), Infinity);
  const high = valid.reduce((v, item) => Math.max(v, item.end), -Infinity);
  const bands = new Map<number, (typeof valid)[number]>();
  const priority = (item: (typeof valid)[number]) =>
    item.id === highlightedId
      ? 3
      : item.tone === "danger"
        ? 2
        : item.tone === "warning"
          ? 1
          : 0;
  valid.forEach((item, index) => {
    const band = Math.floor((index * count) / valid.length);
    const kept = bands.get(band);
    if (
      !kept ||
      priority(item) > priority(kept) ||
      (priority(item) === priority(kept) &&
        item.end - item.start > kept.end - kept.start)
    ) {
      bands.set(band, item);
    }
  });
  return (
    <svg
      role="img"
      aria-label={label}
      width="100%"
      height={height}
      viewBox={"0 0 100 " + Math.max(1, count) * 4}
      preserveAspectRatio="none"
      {...stylex.props(s.preview)}
    >
      {[...bands].map(([band, item]) => {
        const left = Math.min(
          99,
          ((item.start - low) * 100) / (high - low || 1),
        );
        const width = Math.min(
          100 - left,
          Math.max(1, ((item.end - item.start) * 100) / (high - low || 1)),
        );
        const tone = item.tone;
        const fill =
          tone === "danger" || tone === "warning" || tone === "success"
            ? chartColor(tone)
            : chartColor(item.id === highlightedId ? 3 : 1);
        return (
          <rect
            key={item.id}
            x={left}
            y={band * 4}
            width={width}
            height={3}
            fill={fill}
            rx={1}
            data-highlighted={item.id === highlightedId ? "" : undefined}
            stroke={item.id === highlightedId ? color.textPrimary : undefined}
            strokeWidth={0.5}
          />
        );
      })}
    </svg>
  );
}
