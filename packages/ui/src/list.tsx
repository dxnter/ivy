"use client";

import * as stylex from "@stylexjs/stylex";
import { createContext, useContext, useState } from "react";
import type { ComponentProps, ReactNode, Ref } from "react";

import { iconChevronRight } from "./icon-set.ts";
import { Icon, IconTile } from "./icon.tsx";
import type { IconDefinition } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { color, text } from "./tokens.stylex.ts";

export interface ListProps extends Omit<
  ComponentProps<"ul">,
  "className" | "style"
> {
  xstyle?: stylex.StyleXStyles;
  /** `ListRow`s. */
  children: ReactNode;
}

/**
 * A list of records a person owns and acts on, such as their devices, keys
 * or members: one `ListRow` each, divided by hairlines. Name it with
 * `aria-label` or `aria-labelledby`. Its rows lay themselves out by the
 * list's own width, not the screen's, so a list in a narrow column wraps as
 * it would on a phone.
 */
export function List({ xstyle, children, ...props }: ListProps) {
  return (
    <ul {...props} {...stylex.props(s.list, xstyle)}>
      {children}
    </ul>
  );
}

/**
 * What a row takes from the SortableList it sits in: the node the list
 * measures and moves, and how the row is drawn while it moves.
 */
export interface RowDrag {
  ref: Ref<HTMLLIElement>;
  xstyle: stylex.StyleXStyles;
}

export const RowDragContext = createContext<RowDrag | null>(null);

export interface ListRowProps {
  /** An icon, drawn on a tile: what kind of thing the row is. */
  icon?: IconDefinition;
  /** Anything else at the start, such as an Avatar. Used when `icon` is not. */
  leading?: ReactNode;
  title: ReactNode;
  /** Short labels after the title: "This device", "Invited". */
  badges?: ReactNode;
  /** One line under the title; it wraps on a narrow list. */
  description?: ReactNode;
  /**
   * Quiet text at the end, such as when it was last used. On a narrow list
   * it moves under the description rather than crowd the title.
   */
  meta?: ReactNode;
  /** Controls at the end: an IconButton, a Menu. */
  actions?: ReactNode;
  /**
   * Makes the whole row a button that opens the record, such as its details
   * in a sheet, with a chevron at the end. Its `actions` stay their own
   * buttons above it.
   */
  onPress?: () => void;
  /**
   * Names the row's button, when the title alone does not say enough. It
   * holds the title and badges as they read, in their order, so someone who
   * speaks what they see reaches the button (WCAG 2.5.3).
   */
  pressLabel?: string;
  /**
   * Marks the row as the one open beside the list, as in a SplitView: it
   * stays tinted, and its button says it is current.
   */
  current?: boolean;
  xstyle?: stylex.StyleXStyles;
}

/**
 * One record in a `List`: an icon or avatar, a title with its badges, a line
 * of detail, quiet meta and the record's actions. With `onPress` the whole
 * row answers a tap, as a phone's settings rows do, while its own buttons
 * keep theirs. Every target is 44px tall on a touch screen.
 */
export function ListRow({
  icon,
  leading,
  title,
  badges,
  description,
  meta,
  actions,
  onPress,
  pressLabel,
  current = false,
  xstyle,
}: ListRowProps) {
  // The row draws the ring for its button, which is only as big as the
  // title but answers across the row.
  const [ring, setRing] = useState(false);
  const drag = useContext(RowDragContext);
  const pressable = onPress !== undefined;
  const heading = (
    <span {...stylex.props(s.titleLine)}>
      <span
        {...stylex.props(
          typeof title === "string" || typeof title === "number"
            ? s.title
            : s.titleElement,
        )}
      >
        {title}
      </span>
      {/* Drawn as nothing between the flex items, a space keeps the title's
          last word apart from the first badge's in the button's text, which
          its name is checked against. */}
      {badges != null && " "}
      {badges != null && <span {...stylex.props(s.badges)}>{badges}</span>}
    </span>
  );
  const start = icon ?? leading;
  return (
    <li
      ref={drag?.ref}
      {...stylex.props(
        s.row,
        start == null && s.noLead,
        pressable && s.pressable,
        current && s.current,
        ring && s.ring,
        xstyle,
        drag?.xstyle,
      )}
    >
      {start != null && (
        <span {...stylex.props(s.lead)}>
          {icon !== undefined ? <IconTile icon={icon} size="lg" /> : leading}
        </span>
      )}
      <span {...stylex.props(s.main)}>
        {pressable ? (
          <button
            type="button"
            onClick={onPress}
            {...(pressLabel === undefined ? {} : { "aria-label": pressLabel })}
            {...(current ? { "aria-current": "true" as const } : {})}
            onFocus={(event) =>
              setRing(event.currentTarget.matches(":focus-visible"))
            }
            onBlur={() => setRing(false)}
            {...stylex.props(s.button)}
          >
            {heading}
          </button>
        ) : (
          heading
        )}
        {description != null && (
          <span {...stylex.props(s.description)}>{description}</span>
        )}
      </span>
      {meta != null && <span {...stylex.props(s.meta)}>{meta}</span>}
      {(actions != null || pressable) && (
        <span {...stylex.props(s.end)}>
          {actions}
          {pressable && (
            <span {...stylex.props(s.chevron)}>
              <Icon icon={iconChevronRight} />
            </span>
          )}
        </span>
      )}
    </li>
  );
}

