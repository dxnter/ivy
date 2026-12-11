import {
  color,
  font,
  radius,
  size,
  space,
  text,
} from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

// The space scale as bars at each step's length, and the control and row
// heights as boxes at their height. Values are those of tokens.css.

const steps = [
  [1, 4],
  [2, 8],
  [3, 12],
  [4, 16],
  [5, 20],
  [6, 24],
  [8, 32],
  [10, 40],
  [12, 48],
  [16, 64],
] as const;

export function SpaceScale() {
  return (
    <dl {...stylex.props(s.list)}>
      {steps.map(([step, px]) => (
        <div key={step} {...stylex.props(s.row)}>
          <dt {...stylex.props(s.name)}>space[{step}]</dt>
          <dd {...stylex.props(s.value)}>{px}px</dd>
          <dd {...stylex.props(s.track)}>
            <span {...stylex.props(s.bar, bars[step])} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

const heights = [
  ["controlSm", "28px", "44px"],
  ["controlMd", "32px", "44px"],
  ["controlLg", "36px", "44px"],
  ["row", "36px", "36px"],
] as const;

/**
 * Control and row heights drawn at their size. Under a coarse pointer the
 * controls render at 44px here too, as tokens.css sets them.
 */
export function Heights() {
  return (
    <div {...stylex.props(s.heights)}>
      {heights.map(([name, fine, coarse]) => (
        <div key={name} {...stylex.props(s.height)}>
          <span {...stylex.props(s.box, boxes[name])} />
          <code {...stylex.props(s.name)}>size.{name}</code>
          <span {...stylex.props(s.value)}>
            {fine}
            {coarse === fine ? "" : `, ${coarse} on touch`}
          </span>
        </div>
      ))}
    </div>
  );
}

const s = stylex.create({
  list: { display: "flex", flexDirection: "column", gap: space[2], margin: 0 },
  row: {
    display: "grid",
    gridTemplateColumns: "5.5rem 3rem 1fr",
    alignItems: "center",
    gap: space[3],
  },
  name: {
    fontFamily: font.mono,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textPrimary,
  },
  value: {
    margin: 0,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
  track: { margin: 0, minWidth: 0 },
  bar: {
    display: "block",
    height: space[3],
    borderRadius: 2,
    backgroundColor: color.accentSolid,
  },
  heights: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "flex-end",
    gap: space[6],
  },
  height: { display: "flex", flexDirection: "column", gap: space[1] },
  box: {
    display: "block",
    width: space[16],
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.accentStroke,
    backgroundColor: color.accentSubtle,
  },
});

const bars = stylex.create({
  1: { width: space[1] },
  2: { width: space[2] },
  3: { width: space[3] },
  4: { width: space[4] },
  5: { width: space[5] },
  6: { width: space[6] },
  8: { width: space[8] },
  10: { width: space[10] },
  12: { width: space[12] },
  16: { width: space[16] },
});

const boxes = stylex.create({
  controlSm: { height: size.controlSm },
  controlMd: { height: size.controlMd },
  controlLg: { height: size.controlLg },
  row: { height: size.row, borderRadius: 0 },
});
