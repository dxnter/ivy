import { ThemeScope } from "@dxnter/ui";
import { color, radius, space, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

/**
 * A ThemeScope that paints its own canvas and text color, as a region with
 * a theme of its own has to: the tokens change inside it, but a background
 * is not inherited.
 */
export function ThemedPanel({
  theme,
  children,
}: {
  theme: "light" | "dark";
  children: ReactNode;
}) {
  return (
    <ThemeScope theme={theme} xstyle={s.panel}>
      {children}
    </ThemeScope>
  );
}

const s = stylex.create({
  panel: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space[3],
    padding: space[4],
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    backgroundColor: color.surfaceCanvas,
    color: color.textPrimary,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
  },
});
