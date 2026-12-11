import { color, font, radius, space, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { MDXComponents } from "mdx/types";
import type { ComponentProps, ReactNode } from "react";

import { Example } from "./example.tsx";

/**
 * How Markdown reads on the site: Ivy's type scale and colors, set on the
 * elements MDX renders.
 */
export const mdxComponents = {
  h2: ({ children, ...props }: ComponentProps<"h2">) => (
    <h2 {...props} {...stylex.props(s.h2)}>
      {children}
    </h2>
  ),
  h3: ({ children, ...props }: ComponentProps<"h3">) => (
    <h3 {...props} {...stylex.props(s.h3)}>
      {children}
    </h3>
  ),
  p: (props: ComponentProps<"p">) => <p {...props} {...stylex.props(s.p)} />,
  ul: (props: ComponentProps<"ul">) => (
    <ul {...props} {...stylex.props(s.list)} />
  ),
  ol: (props: ComponentProps<"ol">) => (
    <ol {...props} {...stylex.props(s.list)} />
  ),
  li: (props: ComponentProps<"li">) => (
    <li {...props} {...stylex.props(s.li)} />
  ),
  a: ({ children, ...props }: ComponentProps<"a">) => (
    <a {...props} {...stylex.props(s.a)}>
      {children}
    </a>
  ),
  code: (props: ComponentProps<"code">) => (
    <code {...props} {...stylex.props(s.code)} />
  ),
  pre: (props: ComponentProps<"pre">) => (
    <pre {...props} {...stylex.props(s.pre)} />
  ),
  table: (props: ComponentProps<"table">) => (
    <div {...stylex.props(s.tableFrame)}>
      <table {...props} {...stylex.props(s.table)} />
    </div>
  ),
  th: (props: ComponentProps<"th">) => (
    <th {...props} {...stylex.props(s.th)} />
  ),
  td: (props: ComponentProps<"td">) => (
    <td {...props} {...stylex.props(s.td)} />
  ),
  Example,
} satisfies MDXComponents & Record<string, (props: never) => ReactNode>;

const s = stylex.create({
  h2: {
    marginBlock: `${space[10]} ${space[3]}`,
    fontSize: text.titleSize,
    lineHeight: text.titleLeading,
    fontWeight: 600,
    color: color.textPrimary,
  },
  h3: {
    marginBlock: `${space[8]} ${space[2]}`,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    fontWeight: 600,
    color: color.textPrimary,
  },
  p: {
    marginBlock: space[3],
    fontSize: text.readingSize,
    lineHeight: text.readingLeading,
    color: color.textSecondary,
  },
  list: {
    marginBlock: space[3],
    paddingInlineStart: space[6],
    fontSize: text.readingSize,
    lineHeight: text.readingLeading,
    color: color.textSecondary,
  },
  li: { marginBlock: space[1] },
  a: {
    color: color.accentText,
    textDecorationLine: "underline",
    textUnderlineOffset: "0.2em",
  },
  code: {
    fontFamily: font.mono,
    fontSize: "0.9em",
  },
  pre: {
    marginBlock: space[4],
    padding: space[4],
    overflowX: "auto",
    borderRadius: radius.card,
    backgroundColor: color.surfaceSunken,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
  },
  tableFrame: { marginBlock: space[4], overflowX: "auto" },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
  },
  th: {
    paddingBlock: space[2],
    paddingInlineEnd: space[4],
    textAlign: "start",
    fontWeight: 600,
    color: color.textPrimary,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeDefault,
  },
  td: {
    paddingBlock: space[2],
    paddingInlineEnd: space[4],
    verticalAlign: "top",
    color: color.textSecondary,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
  },
});
