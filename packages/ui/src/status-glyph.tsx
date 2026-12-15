import * as stylex from "@stylexjs/stylex";

import { iconSizes, strokeFor } from "./icon.tsx";
import type { IconSize } from "./icon.tsx";
import { color } from "./tokens.stylex.ts";
import type { Tone } from "./tone.ts";

// Small glyphs whose shape carries a state, so they read in grayscale and to
// someone who cannot tell the tones apart. Each is drawn in pixels for the
// size it renders at: the circles are centered on the pixel grid, and every
// straight edge of a bar, an octagon or a square falls on a whole pixel, so a
// 16px glyph renders crisp. A mark inside a filled shape is cut out of it,
// so it shows whatever surface the glyph sits on.

/** Where a piece of work stands, as a StatusGlyph draws it. */
export type GlyphStatus =
  | "planned"
  | "active"
  | "done"
  | "canceled"
  | "blocked";

/** A priority from none to high, or urgent, as a PriorityGlyph draws it. */
export type GlyphPriority = 0 | 1 | 2 | 3 | "urgent";

/**
 * A glyph is named for assistive technology by `label`, or hidden from it
 * with `decorative` when the text beside it says the same.
 */
export type GlyphNaming =
  | {
      /** The glyph's accessible name: "In progress", "High priority". */
      label: string;
      decorative?: false;
    }
  | {
      label?: undefined;
      /** Hides the glyph from assistive technology. */
      decorative: true;
    };

interface GlyphProps {
  /**
   * xs 12, sm 14, md 16, lg 20, xl 24, as Icon's sizes.
   * @default "md"
   */
  size?: IconSize;
  xstyle?: stylex.StyleXStyles;
}

export type StatusGlyphProps = GlyphProps &
  GlyphNaming & {
    /**
     * The shape: `planned` a dashed ring, `active` a ring that fills as a
     * pie, `done` a disc with a check, `canceled` a disc with a cross, and
     * `blocked` a stop sign with a bar.
     */
    status: GlyphStatus;
    /**
     * How far along active work is, 0 to 1, as the pie inside the ring.
     * @default 0.5
     */
    progress?: number;
    /**
     * Defaults to the status's own: `neutral` for planned and canceled,
     * `accent` for active, `success` for done and `danger` for blocked.
     */
    tone?: Tone;
  };

export type PriorityGlyphProps = GlyphProps &
  GlyphNaming & {
    /**
     * 0 to 3 fills that many of three ascending bars; 0 is no priority.
     * `urgent` is a filled square with an exclamation mark.
     */
    level: GlyphPriority;
    /**
     * The filled bars' or the square's tone.
     * @default "neutral", or "danger" when urgent
     */
    tone?: Tone;
  };

const statusTones: Readonly<Record<GlyphStatus, Tone>> = {
  planned: "neutral",
  active: "accent",
  done: "success",
  canceled: "neutral",
  blocked: "danger",
};

type Point = readonly [number, number];

const round = (n: number) => Math.round(n * 1000) / 1000;
const at = (x: number, y: number) => `${round(x)} ${round(y)}`;

/** A circle as a closed path, so a mark can be cut out of it. */
function circle(c: number, r: number) {
  return `M${at(c - r, c)}A${at(r, r)} 0 1 0 ${at(c + r, c)}A${at(r, r)} 0 1 0 ${at(c - r, c)}Z`;
}

function polygon(points: ReadonlyArray<Point>) {
  return `M${points.map(([x, y]) => at(x, y)).join("L")}Z`;
}

/** A rectangle of whole pixels, `width` by `height`, from `x`, `y`. */
const rectangle = (x: number, y: number, width: number, height: number) =>
  polygon([
    [x, y],
    [x + width, y],
    [x + width, y + height],
    [x, y + height],
  ]);

/**
 * The outline of a line through `points`, `width` thick, with square ends
 * and mitered corners: a stroke drawn as a shape, to cut out of a fill.
 */
