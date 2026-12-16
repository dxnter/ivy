"use client";

import * as stylex from "@stylexjs/stylex";
import { useId } from "react";
import type { ReactNode } from "react";

import { Button } from "./button.tsx";
import { focus } from "./focus.ts";
import { iconCheck, iconMinus, iconX } from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import { useRenderLink } from "./link.tsx";
import type { RenderLink } from "./link.tsx";
import { media } from "./media.stylex.ts";
import { motion, color, radius, text } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

/**
 * Where a stage stands. `error` needs fixing before going on; `warning`
 * was finished with something to look at; `skipped` was passed over.
 */
export type StageStatus =
  | "complete"
  | "current"
  | "upcoming"
  | "error"
  | "warning"
  | "skipped";

export interface Stage {
  id: string;
  label: ReactNode;
  /** A short line under the label, such as a date or who did it. */
  description?: ReactNode;
  /** Overrides the status worked out from `current`. */
  status?: StageStatus;
  /** Makes the stage a link, when it can be gone back to. */
  href?: string;
  /** Holds the stage back from being chosen, whatever its status. */
  disabled?: boolean;
  /**
   * Shown while the stage is current, such as the form for that stage:
   * under the stage in a vertical stepper, and below the whole stepper in
   * a horizontal one.
   */
  content?: ReactNode;
  /**
   * What was chosen at the stage, in one line, such as "Team, 12 seats".
   * Shown in place of `description` once the stage is done: complete,
   * finished with a warning, or skipped.
   */
  summary?: ReactNode;
}

export interface StageStepperProps {
  stages: ReadonlyArray<Stage>;
  /**
   * The id of the stage under way. Stages before it are complete and
   * stages after it upcoming, unless a stage sets its own `status`.
   */
  current?: string;
  /** @default "horizontal" */
  orientation?: "horizontal" | "vertical";
  /**
   * A horizontal stepper turns into one line, "Stage 3 of 5: Review" over
   * a segmented bar, in a container narrower than 480px. `never` keeps
   * every stage; `always` shows the one line at any width.
   * @default "auto"
   */
  collapse?: "auto" | "never" | "always";
  /** @default "md" */
  size?: "sm" | "md";
  /**
   * Makes the stages a person can go back to into buttons: complete ones,
   * the current one and ones with an error or a warning. With `linear`
   * off, upcoming ones too.
   */
  onStageSelect?: (id: string) => void;
  /**
   * Puts an Edit button on each stage that is done, to return to it and
   * change what was chosen. A `disabled` stage gets none.
   */
  onStageEdit?: (id: string) => void;
  /**
   * The Edit button's text. Its accessible name adds the stage's label,
   * "Edit Choose a plan".
   * @default "Edit"
   */
  editLabel?: string;
  /**
   * Upcoming stages cannot be chosen.
   * @default true
   */
  linear?: boolean;
  renderLink?: RenderLink;
  /**
   * Names the stepper.
   * @default "Progress"
   */
  label?: string;
  /** Read after each stage's label, so status is not carried by color. */
  statusLabels?: Partial<Record<StageStatus, string>>;
  /** The collapsed line. Defaults to "Stage 3 of 5". */
  stageOf?: (index: number, total: number) => string;
  xstyle?: stylex.StyleXStyles;
}

const defaultStatusLabels: Record<StageStatus, string> = {
  complete: "completed",
  current: "current",
  upcoming: "not started",
  error: "has an error",
  warning: "needs attention",
  skipped: "skipped",
};

/** Each stage's status, from `current` and any the stages set themselves. */
export function stageStatuses(
  stages: ReadonlyArray<Stage>,
  current: string | undefined,
): Array<StageStatus> {
  const at = stages.findIndex((stage) => stage.id === current);
  return stages.map((stage, index) => {
    if (stage.status !== undefined) {
      return stage.status;
    }
    if (at === -1) {
      return "upcoming";
    }
    if (index < at) {
      return "complete";
    }
    return index === at ? "current" : "upcoming";
  });
}

/**
 * Where a piece of work is in a fixed sequence of stages, such as an
 * order from placed to delivered or a setup from account to launch. Each
 * stage says in words whether it is done, under way, not started or in
 * trouble, and the one under way is marked as the current step.
 */
