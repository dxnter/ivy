import { ThemeScope } from "@dxnter/ui";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { Pair } from "../workbench.tsx";

/** The same content in light and dark, side by side. */
export function Themes({ children }: { children: ReactNode }) {
  return (
    <Pair>
      <ThemeScope theme="light" xstyle={s.panel}>
        {children}
      </ThemeScope>
      <ThemeScope theme="dark" xstyle={s.panel}>
        {children}
      </ThemeScope>
    </Pair>
  );
}

/** Controls in a grid of columns at least 220px wide. */
export function Fields({ children }: { children: ReactNode }) {
  return <div {...stylex.props(s.fields)}>{children}</div>;
}

/** A small caption above a demo inside a panel. */
export function Demo({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div {...stylex.props(s.demo)}>
      <span {...stylex.props(s.demoTitle)}>{title}</span>
      {children}
    </div>
  );
}

export function Rules({ rules }: { rules: ReadonlyArray<string> }) {
  return (
    <ul {...stylex.props(s.rules)}>
      {rules.map((rule) => (
        <li key={rule}>{rule}</li>
      ))}
    </ul>
  );
}

const s = stylex.create({
  panel: {
    padding: 20,
    borderRadius: radius.frame,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceCanvas,
    color: color.textPrimary,
    minWidth: 0,
    overflowX: "auto",
  },
  fields: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
    gap: 20,
    alignItems: "start",
  },
  demo: { display: "flex", flexDirection: "column", gap: 8, minWidth: 0 },
  demoTitle: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
  },
  rules: {
    margin: 0,
    paddingInlineStart: 20,
    maxWidth: 760,
    color: color.textSecondary,
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
});