function thickLine(points: ReadonlyArray<Point>, width: number): string {
  const half = width / 2;
  // Each segment's unit normal, to its left.
  const normals = points.slice(1).map(([x, y], index): Point => {
    const [fromX, fromY] = points[index] ?? [x, y];
    const length = Math.hypot(x - fromX, y - fromY);
    return [-(y - fromY) / length, (x - fromX) / length];
  });
  const side = (sign: number) =>
    points.map(([x, y], index): Point => {
      const before = normals[index - 1];
      const after = normals[index];
      if (before === undefined || after === undefined) {
        const [nx, ny] = before ?? after ?? [0, 0];
        return [x + nx * half * sign, y + ny * half * sign];
      }
      // A corner moves along the sum of its normals, far enough that each
      // side stays `half` from its segment.
      const nx = before[0] + after[0];
      const ny = before[1] + after[1];
      const reach = (half * sign) / (nx * after[0] + ny * after[1]);
      return [x + nx * reach, y + ny * reach];
    });
  return polygon([...side(1), ...side(-1).toReversed()]);
}

interface StatusShapes {
  /** A ring drawn as a stroke, dashed for planned work. */
  ring?: { r: number; dash?: string; offset?: number };
  /** Filled shapes, with any mark cut out by the even-odd rule. */
  path?: string;
}

function statusShapes(
  status: GlyphStatus,
  px: number,
  progress: number,
): StatusShapes {
  const c = px / 2;
  const outer = c - 1;
  const stroke = strokeFor(px);
  const ring = outer - stroke / 2;
  switch (status) {
    case "planned": {
      // Eight dashes, one centered on each point of the compass and one
      // between each pair.
      const period = (2 * Math.PI * ring) / 8;
      const dash = period * 0.55;
      return {
        ring: {
          r: ring,
          dash: `${round(dash)} ${round(period - dash)}`,
          offset: round(dash / 2),
        },
      };
    }
    case "active": {
      // The pie clears the ring by the ring's own width.
      const r = outer - stroke * 2;
      const share = Math.min(1, Math.max(0, progress));
      if (share >= 1) {
        return { ring: { r: ring }, path: circle(c, r) };
      }
      if (share <= 0) {
        return { ring: { r: ring } };
      }
      const angle = share * 2 * Math.PI;
      const end = at(c + r * Math.sin(angle), c - r * Math.cos(angle));
      const large = share > 0.5 ? 1 : 0;
      return {
        ring: { r: ring },
        path: `M${at(c, c)}V${round(c - r)}A${at(r, r)} 0 ${large} 1 ${end}Z`,
      };
    }
    case "done":
      return {
        path:
          circle(c, outer) +
          thickLine(
            [
              [c - outer * 0.42, c + outer * 0.02],
              [c - outer * 0.12, c + outer * 0.32],
              [c + outer * 0.42, c - outer * 0.26],
            ],
            stroke,
          ),
      };
    case "canceled": {
      // A plus turned an eighth of a turn: an X.
      const arm = outer * 0.32 * Math.SQRT2;
      const half = stroke / 2;
      const plus: ReadonlyArray<Point> = [
        [half, arm],
        [half, half],
        [arm, half],
        [arm, -half],
        [half, -half],
        [half, -arm],
        [-half, -arm],
        [-half, -half],
        [-arm, -half],
        [-arm, half],
        [-half, half],
        [-half, arm],
      ];
      return {
        path:
          circle(c, outer) +
          polygon(
            plus.map(([x, y]): Point => [
              c + (x - y) / Math.SQRT2,
              c + (x + y) / Math.SQRT2,
            ]),
          ),
      };
    }
    case "blocked": {
      // A regular octagon with its corners on whole pixels, and a 2px bar.
      const side = px - 2;
      const cut = Math.round(side / (2 + Math.SQRT2));
      const far = px - 1;
      const bar = side - 2 * Math.round(side * 0.2);
      return {
        path:
          polygon([
            [1 + cut, 1],
            [far - cut, 1],
            [far, 1 + cut],
            [far, far - cut],
            [far - cut, far],
            [1 + cut, far],
            [1, far - cut],
            [1, 1 + cut],
          ]) + rectangle((px - bar) / 2, c - 1, bar, 2),
      };
    }
  }
}

/** A square with rounded corners and an exclamation mark cut out of it. */
function urgentPath(px: number): string {
  const side = px - 2;
  const r = Math.round(side * 0.2);
  const far = px - 1;
  const corner = `A${r} ${r} 0 0 1`;
  const square = `M${1 + r} 1H${far - r}${corner} ${far} ${1 + r}V${far - r}${corner} ${far - r} ${far}H${1 + r}${corner} 1 ${far - r}V${1 + r}${corner} ${1 + r} 1Z`;
  // A bar over a dot, 2px wide, centered on the square.
  const tall = 2 * Math.round(side * 0.3);
  const top = (px - tall) / 2;
  const gap = px >= 16 ? 2 : 1;
  const dot = 2;
  return (
    square +
    rectangle(px / 2 - 1, top, 2, tall - gap - dot) +
    rectangle(px / 2 - 1, top + tall - dot, 2, dot)
  );
}