export function StageStepper({
  stages,
  current,
  orientation = "horizontal",
  collapse = "auto",
  size = "md",
  onStageSelect,
  onStageEdit,
  editLabel = "Edit",
  linear = true,
  renderLink: ownRenderLink,
  label = "Progress",
  statusLabels,
  stageOf = (index, total) => `Stage ${index} of ${total}`,
  xstyle,
}: StageStepperProps) {
  const renderLink = useRenderLink(ownRenderLink);
  const id = useId();
  const statuses = stageStatuses(stages, current);
  const words = { ...defaultStatusLabels, ...statusLabels };
  const vertical = orientation === "vertical";
  const currentIndex = Math.max(0, statuses.indexOf("current"));
  const currentStage = stages[currentIndex];
  const done = statuses.filter(isDone).length;
  const currentContent = stages[statuses.indexOf("current")]?.content;

  const marker = (status: StageStatus, index: number, pressable: boolean) => (
    <span
      aria-hidden="true"
      {...stylex.props(
        s.marker,
        markerSizes[size],
        markers[status],
        pressable && s.markerPressable,
      )}
    >
      {status === "complete" ? (
        <Icon
          icon={iconCheck}
          size={size === "sm" ? "xs" : "sm"}
          weight="bold"
        />
      ) : status === "error" ? (
        <Icon icon={iconX} size={size === "sm" ? "xs" : "sm"} weight="bold" />
      ) : status === "skipped" ? (
        <Icon icon={iconMinus} size={size === "sm" ? "xs" : "sm"} />
      ) : status === "warning" ? (
        "!"
      ) : (
        index + 1
      )}
    </span>
  );

  const selectable = (stage: Stage, status: StageStatus) =>
    !stage.disabled &&
    (stage.href !== undefined || onStageSelect !== undefined) &&
    (status !== "upcoming" || !linear);

  return (
    <nav
      aria-label={label}
      {...stylex.props(s.root, collapse !== "never" && s.container, xstyle)}
    >
      <ol
        {...stylex.props(
          s.list,
          vertical ? s.vertical : s.horizontal,
          !vertical && collapse === "auto" && s.wideOnly,
          !vertical && collapse === "always" && s.gone,
          !vertical && onStageEdit !== undefined && s.horizontalEditable,
        )}
      >
        {stages.map((stage, index) => {
          const status = statuses[index] ?? "upcoming";
          const last = index === stages.length - 1;
          const next = statuses[index + 1];
          const pressable = selectable(stage, status);
          const finished = isDone(status);
          const note =
            finished && stage.summary != null
              ? stage.summary
              : stage.description;
          const editable =
            finished && onStageEdit !== undefined && !stage.disabled;
          const content = (
            <>
              {marker(status, index, pressable)}
              <span
                {...stylex.props(
                  s.text,
                  vertical ? s.textVertical : s.textHorizontal,
                )}
              >
                <span
                  {...stylex.props(
                    s.label,
                    labelSizes[size],
                    status === "current" && s.labelCurrent,
                    status === "upcoming" && s.labelUpcoming,
                    status === "error" && s.labelError,
                    pressable && s.labelPressable,
                  )}
                >
                  {editable ? (
                    <span id={`${id}-${index}-label`}>{stage.label}</span>
                  ) : (
                    stage.label
                  )}
                  <span {...stylex.props(visuallyHidden.text)}>
                    , {words[status]}
                  </span>
                </span>
                {note != null && (
                  <span {...stylex.props(s.description)}>{note}</span>
                )}
              </span>
            </>
          );
          const look = stylex.props(
            s.stage,
            vertical ? s.stageVertical : s.stageHorizontal,
          );
          // A pressable stage marks hover on its marker and label, never with
          // a fill: a fill would cover the connector and crowd the text.
          const pressLook = stylex.props(
            stylex.defaultMarker(),
            s.stage,
            vertical ? s.stageVertical : s.stageHorizontal,
            s.pressable,
            focus.ring,
          );
          let body: ReactNode;
          if (selectable(stage, status) && stage.href !== undefined) {
            body = renderLink({
              href: stage.href,
              onClick: () => onStageSelect?.(stage.id),
              ...(status === "current"
                ? { "aria-current": "step" as const }
                : {}),
              ...pressLook,
              children: content,
            });
          } else if (selectable(stage, status)) {
            body = (
              <button
                type="button"
                onClick={() => onStageSelect?.(stage.id)}
                {...(status === "current"
                  ? { "aria-current": "step" as const }
                  : {})}
                {...pressLook}
              >
                {content}
              </button>
            );
          } else {
            body = <span {...look}>{content}</span>;
          }
          // The Edit button sits beside the stage, never inside it: the stage
          // can be a button or link of its own.
          const edit = editable && (
            <Button
              size="sm"
              variant="ghost"
              id={`${id}-${index}-edit`}
              aria-labelledby={`${id}-${index}-edit ${id}-${index}-label`}
              onClick={() => onStageEdit?.(stage.id)}
            >
              {editLabel}
            </Button>
          );
          return (
            <li
              key={stage.id}
              {...(status === "current" && !selectable(stage, status)
                ? { "aria-current": "step" as const }
                : {})}
              {...stylex.props(
                s.item,
                vertical ? s.itemVertical : s.itemHorizontal,
                !vertical && onStageEdit !== undefined && s.itemEditable,
                vertical && !last && s.itemGap,
              )}
            >
              {!last && (
                <span
                  aria-hidden="true"
                  {...stylex.props(
                    s.connector,
                    vertical
                      ? s.connectorVertical(size)
                      : s.connectorHorizontal(size),
                    finished && next !== undefined && s.connectorDone,
                  )}
                />
              )}
              {edit && vertical ? (
                <div {...stylex.props(s.row)}>
                  {body}
                  <span {...stylex.props(s.editVertical, editBoxes[size])}>
                    {edit}
                  </span>
                </div>
              ) : (
                body
              )}
              {edit && !vertical && (
                <div {...stylex.props(s.editHorizontal)}>{edit}</div>
              )}
              {vertical && status === "current" && stage.content != null && (
                <div {...stylex.props(s.content(size))}>{stage.content}</div>
              )}
            </li>
          );
        })}
      </ol>
      {!vertical && collapse !== "never" && currentStage !== undefined && (
        <div {...stylex.props(s.compact, collapse === "auto" && s.narrowOnly)}>
          <p {...stylex.props(s.compactText)}>
            <span {...stylex.props(s.compactOf)}>
              {stageOf(currentIndex + 1, stages.length)}
            </span>
            <span {...stylex.props(s.compactLabel)}>
              {currentStage.label}
              <span {...stylex.props(visuallyHidden.text)}>
                , {words[statuses[currentIndex] ?? "current"]}
              </span>
            </span>
          </p>
          <span aria-hidden="true" {...stylex.props(s.segments)}>
            {statuses.map((status, index) => (
              <span
                key={stages[index]?.id}
                {...stylex.props(s.segment, segmentFills[status])}
              />
            ))}
          </span>
          <span {...stylex.props(visuallyHidden.text)}>
            {done} of {stages.length} done
          </span>
        </div>
      )}
      {!vertical && currentContent != null && (
        <div {...stylex.props(s.contentHorizontal)}>{currentContent}</div>
      )}
    </nav>
  );
}

