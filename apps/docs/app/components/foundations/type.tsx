import { color, font, space, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

// Every role of the ramp at its size and leading, with the values from
// tokens.css beside it. Titles, headings and display take weight 600 and
// the heading tracking, as Section, PageHeader and MetricCard set them.

const ramp = [
  { role: "display", value: "28/36", sample: "$86.40" },
  { role: "heading", value: "22/28", sample: "Northwind orders" },
  { role: "title", value: "16/24", sample: "Recent activity" },
  {
    role: "reading",
    value: "16/24",
    sample: "Ana Lima shipped the Northwind order on March 3.",
  },
  {
    role: "body",
    value: "14/20",
    sample: "Theo Park left a comment on the invoice.",
  },
  { role: "small", value: "13/18", sample: "Updated 12 minutes ago" },
  { role: "caption", value: "12/16", sample: "Due March 14, 2026" },
  { role: "micro", value: "11/14", sample: "Jan Feb Mar Apr May" },
] as const;

export function TypeRamp() {
  return (
    <dl {...stylex.props(s.ramp)}>
      {ramp.map(({ role, value, sample }) => (
        <div key={role} {...stylex.props(s.row)}>
          <dt {...stylex.props(s.label)}>
            <code {...stylex.props(s.role)}>{role}</code>
            <span {...stylex.props(s.value)}>{value}</span>
          </dt>
          <dd {...stylex.props(s.sample, roles[role])}>{sample}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The interface face in its three weights, and the mono beside it. */
export function Faces() {
  return (
    <div {...stylex.props(s.faces)}>
      <p {...stylex.props(s.face, s.w400)}>Regular 400: Order #1042</p>
      <p {...stylex.props(s.face, s.w500)}>Medium 500: Order #1042</p>
      <p {...stylex.props(s.face, s.w600)}>Semibold 600: Order #1042</p>
      <p {...stylex.props(s.face, s.mono)}>Geist Mono: pnpm add @dxnter/ui</p>
      <div {...stylex.props(s.figures)}>
        <span>1,111.10</span>
        <span>8,640.00</span>
        <span>42.07</span>
      </div>
    </div>
  );
}

const s = stylex.create({
  ramp: { display: "flex", flexDirection: "column", gap: space[4], margin: 0 },
  row: {
    display: "grid",
    gridTemplateColumns: {
      default: "7rem 1fr",
      "@media (max-width: 480px)": "1fr",
    },
    alignItems: "baseline",
    gap: space[1],
  },
  label: { display: "flex", gap: space[2], alignItems: "baseline" },
  role: {
    fontFamily: font.mono,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textPrimary,
  },
  value: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
  sample: {
    minWidth: 0,
    margin: 0,
    overflowWrap: "anywhere",
    color: color.textPrimary,
  },
  faces: { display: "flex", flexDirection: "column", gap: space[2] },
  face: {
    margin: 0,
    fontSize: text.readingSize,
    lineHeight: text.readingLeading,
    color: color.textPrimary,
  },
  w400: { fontWeight: 400 },
  w500: { fontWeight: 500 },
  w600: { fontWeight: 600 },
  mono: { fontFamily: font.mono },
  figures: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    width: "8rem",
    marginTop: space[2],
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    color: color.textSecondary,
    fontVariantNumeric: "tabular-nums",
  },
});

const roles = stylex.create({
  display: {
    fontWeight: 600,
    letterSpacing: font.trackingHeading,
    fontSize: text.displaySize,
    lineHeight: text.displayLeading,
    fontVariantNumeric: "tabular-nums",
  },
  heading: {
    fontWeight: 600,
    letterSpacing: font.trackingHeading,
    fontSize: text.headingSize,
    lineHeight: text.headingLeading,
  },
  title: {
    fontWeight: 600,
    letterSpacing: font.trackingHeading,
    fontSize: text.titleSize,
    lineHeight: text.titleLeading,
  },
  reading: { fontSize: text.readingSize, lineHeight: text.readingLeading },
  body: { fontSize: text.bodySize, lineHeight: text.bodyLeading },
  small: { fontSize: text.smallSize, lineHeight: text.smallLeading },
  caption: { fontSize: text.captionSize, lineHeight: text.captionLeading },
  micro: { fontSize: text.microSize, lineHeight: text.microLeading },
});
