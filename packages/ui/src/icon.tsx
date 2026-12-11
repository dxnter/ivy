import * as stylex from "@stylexjs/stylex";
import { isValidElement } from "react";
import type { ReactElement, ReactNode, Ref, SVGProps } from "react";

import { media } from "./media.stylex.ts";
import { color, radius } from "./tokens.stylex.ts";
import { outline, solid, subtle } from "./tone.ts";
import type { Tone } from "./tone.ts";

// One icon component for Ivy's set and an app's own glyphs. Each icon in the
// set is its own export (iconTrash2), so an app's bundle carries only the
// icons it imports. Every icon is drawn
// on a square grid with round caps and joins, and its stroke is set in pixels
// for the size it renders at, so a 12px and a 24px icon read as the same
// weight beside text of their size rather than one being a scaled copy of the
// other.

type Tag =
  | "path"
  | "circle"
  | "ellipse"
  | "line"
  | "polyline"
  | "polygon"
  | "rect"
  | "g";

/** A glyph's shapes: each an SVG element name and its attributes. */
export type IconNode = ReadonlyArray<
  readonly [tag: Tag, attrs: Readonly<Record<string, string | number>>]
>;

/** A glyph Icon can draw: one of the set's, or an app's own from defineIcon. */
export interface IconDefinition {
  readonly name: string;
  readonly nodes: IconNode;
  /** The side of its square grid. Ivy's set is drawn on 24. */
  readonly grid: number;
  /** Filled shapes, such as a brand's mark, rather than strokes. */
  readonly filled: boolean;
  /** Points along the reading direction, so it is mirrored right-to-left. */
  readonly directional: boolean;
}

type DefineIconInput = {
  name: string;
  /**
   * The grid the glyph is drawn on; Ivy's set is drawn on 24.
   * @default 24
   */
  grid?: number;
  filled?: boolean;
  directional?: boolean;
} & ({ nodes: IconNode; path?: never } | { path: string; nodes?: never });

/**
 * Declares an app's own glyph so Icon draws it like one of the set's: with
 * the same sizes, weights, tones and labeling. Pass `path` for a one-path
 * glyph, `nodes` for several shapes, and `filled` for a solid mark such as a
 * brand's logo, whose own `fill` attributes are kept.
 */
export function defineIcon(input: DefineIconInput): IconDefinition {
  const nodes: IconNode = input.nodes ?? [["path", { d: input.path }]];
  return Object.freeze({
    name: input.name,
    nodes,
    grid: input.grid ?? 24,
    filled: input.filled ?? false,
    directional: input.directional ?? false,
  });
}

/** What an icon slot in a component takes: a definition, or an element. */
export type IconSlot = IconDefinition | ReactElement;

export type IconSize = "xs" | "sm" | "md" | "lg" | "xl";
export type IconWeight = "light" | "regular" | "bold";
export type IconTone = Tone | "muted" | "inherit";

export const iconSizes: Readonly<Record<IconSize, number>> = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 20,
  xl: 24,
};

const weights: Readonly<Record<IconWeight, number>> = {
  light: 0.75,
  regular: 1,
  bold: 4 / 3,
};

/**
 * The regular stroke in pixels for an icon drawn `px` wide: 1.25 at 12, 1.5
 * at 16, 1.75 at 20 and 2 at 24, held between 1 and 2.5 beyond those.
 */
export function strokeFor(px: number, weight: IconWeight = "regular") {
  const regular = Math.min(2.5, Math.max(1, 0.5 + px / 16));
  return regular * weights[weight];
}

export interface IconProps extends Omit<
  SVGProps<SVGSVGElement>,
  | "children"
  | "className"
  | "style"
  | "color"
  | "fill"
  | "stroke"
  | "strokeWidth"
  | "width"
  | "height"
  | "viewBox"
  | "role"
  | "rotate"
  | "aria-hidden"
  | "aria-label"
  | "ref"
> {
  /** An icon from the set (`iconTrash2` from `@dxnter/ui/icons`), or one from defineIcon. */
  icon: IconDefinition;
  /**
   * xs 12, sm 14, md 16, lg 20, xl 24, or any size in pixels.
   * @default "md"
   */
  size?: IconSize | number;
  /**
   * The stroke's weight relative to the size's own.
   * @default "regular"
   */
  weight?: IconWeight;
  /**
   * With `inherit` the icon takes the surrounding text color.
   * @default "inherit"
   */
  tone?: IconTone;
  /**
   * The icon's accessible name, for an icon that stands alone and means
   * something. Without one the icon is decorative and hidden from assistive
   * technology, as it should be beside a text label or inside a named button.
   */
  label?: string;
  /** Turns continuously, for work in progress. Slowed under reduced motion. */
  spin?: boolean;
  /** A quarter, half or three-quarter turn clockwise. */
  rotate?: 90 | 180 | 270;
  flip?: "horizontal" | "vertical" | "both";
  /**
   * Mirrors the icon in right-to-left text. Defaults to the glyph's own
   * setting: on for arrows and chevrons that point along the reading direction.
   */
  mirrorInRtl?: boolean;
  xstyle?: stylex.StyleXStyles;
  ref?: Ref<SVGSVGElement>;
}