/** Complete, finished with a warning, or skipped: past and counted as done. */
function isDone(status: StageStatus): boolean {
  return status === "complete" || status === "warning" || status === "skipped";
}

const narrow = "@container ivy-stepper (max-width: 479px)";

const s = stylex.create({
  // As wide as its container: the container query reads this width.
  root: { width: "100%", minWidth: 0 },
  container: { containerType: "inline-size", containerName: "ivy-stepper" },
  list: { margin: 0, padding: 0, listStyle: "none" },
  horizontal: { display: "flex", alignItems: "flex-start" },
  vertical: { display: "flex", flexDirection: "column" },
  wideOnly: { display: { default: "flex", [narrow]: "none" } },
  narrowOnly: { display: { default: "none", [narrow]: "flex" } },
  gone: { display: "none" },
  item: { position: "relative", minWidth: 0 },
  itemHorizontal: { flexGrow: 1, flexBasis: 0 },
  itemVertical: {},
  // The space down to the next stage, outside the pressable area.
  itemGap: { paddingBottom: 24 },
  stage: {
    position: "relative",
    display: "flex",
    gap: 8,
    minWidth: 0,
    padding: 4,
    margin: -4,
    borderWidth: 0,
    borderRadius: radius.control,
    backgroundColor: "transparent",
    color: "inherit",
    fontFamily: "inherit",
    textAlign: "inherit",
    textDecoration: "none",
  },
  stageHorizontal: {
    flexDirection: "column",
    alignItems: "center",
    textAlign: "center",
    boxSizing: "border-box",
    width: "100%",
    marginInline: 0,
    paddingInline: 4,
  },
  // As wide as its marker and text, so the focus ring hugs them.
  stageVertical: {
    flexDirection: "row",
    alignItems: "flex-start",
    width: "fit-content",
    maxWidth: "100%",
  },
  pressable: {
    cursor: "pointer",
    WebkitTapHighlightColor: "transparent",
    touchAction: "manipulation",
  },
  markerPressable: {
    boxShadow: {
      default: `0 0 0 0 ${color.surfaceSelected}`,
      [stylex.when.ancestor(":hover")]: {
        default: null,
        [media.hover]: `0 0 0 4px ${color.surfaceSelected}`,
      },
      [stylex.when.ancestor(":active")]: `0 0 0 4px ${color.surfaceSelected}`,
    },
    transitionProperty: "box-shadow",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
  },
  labelPressable: {
    textDecorationLine: {
      default: "none",
      [stylex.when.ancestor(":hover")]: {
        default: null,
        [media.hover]: "underline",
      },
    },
    textDecorationThickness: 1,
    textUnderlineOffset: 3,
  },
  marker: {
    position: "relative",
    zIndex: 1,
    boxSizing: "border-box",
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderStyle: "solid",
    fontWeight: 600,
    fontVariantNumeric: "tabular-nums",
  },
  text: { display: "flex", flexDirection: "column", gap: 2, minWidth: 0 },
  textHorizontal: { alignItems: "center", paddingInline: 4 },
  textVertical: { paddingTop: 2 },
  label: {
    fontWeight: 500,
    color: color.textPrimary,
    overflowWrap: "anywhere",
  },
  labelCurrent: { fontWeight: 600 },
  labelUpcoming: { color: color.textSecondary, fontWeight: 400 },
  labelError: { color: color.dangerText },
  description: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
  // A line from this stage's marker to the next one's, behind both.
  connector: {
    position: "absolute",
    backgroundColor: color.strokeDefault,
  },
  connectorDone: { backgroundColor: color.accentSolid },
  connectorHorizontal: (size: "sm" | "md") => ({
    height: 2,
    top: size === "sm" ? 9 : 13,
    insetInlineStart: `calc(50% + ${size === "sm" ? 14 : 18}px)`,
    insetInlineEnd: `calc(-50% + ${size === "sm" ? 14 : 18}px)`,
    borderRadius: 1,
  }),
  connectorVertical: (size: "sm" | "md") => ({
    width: 2,
    insetInlineStart: size === "sm" ? 9 : 13,
    top: size === "sm" ? 24 : 32,
    bottom: 4,
    borderRadius: 1,
  }),
  content: (size: "sm" | "md") => ({
    paddingInlineStart: size === "sm" ? 28 : 36,
    paddingTop: 8,
  }),
  contentHorizontal: { paddingTop: 24 },
  // A stage and its Edit button, the button at the far end.
  row: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  // As tall as the marker, so the button centers on it whatever its height.
  editVertical: { display: "flex", alignItems: "center", flexShrink: 0 },
  // Edit buttons in a row, however many lines each stage's text takes.
  horizontalEditable: { alignItems: "stretch" },
  itemEditable: { display: "flex", flexDirection: "column" },
  editHorizontal: {
    display: "flex",
    justifyContent: "center",
    marginTop: "auto",
    paddingTop: 4,
  },
  compact: { flexDirection: "column", gap: 8 },
  compactText: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "baseline",
    columnGap: 8,
    margin: 0,
  },
  compactOf: {
    fontSize: text.smallSize,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
  compactLabel: { fontWeight: 600, color: color.textPrimary },
  segments: { display: "flex", gap: 4 },
  segment: { flexGrow: 1, height: 4, borderRadius: radius.pill },
});

