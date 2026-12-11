import { color, font, radius, space, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

// The four radii on boxes of the size they round, and a card nested in a
// frame taking the frame's radius minus the padding between them.

const radii = [
  ["control", "6px"],
  ["card", "10px"],
  ["frame", "12px"],
  ["pill", "999px"],
] as const;

export function Radii() {
  return (
    <div {...stylex.props(s.row)}>
      {radii.map(([name, value]) => (
        <div key={name} {...stylex.props(s.item)}>
          <span {...stylex.props(s.box, shapes[name])} />
          <code {...stylex.props(s.name)}>radius.{name}</code>
          <span {...stylex.props(s.value)}>{value}</span>
        </div>
      ))}
    </div>
  );
}

/** A card inside a frame, 8px apart: 12px outside, 4px inside. */
export function NestedRadius() {
  return (
    <div {...stylex.props(s.frame)}>
      <div {...stylex.props(s.inner)}>
        <span {...stylex.props(s.name)}>calc(radius.frame − space[2])</span>
      </div>
    </div>
  );
}

const s = stylex.create({
  row: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "flex-end",
    gap: space[6],
  },
  item: { display: "flex", flexDirection: "column", gap: space[1] },
  box: {
    display: "block",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceRaised,
  },
  name: {
    fontFamily: font.mono,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textPrimary,
  },
  value: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
  },
  frame: {
    maxWidth: "20rem",
    padding: space[2],
    borderRadius: radius.frame,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceSunken,
  },
  inner: {
    padding: space[4],
    borderRadius: `calc(${radius.frame} - ${space[2]})`,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    backgroundColor: color.surfaceRaised,
  },
});

const shapes = stylex.create({
  control: { width: 96, height: 32, borderRadius: radius.control },
  card: { width: 96, height: 72, borderRadius: radius.card },
  frame: { width: 96, height: 72, borderRadius: radius.frame },
  pill: { width: 72, height: 24, borderRadius: radius.pill },
});