const narrow = "@container ivy-list (max-width: 479px)";

const s = stylex.create({
  list: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    containerType: "inline-size",
    containerName: "ivy-list",
  },
  row: {
    position: "relative",
    display: "grid",
    gridTemplateColumns: {
      default: "auto minmax(0, 1fr) auto auto",
      [narrow]: "auto minmax(0, 1fr) auto",
    },
    gridTemplateAreas: {
      default: '"lead main meta end"',
      [narrow]: '"lead main end" "lead meta end"',
    },
    alignItems: "center",
    columnGap: 12,
    rowGap: 4,
    minHeight: 64,
    paddingBlock: 12,
    // Position the divider on the text track, whatever the leading slot holds.
    "::after": {
      content: { default: '""', ":first-child": "none" },
      pointerEvents: "none",
      position: "absolute",
      insetBlockStart: 0,
      insetInline: 0,
      height: 1,
      gridColumn: "main-start / end-end",
      backgroundColor: color.strokeSubtle,
    },
  },
  noLead: {
    gridTemplateColumns: {
      default: "minmax(0, 1fr) auto auto",
      [narrow]: "minmax(0, 1fr) auto",
    },
    gridTemplateAreas: {
      default: '"main meta end"',
      [narrow]: '"main end" "meta end"',
    },
  },
  // A tapped row tints under the finger at once, as a phone's list does; a
  // mouse tints it on hover.
  pressable: {
    cursor: "pointer",
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
    // The tint reaches 8px past the row's text, which stays in line with
    // the rows around it; the hairline keeps to the text's width.
    marginInline: -8,
    paddingInline: 8,
    borderRadius: 8,
  },
  current: {
    backgroundColor: {
      default: color.surfaceSelected,
      ":hover": { default: null, [media.hover]: color.surfaceSelected },
    },
  },
  ring: {
    outlineStyle: "solid",
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: -2,
  },
  lead: { gridArea: "lead", display: "grid", placeItems: "center" },
  main: {
    gridArea: "main",
    display: "flex",
    flexDirection: "column",
    gap: 4,
    minWidth: 0,
  },
  button: {
    appearance: "none",
    display: "block",
    margin: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    color: "inherit",
    fontFamily: "inherit",
    fontSize: "inherit",
    lineHeight: "inherit",
    textAlign: "start",
    outlineStyle: "none",
    minWidth: 0,
    cursor: "pointer",
    WebkitTapHighlightColor: "transparent",
    // The button answers across the whole row; the actions sit above it.
    "::before": { content: '""', position: "absolute", inset: 0 },
  },
  titleLine: {
    display: "flex",
    flexWrap: { default: "nowrap", [narrow]: "wrap" },
    alignItems: "center",
    columnGap: 8,
    rowGap: 4,
    minWidth: 0,
    fontWeight: 500,
    color: color.textPrimary,
  },
  title: {
    minWidth: 0,
    maxWidth: "100%",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  // An element, such as an InlineEdit, keeps its own overflow: clipping
  // here would cut off a field's focus ring.
  titleElement: { flexGrow: 1, minWidth: 0, maxWidth: "100%" },
  badges: {
    display: "inline-flex",
    flexShrink: 0,
    gap: 4,
    whiteSpace: "nowrap",
  },
  description: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
    overflow: { default: "hidden", [narrow]: "visible" },
    textOverflow: { default: "ellipsis", [narrow]: "clip" },
    whiteSpace: { default: "nowrap", [narrow]: "normal" },
  },
  meta: {
    gridArea: "meta",
    justifySelf: { default: "end", [narrow]: "start" },
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },
  end: {
    gridArea: "end",
    position: "relative",
    zIndex: 1,
    display: "flex",
    alignItems: "center",
    gap: 4,
  },
  chevron: {
    display: "grid",
    placeItems: "center",
    color: color.textMuted,
    pointerEvents: "none",
  },
});