const markerSizes = stylex.create({
  sm: { width: 20, height: 20, fontSize: text.captionSize },
  md: { width: 28, height: 28, fontSize: text.smallSize },
});

const editBoxes = stylex.create({
  sm: { height: 20 },
  md: { height: 28 },
});

const labelSizes = stylex.create({
  sm: { fontSize: text.smallSize, lineHeight: text.smallLeading },
  md: { fontSize: text.bodySize, lineHeight: text.bodyLeading },
});

const markers = stylex.create({
  complete: {
    backgroundColor: color.accentSolid,
    borderColor: color.accentSolid,
    color: color.accentOnSolid,
  },
  current: {
    backgroundColor: color.surfaceCanvas,
    borderColor: color.accentSolid,
    color: color.accentText,
    boxShadow: `0 0 0 3px ${color.accentSubtle}`,
  },
  upcoming: {
    backgroundColor: color.surfaceCanvas,
    borderColor: color.strokeStrong,
    color: color.textSecondary,
  },
  error: {
    backgroundColor: color.dangerSolid,
    borderColor: color.dangerSolid,
    color: color.dangerOnSolid,
  },
  warning: {
    backgroundColor: color.warningSolid,
    borderColor: color.warningSolid,
    color: color.warningOnSolid,
  },
  skipped: {
    backgroundColor: color.surfaceCanvas,
    borderColor: color.strokeStrong,
    borderStyle: "dashed",
    color: color.textMuted,
  },
});

const segmentFills = stylex.create({
  complete: { backgroundColor: color.accentSolid },
  current: {
    backgroundColor: `color-mix(in oklab, ${color.accentSolid} 45%, ${color.surfaceSelected})`,
  },
  upcoming: { backgroundColor: color.surfaceSelected },
  error: { backgroundColor: color.dangerSolid },
  warning: { backgroundColor: color.warningSolid },
  skipped: { backgroundColor: color.strokeStrong },
});
