import { useRenderLink } from "@dxnter/ui";
import { media } from "@dxnter/ui/media.stylex";
import { color, radius, space, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { isSitePage } from "../lib/links.ts";
import { focus } from "./focus.ts";

/** Links to where a reader goes next, side by side. */
export function Cards({ children }: { children: ReactNode }) {
  return <div {...stylex.props(s.cards)}>{children}</div>;
}

export function Card({
  title,
  href,
  description,
}: {
  title: string;
  href: string;
  description: string;
}) {
  const renderLink = useRenderLink();
  const look = stylex.props(s.card, focus.ring);
  const content = (
    <>
      <span {...stylex.props(s.title)}>{title}</span>
      <span {...stylex.props(s.body)}>{description}</span>
    </>
  );
  return isSitePage(href) ? (
    renderLink({ href, ...look, children: content })
  ) : (
    <a href={href} {...look}>
      {content}
    </a>
  );
}

const s = stylex.create({
  cards: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(12rem, 1fr))",
    gap: space[3],
    marginBlock: space[6],
  },
  card: {
    display: "flex",
    flexDirection: "column",
    gap: space[1],
    padding: space[4],
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: {
      default: color.strokeSubtle,
      ":hover": { default: null, [media.hover]: color.strokeStrong },
    },
    borderRadius: radius.card,
    textDecoration: "none",
    backgroundColor: {
      default: color.surfaceRaised,
      ":active": color.surfaceHover,
    },
    transitionProperty: "border-color",
    transitionDuration: "120ms",
  },
  title: { fontWeight: 600, color: color.textPrimary },
  body: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
  },
});
