"use client";

import * as stylex from "@stylexjs/stylex";
import { Children, isValidElement } from "react";
import type { ReactNode } from "react";

import { Avatar, avatarSizes } from "./avatar.tsx";
import type { AvatarProps, AvatarSize } from "./avatar.tsx";
import { focus } from "./focus.ts";
import { media } from "./media.stylex.ts";
import { Popover } from "./popover.tsx";
import { motion, color, radius, text } from "./tokens.stylex.ts";
import type { Tone } from "./tone.ts";
import { visuallyHidden } from "./visually-hidden.ts";

/** One person in an AvatarGroup, as an Avatar takes them. */
export interface AvatarGroupItem {
  name: string;
  src?: string | null;
  /** @default "neutral" */
  tone?: Tone;
}

export interface AvatarGroupProps {
  /** The people, in order: the first ones show. */
  items?: ReadonlyArray<AvatarGroupItem>;
  /**
   * Avatars, in place of `items`. The group reads each one's name, photo
   * and tone and draws it at the group's size; anything else is left out.
   */
  children?: ReactNode;
  /**
   * The most circles the group draws, the "+N" button included. With more
   * people than this, the first `max - 1` show and the button opens the
   * whole list.
   * @default 4
   */
  max?: number;
  /**
   * The avatars' size, as Avatar's: xs 20, sm 24, md 32, lg 40, xl 56.
   * @default "md"
   */
  size?: AvatarSize;
  /**
   * Names the group and the list the button opens.
   * @default "5 people", the count of everyone in it
   */
  label?: string;
  xstyle?: stylex.StyleXStyles;
}

// How far each avatar slides under the one before it, and the gap cut
// around the one on top, in pixels.
const overlaps: Readonly<Record<AvatarSize, number>> = {
  xs: 5,
  sm: 6,
  md: 8,
  lg: 10,
  xl: 14,
};
const gaps: Readonly<Record<AvatarSize, number>> = {
  xs: 2,
  sm: 2,
  md: 2,
  lg: 2,
  xl: 3,
};

function itemsOf(children: ReactNode): Array<AvatarGroupItem> {
  return Children.toArray(children).flatMap((child) => {
    if (!isValidElement<AvatarProps>(child) || child.type !== Avatar) {
      return [];
    }
    const { name, src = null, tone = "neutral" } = child.props;
    return [{ name, src, tone }];
  });
}

/** A key for each name, unique when two people share one. */
function keysOf(items: ReadonlyArray<AvatarGroupItem>): Array<string> {
  const seen = new Map<string, number>();
  return items.map(({ name }) => {
    const count = seen.get(name) ?? 0;
    seen.set(name, count + 1);
    return count === 0 ? name : `${name} ${count}`;
  });
}

const peopleLabel = (count: number) =>
  count === 1 ? "1 person" : `${count} people`;

/**
 * A few people at a glance, as avatars that overlap, such as the members
 * of a project or who is viewing a page. Each avatar has a gap cut around
 * the next, so the overlap reads on any surface. With more people than
 * `max`, a "+N" button ends the row and opens a list of everyone, which a
 * keyboard and a finger reach as well as a pointer.
 */
export function AvatarGroup({
  items: given,
  children,
  max = 4,
  size = "md",
  label,
  xstyle,
}: AvatarGroupProps) {
  const items = given ?? itemsOf(children);
  if (items.length === 0) {
    return null;
  }
  const keys = keysOf(items);
  const name = label ?? peopleLabel(items.length);
  const slots = Math.max(1, Math.floor(max));
  const overflow = items.length > slots;
  const shown = overflow ? items.slice(0, slots - 1) : items;
  const px = avatarSizes[size];
  const reach = px - overlaps[size];
  const cut = px / 2 + gaps[size];
  return (
    <div role="group" aria-label={name} {...stylex.props(s.group, xstyle)}>
      {shown.map((item, index) => (
        <Avatar
          key={keys[index]}
          name={item.name}
          src={item.src ?? null}
          tone={item.tone ?? "neutral"}
          size={size}
          xstyle={[
            index > 0 && s.overlap(overlaps[size]),
            (index < shown.length - 1 || overflow) && s.cut(reach, cut),
          ]}
        />
      ))}
      {overflow && (
        <Popover
          title={name}
          side="bottom"
          align="start"
          trigger={
            <button
              type="button"
              {...stylex.props(
                s.more,
                s.moreSize(px),
                shown.length > 0 && s.overlap(overlaps[size]),
                targets[size],
                focus.ring,
              )}
            >
              +{items.length - shown.length}
              <span {...stylex.props(visuallyHidden.text)}> more</span>
            </button>
          }
        >
          <ul {...stylex.props(s.list)}>
            {items.map((item, index) => (
              <li key={keys[index]} {...stylex.props(s.person)}>
                <Avatar
                  name={item.name}
                  src={item.src ?? null}
                  tone={item.tone ?? "neutral"}
                  size="sm"
                  decorative
                />
                <span {...stylex.props(s.name)}>{item.name}</span>
              </li>
            ))}
          </ul>
        </Popover>
      )}
    </div>
  );
}

const s = stylex.create({
  group: {
    display: "inline-flex",
    alignItems: "center",
    verticalAlign: "middle",
  },
  overlap: (px: number) => ({ marginInlineStart: -px }),
  // The next circle's outline, widened by the gap, cut out of this one.
  // `--ivy-dir` is -1 inside dir="rtl", where the next circle is to the
  // left (tokens.css).
  cut: (reach: number, radius: number) => ({
    maskImage: `radial-gradient(circle at calc(50% + var(--ivy-dir, 1) * ${reach}px) 50%, transparent ${radius - 0.5}px, black ${radius}px)`,
  }),
  more: {
    position: "relative",
    boxSizing: "border-box",
    display: "inline-grid",
    placeItems: "center",
    flexShrink: 0,
    margin: 0,
    borderWidth: 0,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceSelected,
    color: {
      default: color.textSecondary,
      ":hover": { default: null, [media.hover]: color.textPrimary },
      ":active": color.textPrimary,
      ":is([data-popup-open])": color.textPrimary,
    },
    fontFamily: "inherit",
    fontWeight: 600,
    lineHeight: 1,
    fontVariantNumeric: "tabular-nums",
    letterSpacing: "0.02em",
    whiteSpace: "nowrap",
    cursor: "pointer",
    userSelect: "none",
    touchAction: "manipulation",
    WebkitTapHighlightColor: "transparent",
    transitionProperty: "color",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
  },
  // As wide as an avatar, and wider as a pill for a count of three digits.
  moreSize: (px: number) => ({
    minWidth: px,
    height: px,
    paddingInline: Math.round(px * 0.15),
    fontSize: Math.max(9, Math.round(px * 0.38)),
  }),
  list: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  person: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    minWidth: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
  },
  name: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
});

// A finger's target reaches 44px however small the button is drawn.
const targets = stylex.create({
  xs: {
    "::before": {
      content: '""',
      position: "absolute",
      inset: { default: 0, [media.coarse]: -12 },
    },
  },
  sm: {
    "::before": {
      content: '""',
      position: "absolute",
      inset: { default: 0, [media.coarse]: -10 },
    },
  },
  md: {
    "::before": {
      content: '""',
      position: "absolute",
      inset: { default: 0, [media.coarse]: -6 },
    },
  },
  lg: {
    "::before": {
      content: '""',
      position: "absolute",
      inset: { default: 0, [media.coarse]: -2 },
    },
  },
  xl: {},
});