/** Draws an icon from Ivy's set, or an app's own glyph from defineIcon. */
export function Icon({
  icon: glyph,
  size = "md",
  weight = "regular",
  tone = "inherit",
  label,
  spin = false,
  rotate,
  flip,
  mirrorInRtl,
  xstyle,
  ...props
}: IconProps) {
  const px = typeof size === "number" ? size : iconSizes[size];
  const name = label?.trim() || undefined;
  const transform = [
    rotate ? `rotate(${rotate}deg)` : "",
    flip === "horizontal" || flip === "both" ? "scaleX(-1)" : "",
    flip === "vertical" || flip === "both" ? "scaleY(-1)" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${glyph.grid} ${glyph.grid}`}
      width={px}
      height={px}
      fill={glyph.filled ? "currentColor" : "none"}
      {...(glyph.filled
        ? {}
        : {
            stroke: "currentColor",
            strokeWidth: round((strokeFor(px, weight) * glyph.grid) / px),
            strokeLinecap: "round" as const,
            strokeLinejoin: "round" as const,
          })}
      role={name ? "img" : undefined}
      aria-label={name}
      aria-hidden={name ? undefined : true}
      focusable="false"
      data-icon={glyph.name}
      {...props}
      {...stylex.props(
        s.icon,
        tone !== "inherit" && tones[tone],
        spin && s.spin,
        transform !== "" && s.transform(transform),
        (mirrorInRtl ?? glyph.directional) && s.mirror,
        xstyle,
      )}
    >
      {glyph.nodes.map(([Tag, attrs], index) => (
        // A glyph's shapes never reorder, so their position is their key.
        // oxlint-disable-next-line react/no-array-index-key -- fixed list
        <Tag key={index} {...attrs} />
      ))}
    </svg>
  );
}

const round = (n: number) => Math.round(n * 1000) / 1000;

function isDefinition(slot: IconSlot): slot is IconDefinition {
  return !isValidElement(slot) && "nodes" in slot;
}

/** Whether a slot that takes an icon or any content was given an icon. */
export function isIconDefinition(value: unknown): value is IconDefinition {
  return (
    typeof value === "object" &&
    value !== null &&
    !isValidElement(value) &&
    "nodes" in value
  );
}

/**
 * Renders what a component's icon slot was given: a definition drawn
 * at the slot's size, or an element passed through as it is.
 */
export function renderIcon(
  slot: IconSlot | null | undefined,
  size: IconSize | number,
  props?: Omit<IconProps, "icon" | "size">,
): ReactNode {
  if (slot == null) {
    return null;
  }
  return isDefinition(slot) ? (
    <Icon icon={slot} size={size} {...props} />
  ) : (
    slot
  );
}

export type IconTileSize = "sm" | "md" | "lg" | "xl";

export interface IconTileProps {
  /** The icon on the tile. Omit it to place `children`, such as an image. */
  icon?: IconDefinition;
  /** A mark of its own, such as an app's or a brand's image, on the tile. */
  children?: ReactNode;
  /** @default "neutral" */
  tone?: Tone;
  /**
   * `subtle` is a tinted fill with the icon in the tone.
   * @default "subtle"
   */
  variant?: "subtle" | "solid" | "outline";
  /**
   * sm 24, md 32, lg 40, xl 48.
   * @default "md"
   */
  size?: IconTileSize;
  /** @default "square" */
  shape?: "square" | "circle";
  /** Names the tile for a reader when nothing beside it does. */
  label?: string;
  xstyle?: stylex.StyleXStyles;
}

const tileIcon: Readonly<Record<IconTileSize, IconSize>> = {
  sm: "sm",
  md: "md",
  lg: "lg",
  xl: "xl",
};

/**
 * An icon on a tile that gives marks of every shape one size: what a record,
 * a service or a metric is at a glance. Decorative unless labeled.
 */
export function IconTile({
  icon,
  children,
  tone = "neutral",
  variant = "subtle",
  size = "md",
  shape = "square",
  label,
  xstyle,
}: IconTileProps) {
  const looks = { subtle, solid, outline }[variant];
  const name = label?.trim() || undefined;
  return (
    <span
      {...(name
        ? { role: "img", "aria-label": name }
        : { "aria-hidden": true })}
      {...stylex.props(
        s.tile,
        tiles[size],
        shape === "circle" && s.circle,
        looks[tone],
        xstyle,
      )}
    >
      {icon !== undefined ? (
        <Icon icon={icon} size={tileIcon[size]} />
      ) : (
        children
      )}
    </span>
  );
}

const turn = stylex.keyframes({
  from: { rotate: "0deg" },
  to: { rotate: "360deg" },
});

const s = stylex.create({
  icon: {
    display: "inline-block",
    flexShrink: 0,
    verticalAlign: "middle",
    overflow: "visible",
  },
  spin: {
    animationName: turn,
    animationDuration: {
      default: "700ms",
      [media.reducedMotion]: "1.6s",
    },
    animationTimingFunction: "linear",
    animationIterationCount: "infinite",
  },
  transform: (transform: string) => ({ transform }),
  // --ivy-dir is -1 inside dir="rtl" (tokens.css).
  mirror: { scale: "var(--ivy-dir, 1) 1" },
  tile: {
    display: "inline-grid",
    placeItems: "center",
    flexShrink: 0,
    overflow: "hidden",
    borderWidth: 1,
    borderStyle: "solid",
  },
  circle: { borderRadius: radius.pill },
});

const tiles = stylex.create({
  sm: { width: 24, height: 24, borderRadius: 6 },
  md: { width: 32, height: 32, borderRadius: 8 },
  lg: { width: 40, height: 40, borderRadius: 10 },
  xl: { width: 48, height: 48, borderRadius: 12 },
});

const tones = stylex.create({
  neutral: { color: color.textSecondary },
  muted: { color: color.textMuted },
  accent: { color: color.accentText },
  success: { color: color.successText },
  warning: { color: color.warningText },
  danger: { color: color.dangerText },
  info: { color: color.infoText },
});
