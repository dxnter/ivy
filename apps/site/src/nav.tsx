import { Link } from "@dxnter/ui";
import { media } from "@dxnter/ui/media.stylex";
import { color, radius } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { keysOf } from "./workbench.tsx";

export function SiteNav<P extends string>({
  pages,
  current,
}: {
  pages: Record<P, { label: string }>;
  current: P;
}) {
  return (
    <nav {...stylex.props(s.nav)} aria-label="Workbench">
      <span {...stylex.props(s.name)}>Ivy</span>
      {keysOf(pages).map((path) => (
        <Link
          key={path}
          href={path}
          variant="standalone"
          tone="muted"
          current={path === current}
          xstyle={[s.link, path === current && s.current]}
        >
          {pages[path].label}
        </Link>
      ))}
    </nav>
  );
}

const s = stylex.create({
  nav: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    paddingBlock: 10,
    paddingInline: { default: 32, "@media (max-width: 700px)": 16 },
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
    // More pages than a phone is wide: the bar scrolls, not the page.
    overflowX: "auto",
  },
  name: { fontWeight: 600, marginInlineEnd: 12, flexShrink: 0 },
  link: {
    flexShrink: 0,
    whiteSpace: "nowrap",
    paddingBlock: 4,
    paddingInline: 10,
    borderRadius: radius.control,
    fontWeight: 400,
    textDecorationLine: "none",
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
    },
  },
  current: {
    fontWeight: 500,
    backgroundColor: {
      default: color.surfaceSelected,
      ":hover": color.surfaceSelected,
    },
  },
});
