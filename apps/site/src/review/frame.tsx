import { Button, ThemeScope } from "@dxnter/ui";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import type { ReactNode } from "react";

// The frame every review entry shares: a heading, what to try, the entry in
// light and dark side by side, and on request the same entry at a phone's
// width in real frames, so its media and container queries answer to 390px.

export interface ReviewEntry {
  /** Used in the URL: `review.html?only=card&theme=dark`. */
  id: string;
  title: string;
  /** What the entry shows and what to check. */
  note: string;
  /** Things to try by hand: keys, taps, states. */
  tryList?: ReadonlyArray<string>;
  /** The phone frame's height. Defaults to 720. */
  phoneHeight?: number;
  render: () => ReactNode;
}

export function ReviewSection({ entry }: { entry: ReviewEntry }) {
  const [phone, setPhone] = useState(false);
  return (
    <section id={entry.id} {...stylex.props(s.section)}>
      <div {...stylex.props(s.head)}>
        <div {...stylex.props(s.headText)}>
          <h2 {...stylex.props(s.h2)}>{entry.title}</h2>
          <p {...stylex.props(s.note)}>{entry.note}</p>
        </div>
        <Button size="sm" onClick={() => setPhone((on) => !on)}>
          {phone ? "Hide phone width" : "Show at phone width"}
        </Button>
      </div>
      {entry.tryList !== undefined && (
        <ul {...stylex.props(s.tryList)}>
          {entry.tryList.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {phone && (
        <div {...stylex.props(s.phones)}>
          {(["light", "dark"] as const).map((theme) => (
            <iframe
              key={theme}
              title={`${entry.title}, ${theme}, at phone width`}
              src={`review.html?only=${entry.id}&theme=${theme}`}
              {...stylex.props(s.phone(entry.phoneHeight ?? 720))}
            />
          ))}
        </div>
      )}
      <div {...stylex.props(s.pair)}>
        <ThemeScope theme="light" xstyle={s.panel}>
          {entry.render()}
        </ThemeScope>
        <ThemeScope theme="dark" xstyle={s.panel}>
          {entry.render()}
        </ThemeScope>
      </div>
    </section>
  );
}

/** A small caption above one demo in a panel. */
export function Demo({
  title,
  children,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  /** Spans every column of a Demos grid. */
  wide?: boolean;
}) {
  return (
    <div {...stylex.props(s.demo, wide && s.wide)}>
      <span {...stylex.props(s.demoTitle)}>{title}</span>
      {children}
    </div>
  );
}

/** Demos in columns at least `min` pixels wide. */
export function Demos({
  min = 260,
  children,
}: {
  min?: number;
  children: ReactNode;
}) {
  return <div {...stylex.props(s.demos(min))}>{children}</div>;
}

const s = stylex.create({
  section: {
    display: "flex",
    flexDirection: "column",
    gap: 16,
    scrollMarginTop: 72,
  },
  head: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12,
  },
  headText: { display: "flex", flexDirection: "column", gap: 4, maxWidth: 760 },
  h2: {
    fontSize: text.headingSize,
    lineHeight: text.headingLeading,
    fontWeight: 600,
  },
  note: { color: color.textSecondary },
  tryList: {
    margin: 0,
    paddingInlineStart: 20,
    maxWidth: 860,
    color: color.textSecondary,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    display: "flex",
    flexDirection: "column",
    gap: 2,
  },
  pair: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(2, minmax(0, 1fr))",
      "@media (max-width: 1100px)": "minmax(0, 1fr)",
    },
    gap: 16,
  },
  panel: {
    padding: { default: 24, "@media (max-width: 700px)": 16 },
    borderRadius: radius.frame,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceCanvas,
    color: color.textPrimary,
    minWidth: 0,
  },
  phones: { display: "flex", flexWrap: "wrap", gap: 16 },
  phone: (height: number) => ({
    width: 390,
    height,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    borderRadius: 24,
  }),
  demo: { display: "flex", flexDirection: "column", gap: 10, minWidth: 0 },
  wide: { gridColumn: "1 / -1" },
  demoTitle: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
  },
  demos: (min: number) => ({
    display: "grid",
    gridTemplateColumns: `repeat(auto-fill, minmax(min(${min}px, 100%), 1fr))`,
    gap: 28,
    alignItems: "start",
  }),
});
