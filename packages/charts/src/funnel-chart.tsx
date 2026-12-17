import { color, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { numberFormat, numberIn } from "./format.ts";
import type { Formatter } from "./format.ts";
import { ChartFrame } from "./frame.tsx";
import type { ChartBaseProps } from "./frame.tsx";
import { useMarks } from "./interaction.ts";
import { Readout } from "./readout.tsx";

/** A stage of a funnel: how many reached it. */
export interface FunnelStage {
  /** Names the stage in its row, the readout and the table. */
  label: string;
  /** How many reached the stage: zero or more. */
  value: number;
}

export interface FunnelChartProps extends ChartBaseProps {
  /** The stages in the order they are reached, the widest first. */
  stages: ReadonlyArray<FunnelStage>;
  /** How values are written. */
  format?: Formatter;
  /**
   * A BCP 47 tag for the shares it writes, and the values where `format`
   * is left out. Defaults to the runtime's.
   */
  locale?: string;
  /**
   * The readout while nothing is inspected. Defaults to the share of the
   * first stage that reached the last: "9.7% of Visited reached Paid".
   */
  idle?: ReactNode;
}

// A row is a line of text over its bar; rows keep their height at any
// width, so the plot's height follows from the number of stages.
const head = 18;
const thickness = 12;
const between = 4;
const row = head + between + thickness;
const gap = 10;

/** Shares keep a decimal: a funnel's last stages are often under 10%. */
const shareOptions: Intl.NumberFormatOptions = {
  style: "percent",
  maximumFractionDigits: 1,
};

/**
 * Stages that each keep part of the one before, such as visits, sign-ups
 * and purchases. Each stage is a bar from one shared zero, so lengths
 * compare directly; the part of the stage before that did not carry on is
 * drawn as a faint run past the bar's end. Each row writes its value and
 * the share kept from the stage before. The readout adds the share of the
 * first stage.
 */
export function FunnelChart({
  stages,
  locale,
  format = numberIn(locale),
  idle,
  state = "ready",
  summary,
  ...frame
}: FunnelChartProps) {
  const formatShare = numberFormat(shareOptions, locale);
  const share = (value: number, of: number) => formatShare(value / of);
  const rows = stages.filter((stage) => Number.isFinite(stage.value));
  const invalid = rows.some((stage) => stage.value < 0);
  const keys = rows.map((_, index) => String(index));
  const marks = useMarks({ keys });
  const largest = Math.max(0, ...rows.map((stage) => stage.value));
  const first = rows[0];
  const last = rows.at(-1);
  const resolved =
    state !== "ready"
      ? state
      : invalid
        ? "error"
        : largest === 0
          ? "empty"
          : "ready";
  const overall =
    first && last && rows.length > 1
      ? `${share(last.value, first.value)} of ${first.label} reached ${last.label}`
      : undefined;
  // What a stage kept of the one before, and of the first: "39% of Visited".
  const kept = (index: number) => {
    const stage = rows[index];
    const previous = rows[index - 1];
    if (!stage || !previous || !first) {
      return [];
    }
    return [
      `${share(stage.value, previous.value)} of ${previous.label}`,
      ...(index > 1
        ? [`${share(stage.value, first.value)} of ${first.label}`]
        : []),
    ];
  };
  const dropped = (index: number) => {
    const stage = rows[index];
    const previous = rows[index - 1];
    return stage && previous ? Math.max(0, previous.value - stage.value) : 0;
  };
  const activeIndex = marks.active === null ? -1 : Number(marks.active);
  const active = rows[activeIndex];
  return (
    <ChartFrame
      {...frame}
      state={resolved}
      height={Math.max(1, rows.length) * (row + gap) - gap}
      {...(invalid && state === "ready"
        ? { errorMessage: "Every stage must be a number of zero or more." }
        : {})}
      summary={
        summary ??
        `Funnel of ${rows.length} stages${first ? `, from ${format(first.value)} at ${first.label}` : ""}${last && rows.length > 1 ? ` to ${format(last.value)} at ${last.label}` : ""}.${overall ? ` ${overall}.` : ""}`
      }
      readout={
        active ? (
          <Readout
            value={format(active.value)}
            detail={[active.label, ...kept(activeIndex)].join(" · ")}
          />
        ) : (
          <Readout idle={idle ?? overall} />
        )
      }
      table={{
        columns: [
          { label: "Stage" },
          { label: "Value", numeric: true },
          { label: "From previous", numeric: true },
          { label: "From first", numeric: true },
          { label: "Dropped", numeric: true },
        ],
        rows: rows.map((stage, index) => {
          const previous = rows[index - 1];
          return {
            key: String(index),
            cells: [
              stage.label,
              format(stage.value),
              previous ? share(stage.value, previous.value) : "",
              previous && first ? share(stage.value, first.value) : "",
              previous ? format(dropped(index)) : "",
            ],
          };
        }),
      }}
    >
      {() => (
        <ul
          aria-label={typeof frame.title === "string" ? frame.title : "Stages"}
          {...marks.container}
          {...stylex.props(s.list)}
        >
          {rows.map((stage, index) => {
            const key = String(index);
            const previous = rows[index - 1];
            const reach = largest > 0 ? stage.value / largest : 0;
            const lost = largest > 0 ? dropped(index) / largest : 0;
            return (
              <li
                key={key}
                aria-label={[
                  `${stage.label}: ${format(stage.value)}`,
                  ...kept(index),
                  ...(previous ? [`${format(dropped(index))} dropped`] : []),
                ].join(", ")}
                {...marks.mark(key)}
                {...stylex.props(
                  s.row,
                  marks.active === key && s.active,
                  marks.ring === key && s.ring,
                )}
              >
                <span aria-hidden="true" {...stylex.props(s.head)}>
                  <span {...stylex.props(s.name)}>{stage.label}</span>
                  {previous && (
                    <span {...stylex.props(s.share)}>
                      {share(stage.value, previous.value)}
                    </span>
                  )}
                  <span {...stylex.props(s.value)}>{format(stage.value)}</span>
                </span>
                <span aria-hidden="true" {...stylex.props(s.track)}>
                  {lost > 0 && (
                    <span
                      {...stylex.props(
                        s.bar(
                          `${(reach + lost) * 100}%`,
                          color.surfaceSelected,
                        ),
                      )}
                    />
                  )}
                  <span
                    {...stylex.props(s.bar(`${reach * 100}%`, color.data1))}
                  />
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </ChartFrame>
  );
}

const s = stylex.create({
  list: {
    display: "flex",
    flexDirection: "column",
    gap,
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
  row: {
    display: "flex",
    flexDirection: "column",
    gap: between,
    flexShrink: 0,
    height: row,
    minWidth: 0,
    borderRadius: 2,
    cursor: "default",
    outline: "none",
  },
  // The hover tint reaches past the row without moving it.
  active: {
    backgroundColor: color.surfaceHover,
    boxShadow: `0 0 0 4px ${color.surfaceHover}`,
  },
  ring: {
    outlineStyle: "solid",
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: 4,
  },
  head: {
    display: "flex",
    alignItems: "baseline",
    gap: 8,
    height: head,
    minWidth: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    whiteSpace: "nowrap",
  },
  name: {
    flexGrow: 1,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    color: color.textPrimary,
  },
  share: {
    flexShrink: 0,
    fontSize: text.captionSize,
    color: color.textMuted,
  },
  value: { flexShrink: 0, fontWeight: 500, color: color.textPrimary },
  track: {
    position: "relative",
    display: "block",
    height: thickness,
  },
  // The stage's bar, over the length of the stage before in the selected
  // surface: what runs past the bar's end is what did not carry on.
  bar: (width: string, fill: string) => ({
    position: "absolute",
    insetBlock: 0,
    insetInlineStart: 0,
    width,
    borderRadius: 3,
    backgroundColor: fill,
  }),
});