// Three bars of whole pixels. Where three bars and two gaps cannot center
// on the grid, as at 20, they sit half a pixel toward the start rather
// than off it.
const bars: Readonly<
  Record<IconSize, { width: number; gap: number; start: number }>
> = {
  xs: { width: 2, gap: 1, start: 2 },
  sm: { width: 2, gap: 2, start: 2 },
  md: { width: 2, gap: 2, start: 3 },
  lg: { width: 3, gap: 2, start: 3 },
  xl: { width: 4, gap: 2, start: 4 },
};

function naming(props: GlyphNaming) {
  const name = props.decorative ? undefined : props.label.trim() || undefined;
  return name
    ? { role: "img" as const, "aria-label": name }
    : { "aria-hidden": true as const };
}

/**
 * Where a piece of work stands, as a shape that reads without its color:
 * planned, active with how far along it is, done, canceled or blocked. Ivy
 * defines no workflow; an app maps its own statuses onto these five.
 */
export function StatusGlyph({
  status,
  progress,
  tone,
  size = "md",
  xstyle,
  ...props
}: StatusGlyphProps) {
  const px = iconSizes[size];
  const shapes = statusShapes(status, px, progress ?? 0.5);
  return (
    <svg
      viewBox={`0 0 ${px} ${px}`}
      width={px}
      height={px}
      fill="currentColor"
      focusable="false"
      data-status={status}
      {...naming(props)}
      {...stylex.props(s.glyph, tones[tone ?? statusTones[status]], xstyle)}
    >
      {shapes.ring && (
        <circle
          cx={px / 2}
          cy={px / 2}
          r={round(shapes.ring.r)}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeFor(px)}
          strokeDasharray={shapes.ring.dash}
          strokeDashoffset={shapes.ring.offset}
        />
      )}
      {shapes.path !== undefined && <path d={shapes.path} fillRule="evenodd" />}
    </svg>
  );
}

/**
 * A priority as three ascending bars filled up to its level, or as a filled
 * square with an exclamation mark when it is urgent. The shape carries the
 * level, so it reads without its color.
 */
export function PriorityGlyph({
  level,
  tone,
  size = "md",
  xstyle,
  ...props
}: PriorityGlyphProps) {
  const px = iconSizes[size];
  const { width, gap, start } = bars[size];
  // Each bar stands on the same line, 2px above the bottom, a third, two
  // thirds and all of the way up.
  const tallest = px - 4;
  const heights = [
    Math.round(tallest / 3),
    Math.round((tallest * 2) / 3),
    tallest,
  ];
  return (
    <svg
      viewBox={`0 0 ${px} ${px}`}
      width={px}
      height={px}
      fill="currentColor"
      focusable="false"
      data-priority={level}
      {...naming(props)}
      {...stylex.props(
        s.glyph,
        tones[tone ?? (level === "urgent" ? "danger" : "neutral")],
        xstyle,
      )}
    >
      {level === "urgent" ? (
        <path d={urgentPath(px)} fillRule="evenodd" />
      ) : (
        heights.map((height, index) => (
          <rect
            key={height}
            x={start + index * (width + gap)}
            y={px - 2 - height}
            width={width}
            height={height}
            rx={width / 4}
            {...stylex.props(index >= level && s.empty)}
          />
        ))
      )}
    </svg>
  );
}

const s = stylex.create({
  glyph: {
    display: "inline-block",
    flexShrink: 0,
    verticalAlign: "middle",
  },
  // An empty bar keeps its place, faint, so the level reads as a count.
  empty: { fill: color.strokeDefault },
});

// The text color of each tone, which holds 4.5:1 on the canvas. A neutral
// glyph is muted, so a state with no meaning of its own stays quiet beside
// one in a tone.
const tones = stylex.create({
  neutral: { color: color.textMuted },
  accent: { color: color.accentText },
  success: { color: color.successText },
  warning: { color: color.warningText },
  danger: { color: color.dangerText },
  info: { color: color.infoText },
});
