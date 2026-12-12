import * as stylex from "@stylexjs/stylex";
import type { ComponentProps, ReactNode } from "react";

import { space } from "./tokens.stylex.ts";

// The body of a screen: the gutter between the content and the edges, the
// room between the blocks it holds, and how wide it may grow. AppShell's
// main area has none of these, so each screen sits in a Page. It measures
// its own width rather than the window's, so it lays out the same beside a
// sidebar, in a split view or in a phone-width example.

export interface PageProps extends Omit<
  ComponentProps<"div">,
  "className" | "style"
> {
  /**
   * How wide the content may grow. `full` fills the area it is given, for
   * lists, tables and dashboards; `wide` stops at 1200px; `narrow` stops at
   * 720px, for a form or a page of reading. The content starts at the
   * gutter in each, so moving between pages never shifts it sideways.
   * @default "full"
   */
  width?: "full" | "wide" | "narrow";
  xstyle?: stylex.StyleXStyles;
  children?: ReactNode;
}

/**
 * The body of a screen inside an AppShell: a gutter of 16px on a phone and
 * 32px from 600px up, the device's safe area on either side, and room
 * between the blocks it stacks: a PageHeader, Sections, Cards.
 */
export function Page({
  width = "full",
  xstyle,
  children,
  ...props
}: PageProps) {
  return (
    <div {...props} {...stylex.props(s.frame)}>
      <div {...stylex.props(s.page, widths[width], xstyle)}>{children}</div>
    </div>
  );
}

const wide = "@container ivy-page (min-width: 600px)";

const s = stylex.create({
  frame: {
    containerName: "ivy-page",
    containerType: "inline-size",
    minWidth: 0,
  },
  page: {
    display: "flex",
    flexDirection: "column",
    gap: { default: space[4], [wide]: space[6] },
    boxSizing: "content-box",
    paddingTop: { default: space[4], [wide]: space[6] },
    paddingBottom: { default: space[6], [wide]: space[8] },
    paddingInlineStart: {
      default: "max(16px, env(safe-area-inset-left))",
      [wide]: "max(32px, env(safe-area-inset-left))",
    },
    paddingInlineEnd: {
      default: "max(16px, env(safe-area-inset-right))",
      [wide]: "max(32px, env(safe-area-inset-right))",
    },
  },
});

const widths = stylex.create({
  full: {},
  wide: { maxWidth: 1200 },
  narrow: { maxWidth: 720 },
});
