import * as stylex from "@stylexjs/stylex";
import type { ComponentProps, ReactNode } from "react";

import { color, font, text } from "./tokens.stylex.ts";

export interface PageHeaderProps extends Omit<
  ComponentProps<"header">,
  "className" | "style" | "title"
> {
  /** The page's name. */
  title: ReactNode;
  /**
   * The title's heading level: 1 for a page, lower inside one.
   * @default 1
   */
  level?: 1 | 2 | 3;
  /** A line under the title: what the page is, or when it last changed. */
  description?: ReactNode;
  /** Above the title: breadcrumbs or a link back. */
  eyebrow?: ReactNode;
  /** Buttons for the page. The primary action goes last. */
  actions?: ReactNode;
  xstyle?: stylex.StyleXStyles;
}

/**
 * The top of a page: its title, a line of context and its actions. Actions
 * wrap under the title when there is no room beside it.
 */
export function PageHeader({
  title,
  level = 1,
  description,
  eyebrow,
  actions,
  xstyle,
  ...props
}: PageHeaderProps) {
  const Heading = `h${level}` as const;
  return (
    <header {...props} {...stylex.props(s.header, xstyle)}>
      <div {...stylex.props(s.heading)}>
        {eyebrow != null && <div {...stylex.props(s.eyebrow)}>{eyebrow}</div>}
        <Heading {...stylex.props(s.title)}>{title}</Heading>
        {description != null && (
          <p {...stylex.props(s.description)}>{description}</p>
        )}
      </div>
      {actions != null && <div {...stylex.props(s.actions)}>{actions}</div>}
    </header>
  );
}

const s = stylex.create({
  header: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "flex-start",
    justifyContent: "space-between",
    columnGap: 16,
    rowGap: 12,
  },
  heading: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    minWidth: 0,
    flexBasis: 240,
    flexGrow: 1,
  },
  eyebrow: {
    marginBottom: 4,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
  title: {
    margin: 0,
    fontSize: text.headingSize,
    lineHeight: text.headingLeading,
    fontWeight: 600,
    letterSpacing: font.trackingHeading,
    color: color.textPrimary,
  },
  description: { margin: 0, color: color.textMuted },
  actions: { display: "flex", flexWrap: "wrap", gap: 8 },
});
