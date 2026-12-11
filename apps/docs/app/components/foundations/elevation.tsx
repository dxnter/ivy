import {
  color,
  font,
  radius,
  shadow,
  space,
  text,
} from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

// The three levels on the surfaces Ivy's components put them on: a raised
// card, an overlay such as a menu, and a modal dialog. Each keeps its
// border, as decision 0010 has it.

const levels = [
  ["raised", "surfaceRaised", "A card while it is dragged"],
  ["overlay", "surfaceOverlay", "Menus, lists, popovers and tooltips"],
  ["modal", "surfaceOverlay", "Dialogs and sheets"],
] as const;

export function Levels() {
  return (
    <div {...stylex.props(s.levels)}>
      {levels.map(([level, surface, use]) => (
        <div key={level} {...stylex.props(s.panel, panels[level])}>
          <code {...stylex.props(s.name)}>shadow.{level}</code>
          <span {...stylex.props(s.surface)}>on color.{surface}</span>
          <span {...stylex.props(s.use)}>{use}</span>
        </div>
      ))}
    </div>
  );
}

/** A dialog over a page dimmed by the scrim. */
export function Scrim() {
  return (
    <div {...stylex.props(s.page)}>
      <div {...stylex.props(s.lines)}>
        <span {...stylex.props(s.line)} />
        <span {...stylex.props(s.line, s.short)} />
        <span {...stylex.props(s.line)} />
        <span {...stylex.props(s.line, s.short)} />
      </div>
      <div {...stylex.props(s.scrim)}>
        <div {...stylex.props(s.panel, panels.modal, s.dialog)}>
          <code {...stylex.props(s.name)}>color.scrim</code>
          <span {...stylex.props(s.use)}>
            Dims the page behind a dialog or sheet.
          </span>
        </div>
      </div>
    </div>
  );
}

const s = stylex.create({
  levels: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(10rem, 1fr))",
    gap: space[6],
    padding: space[2],
  },
  panel: {
    display: "flex",
    flexDirection: "column",
    gap: space[1],
    padding: space[4],
    borderWidth: 1,
    borderStyle: "solid",
    color: color.textPrimary,
  },
  name: {
    fontFamily: font.mono,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
  },
  surface: {
    fontFamily: font.mono,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
  },
  use: {
    marginTop: space[2],
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
  },
  page: {
    position: "relative",
    overflow: "hidden",
    padding: space[6],
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    backgroundColor: color.surfaceCanvas,
  },
  lines: { display: "flex", flexDirection: "column", gap: space[3] },
  line: {
    display: "block",
    height: space[3],
    borderRadius: radius.pill,
    backgroundColor: color.strokeDefault,
  },
  short: { width: "60%" },
  scrim: {
    position: "absolute",
    inset: 0,
    display: "grid",
    placeItems: "center",
    padding: space[4],
    backgroundColor: color.scrim,
  },
  dialog: { maxWidth: "16rem" },
});

const panels = stylex.create({
  raised: {
    borderRadius: radius.card,
    borderColor: color.strokeSubtle,
    backgroundColor: color.surfaceRaised,
    boxShadow: shadow.raised,
  },
  overlay: {
    borderRadius: radius.frame,
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceOverlay,
    boxShadow: shadow.overlay,
  },
  modal: {
    borderRadius: radius.frame,
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceOverlay,
    boxShadow: shadow.modal,
  },
});
