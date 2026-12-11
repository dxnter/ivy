import { Disclosure } from "@dxnter/ui";
import { space } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

/**
 * Props a component passes through from Base UI or the DOM, folded under its
 * own props table. The plugin in lib/remark-props.ts writes it.
 */
export function InheritedProps({
  summary,
  defaultOpen = false,
  children,
}: {
  summary: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <Disclosure summary={summary} defaultOpen={defaultOpen} xstyle={s.root}>
      {children}
    </Disclosure>
  );
}

const s = stylex.create({
  root: { marginBlock: space[3] },
});
