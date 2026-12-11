import { focusRing, useRenderLink } from "@dxnter/ui";
import { color, font, radius, space, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { MDXComponents } from "mdx/types";
import { use, useEffect, useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";

import { isSitePage } from "../lib/links.ts";
import { Card, Cards } from "./cards.tsx";
import {
  CodeBlock,
  CodeBlockTab,
  CodeBlockTabs,
  CodeBlockTabsList,
  CodeBlockTabsTrigger,
  InCodeBlock,
} from "./code-block.tsx";
import { Do, DoDont, Dont } from "./do-dont.tsx";
import { Example, ExampleCode } from "./example.tsx";
import { Heading } from "./heading.tsx";
import { InheritedProps } from "./inherited-props.tsx";

// What takes keyboard focus inside a table.
const focusable =
  'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Scrolls a table sideways when it is wider than the page, as on a phone.
 * When it overflows and holds nothing a keyboard can focus, such as a link,
 * the frame takes focus itself, so the arrow keys can scroll it.
 */
function TableFrame({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const [unreachable, setUnreachable] = useState(false);
  useEffect(() => {
    const element = frame.current;
    if (element === null) {
      return;
    }
    const measure = () =>
      setUnreachable(
        element.scrollWidth > element.clientWidth + 1 &&
          element.querySelector(focusable) === null,
      );
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={frame}
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a table that scrolls with nothing focusable in it takes focus itself, so a keyboard can scroll it (WCAG 2.1.1)
      tabIndex={unreachable ? 0 : undefined}
      {...stylex.props(s.tableFrame, focusRing)}
    >
      {children}
    </div>
  );
}

/** A link in running text; one to this site moves through the router. */
function InlineLink({ children, href = "", ...props }: ComponentProps<"a">) {
  const renderLink = useRenderLink();
  const style = stylex.props(s.a, focusRing);
  return isSitePage(href) ? (
    renderLink({ ...props, href, ...style, children })
  ) : (
    <a {...props} href={href} {...style}>
      {children}
    </a>
  );
}

/** Code in running text, on a chip so it stands apart from a link. */
function InlineCode(props: ComponentProps<"code">) {
  const inBlock = use(InCodeBlock);
  return (
    <code {...props} {...stylex.props(s.code, !inBlock && s.inlineCode)} />
  );
}

/**
 * How Markdown reads on the site: Ivy's type scale and colors, set on the
 * elements MDX renders.
 */
export const mdxComponents = {
  h2: (props: ComponentProps<"h2">) => (
    <Heading as="h2" {...props} xstyle={s.h2} />
  ),
  h3: (props: ComponentProps<"h3">) => (
    <Heading as="h3" {...props} xstyle={s.h3} />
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
  a: InlineLink,
  code: InlineCode,
  pre: CodeBlock,
  table: (props: ComponentProps<"table">) => (
    <TableFrame>
      <table {...props} {...stylex.props(s.table)} />
    </TableFrame>
  ),
  th: (props: ComponentProps<"th">) => (
    <th {...props} {...stylex.props(s.th)} />
  ),
  td: (props: ComponentProps<"td">) => (
    <td {...props} {...stylex.props(s.td)} />
  ),
  CodeBlockTabs,
  CodeBlockTabsList,
  CodeBlockTabsTrigger,
  CodeBlockTab,
  Example,
  ExampleCode,
  DoDont,
  Do,
  Dont,
  Cards,
  Card,
  InheritedProps,
  TypeCode: InlineCode,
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
  inlineCode: {
    paddingBlock: "0.1em",
    paddingInline: "0.35em",
    borderRadius: radius.control,
    color: color.accentText,
    backgroundColor: color.surfaceSunken,
    boxShadow: `inset 0 0 0 1px ${color.strokeSubtle}`,
    boxDecorationBreak: "clone",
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
