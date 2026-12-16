import * as stylex from "@stylexjs/stylex";
import { isValidElement, useId } from "react";
import type { ReactNode } from "react";

import { Avatar } from "./avatar.tsx";
import { Badge } from "./badge.tsx";
import { renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { Skeleton } from "./skeleton.tsx";
import { color, radius, text } from "./tokens.stylex.ts";
import { outline, subtle } from "./tone.ts";
import type { Tone } from "./tone.ts";

/** Who did something on an EventTimeline. */
export interface TimelineActor {
  name: string;
  /** Their photo. Without one their avatar shows their initials. */
  src?: string | null;
}

/** One thing that happened, or that waits, on an EventTimeline. */
export interface TimelineEvent {
  /** A stable key, unique within the timeline. */
  key: string;
  /** Make the row a button. A trailing action stays independent. */
  onPress?: () => void;
  /** Preview this event on pointer hover or keyboard focus. */
  onInspect?: (active: boolean) => void;
  /** Indicates whether this event's details are selected. */
  selected?: boolean;
  /**
   * What happened, in one line: "Released 1.4.2". With an `actor`, what
   * they did, with what it was done to in `TimelineObject`s: "moved
   * ATL-12 to Done".
   */
  title: ReactNode;
  /**
   * Who did it. Their avatar takes the mark's place and their name starts
   * the row, before `title`.
   */
  actor?: TimelineActor;
  /** Quoted under the row, such as the text of a comment. */
  quote?: ReactNode;
  /**
   * Marks the event as a saved version, such as "Version 4", in a tag
   * before the title. Put a Restore button in `action`.
   */
  version?: ReactNode;
  /** A line of detail under the title: who, how it went, what to do. */
  description?: ReactNode;
  /**
   * The event's mark: an icon from the set, drawn in the tone, or an
   * element such as a brand's 14px image, which keeps its own colors inside
   * a ring in the tone. Without one the mark is a dot in the tone.
   */
  icon?: IconSlot;
  /**
   * How it went.
   * @default "neutral"
   */
  tone?: Tone;
  /** When it happened, at the end of the row: a time, or "2 h ago". */
  time?: ReactNode;
  /** A control in place of the time, such as a button that opens it. */
  action?: ReactNode;
}

/** A run of events under one heading: a day, or what is waiting. */
export interface TimelineGroup {
  /** A stable key; defaults to the label when it is a string. */
  key?: string;
  /** The group's heading: "Today", "Yesterday", "Waiting". */
  label: ReactNode;
  events: ReadonlyArray<TimelineEvent>;
}

export interface EventTimelineProps {
  /** The groups in order, newest first; each one's events in order too. */
  groups: ReadonlyArray<TimelineGroup>;
  /** The list's accessible name, such as "Activity". */
  label?: string;
  /**
   * The level of each group's heading: 3 sits under a card's title.
   * @default 3
   */
  headingLevel?: 2 | 3 | 4;
  /**
   * Draws placeholder rows, this many or three, holding the room the events
   * will take while they load.
   */
  loading?: boolean | number;
  /** Shown in place of the list when no group has an event. */
  empty?: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

export interface TimelineObjectProps {
  children: ReactNode;
}

/**
 * What an actor's action was done to, such as an issue or a status, set
 * apart from the action's words in an EventTimeline's title.
 */
export function TimelineObject({ children }: TimelineObjectProps) {
  return <strong {...stylex.props(s.object)}>{children}</strong>;
}

/**
 * What happened, newest first, grouped by day or by kind: each event a mark
 * in its tone, a title and a line of detail, and its time or a control at
 * the end. A rail joins a group's marks into one line of time. For changes
 * to one record over time; a log a person searches is a Table.
 */
export function EventTimeline({
  groups,
  label,
  headingLevel = 3,
  loading = false,
  empty,
  xstyle,
}: EventTimelineProps) {
  const id = useId();
  const inset = groups.some((group) =>
    group.events.some((event) => event.onPress),
  );
  const Heading = `h${headingLevel}` as const;
  if (loading !== false) {
    const rows = typeof loading === "number" ? loading : 3;
    return (
      <ol
        aria-busy="true"
        aria-label={label ? `Loading ${label.toLowerCase()}` : "Loading"}
        {...stylex.props(s.events, xstyle)}
      >
        {Array.from({ length: rows }, (_, index) => (
          <li key={index} aria-hidden="true" {...stylex.props(s.event)}>
            <Skeleton shape="circle" width={28} height={28} />
            <span {...stylex.props(s.text)}>
              <Skeleton width="60%" height={12} xstyle={s.titleSkeleton} />
              <Skeleton width="40%" height={10} xstyle={s.lineSkeleton} />
            </span>
            <Skeleton width={48} height={10} xstyle={s.lineSkeleton} />
          </li>
        ))}
      </ol>
    );
  }
  const shown = groups.filter((group) => group.events.length > 0);
  if (shown.length === 0) {
    return <>{empty ?? null}</>;
  }
  return (
    <ol aria-label={label} {...stylex.props(s.groups, xstyle)}>
      {shown.map((group, index) => {
        const heading = `${id}-${index}`;
        return (
          <li
            key={
              group.key ??
              (typeof group.label === "string" ? group.label : index)
            }
            {...stylex.props(s.group)}
          >
            <Heading id={heading} {...stylex.props(s.heading)}>
              {group.label}
            </Heading>
            <ol aria-labelledby={heading} {...stylex.props(s.events)}>
              {group.events.map((event, at) => {
                const tone = event.tone ?? "neutral";
                const brand = isValidElement(event.icon);
                const { actor } = event;
                const titleId = heading + "-" + at;
                const title = (
                  <span
                    id={titleId}
                    {...stylex.props(
                      s.title,
                      actor !== undefined && s.titleWithActor,
                    )}
                  >
                    {actor !== undefined && (
                      <>
                        <span {...stylex.props(s.actor)}>
                          {actor.name}
                        </span>{" "}
                      </>
                    )}
                    {event.title}
                  </span>
                );
                return (
                  <li
                    key={event.key}
                    {...stylex.props(
                      s.event,
                      inset && s.inset,
                      event.onPress && s.interactive,
                      event.selected && s.selected,
                    )}
                  >
                    {event.onPress && (
                      <button
                        type="button"
                        aria-labelledby={titleId}
                        aria-pressed={event.selected}
                        onClick={event.onPress}
                        onFocus={() => event.onInspect?.(true)}
                        onBlur={() => event.onInspect?.(false)}
                        onPointerEnter={(e) => {
                          if (e.pointerType !== "touch") {
                            event.onInspect?.(true);
                          }
                        }}
                        onPointerLeave={(e) => {
                          if (e.pointerType !== "touch") {
                            event.onInspect?.(false);
                          }
                        }}
                        {...stylex.props(s.button)}
                      />
                    )}
                    {at < group.events.length - 1 && (
                      <span
                        aria-hidden="true"
                        {...stylex.props(s.rail, inset && s.insetRail)}
                      />
                    )}
                    {actor === undefined ? (
                      <span
                        aria-hidden="true"
                        {...stylex.props(
                          s.mark,
                          brand ? [outline[tone], s.brand] : subtle[tone],
                        )}
                      >
                        {event.icon === undefined ? (
                          <span {...stylex.props(s.dot)} />
                        ) : (
                          renderIcon(event.icon, "sm")
                        )}
                      </span>
                    ) : (
                      // The name follows in the row, so the avatar is not
                      // read as well.
                      <Avatar
                        name={actor.name}
                        {...(actor.src === undefined ? {} : { src: actor.src })}
                        size={28}
                        decorative
                      />
                    )}
                    <span {...stylex.props(s.text)}>
                      {event.version == null ? (
                        title
                      ) : (
                        <span {...stylex.props(s.versionRow)}>
                          <Badge size="sm" variant="outline">
                            {event.version}
                          </Badge>
                          {title}
                        </span>
                      )}
                      {event.description != null && (
                        <span {...stylex.props(s.description)}>
                          {event.description}
                        </span>
                      )}
                    </span>
                    {event.action != null ? (
                      <span {...stylex.props(s.action)}>{event.action}</span>
                    ) : event.time != null ? (
                      <span {...stylex.props(s.time)}>{event.time}</span>
                    ) : null}
                    {event.quote != null && (
                      <blockquote {...stylex.props(s.quote)}>
                        {event.quote}
                      </blockquote>
                    )}
                  </li>
                );
              })}
            </ol>
          </li>
        );
      })}
    </ol>
  );
}

const s = stylex.create({
  groups: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    display: "flex",
    flexDirection: "column",
    gap: 16,
    minWidth: 0,
  },
  group: { display: "flex", flexDirection: "column", gap: 4, minWidth: 0 },
  heading: {
    margin: 0,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
  },
  events: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
  },
  inset: { paddingInline: 12 },
  insetRail: { insetInlineStart: 25 },
  interactive: {
    borderRadius: radius.control,
    backgroundColor: {
      default: null,
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
  },
  selected: {
    backgroundColor: {
      default: color.surfaceSelected,
      ":hover": { default: null, [media.hover]: color.surfaceSelected },
    },
  },
  button: {
    position: "absolute",
    inset: 0,
    zIndex: 1,
    margin: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    cursor: "pointer",
    borderRadius: radius.control,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineOffset: -2,
    outlineColor: color.focus,
  },
  event: {
    position: "relative",
    display: "grid",
    gridTemplateColumns: "28px minmax(0, 1fr) auto",
    alignItems: "start",
    columnGap: 12,
    paddingBlock: 8,
  },
  // From under one mark to the top of the next, through the row's padding.
  rail: {
    position: "absolute",
    insetInlineStart: 13,
    top: 40,
    bottom: -4,
    width: 2,
    borderRadius: 1,
    backgroundColor: color.strokeSubtle,
  },
  mark: {
    boxSizing: "border-box",
    position: "relative",
    display: "grid",
    placeItems: "center",
    width: 28,
    height: 28,
    borderRadius: "50%",
    borderWidth: 1,
    borderStyle: "solid",
    overflow: "hidden",
  },
  // A brand's image keeps its colors on the raised surface, ringed in the
  // tone.
  brand: { backgroundColor: color.surfaceRaised },
  dot: {
    width: 8,
    height: 8,
    borderRadius: "50%",
    backgroundColor: "currentColor",
  },
  text: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    minWidth: 0,
    paddingTop: 2,
  },
  title: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    fontWeight: 500,
    color: color.textPrimary,
  },
  // With an actor the title is a sentence, "Rosa Diaz moved ATL-12 to
  // Done", which wraps rather than losing its end: the name and the objects
  // in the primary text, the action's words quieter.
  titleWithActor: {
    whiteSpace: "normal",
    overflowWrap: "anywhere",
    fontWeight: 400,
    color: color.textSecondary,
  },
  actor: { fontWeight: 500, color: color.textPrimary },
  object: { fontWeight: 500, color: color.textPrimary },
  versionRow: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    minWidth: 0,
  },
  // Under the text and the time, clear of the mark's column.
  quote: {
    gridColumn: "2 / -1",
    marginBlock: 0,
    marginTop: 6,
    marginInline: 0,
    paddingBlock: 8,
    paddingInline: 12,
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    backgroundColor: color.surfaceSunken,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textPrimary,
    overflowWrap: "anywhere",
  },
  description: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
    overflowWrap: "anywhere",
  },
  time: {
    paddingTop: 4,
    whiteSpace: "nowrap",
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
  action: { marginBlock: -2, position: "relative", zIndex: 2 },
  titleSkeleton: { marginBlock: 4 },
  lineSkeleton: { marginBlock: 3 },
});
