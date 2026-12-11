import { focusRing } from "@dxnter/ui";
import { media } from "@dxnter/ui/media.stylex";
import { color, space, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { AnchorProvider, TOCItem, useActiveAnchor } from "fumadocs-core/toc";
import type { TOCItemType } from "fumadocs-core/toc";

/**
 * The page's headings beside the article, the one being read marked, and
 * the page as Markdown at the end.
 */
export function TableOfContents({
  toc,
  markdownUrl,
}: {
  toc: Array<TOCItemType>;
  markdownUrl: string;
}) {
  return (
    <nav aria-label="On this page" {...stylex.props(s.toc)}>
      {toc.length > 0 && (
        <>
          <p {...stylex.props(s.title)}>On this page</p>
          <AnchorProvider toc={toc} single>
            {toc.map((item) => (
              <Heading key={item.url} item={item} />
            ))}
          </AnchorProvider>
        </>
      )}
      <a
        href={markdownUrl}
        {...stylex.props(
          s.link,
          s.markdown,
          toc.length > 0 && s.afterHeadings,
          focusRing,
        )}
      >
        This page as Markdown
      </a>
    </nav>
  );
}

function Heading({ item }: { item: TOCItemType }) {
  const active = useActiveAnchor() === item.url.slice(1);
  return (
    <TOCItem
      href={item.url}
      aria-current={active ? "location" : undefined}
      {...stylex.props(
        s.link,
        active && s.active,
        item.depth > 2 && s.nested,
        focusRing,
      )}
    >
      {item.title}
    </TOCItem>
  );
}

const s = stylex.create({
  toc: {
    display: "flex",
    flexDirection: "column",
    gap: space[2],
    position: "sticky",
    insetBlockStart: space[8],
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
  },
  title: { margin: 0, fontWeight: 600, color: color.textPrimary },
  link: {
    color: {
      default: color.textSecondary,
      ":hover": { default: null, [media.hover]: color.textPrimary },
    },
    textDecoration: "none",
    borderRadius: 2,
  },
  active: { color: color.textPrimary, fontWeight: 500 },
  nested: { paddingInlineStart: space[3] },
  afterHeadings: {
    marginBlockStart: space[4],
    paddingBlockStart: space[3],
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.strokeSubtle,
  },
  markdown: {
    color: {
      default: color.textMuted,
      ":hover": { default: null, [media.hover]: color.textPrimary },
    },
  },
});
