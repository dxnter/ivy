import { color, radius, space } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

/** A live example: the components themselves, rendered on the page. */
export function Example({ children }: { children: ReactNode }) {
  return <div {...stylex.props(s.frame)}>{children}</div>;
}

const s = stylex.create({
  frame: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space[3],
    marginBlock: space[4],
    padding: space[6],
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    borderRadius: radius.card,
    backgroundColor: color.surfaceRaised,
  },
});
