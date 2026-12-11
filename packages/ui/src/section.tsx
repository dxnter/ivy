import * as stylex from "@stylexjs/stylex";
import { useId } from "react";
import type { ComponentProps, ReactNode } from "react";

import { color, font, text } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

// A titled part of a page: a heading, a line of context and the section's
// own actions, over its content. PageHeader is the top of a page; Section is
// each part below it, a step down in size, so a page reads as one outline.

export interface SectionProps extends Omit<
  ComponentProps<"section">,
  "className" | "style" | "title"
> {
  /** The section's name. */
  title: ReactNode;
  /**
   * The heading's level: 2 sits under a page's 1.
   * @default 2
   */
  level?: 2 | 3 | 4;
  /**
   * `md` sets the title at title size; `sm` at body size, for a section inside
   * a card or a dense settings page.
   * @default "md"
   */
  size?: "sm" | "md";
  /** A line under the title: what the section holds. */
  description?: ReactNode;
  /** Buttons or links for the section, at the heading's end. */
  actions?: ReactNode;
  /**
   * Names the section so assistive technology lists it as a region, for a
   * part someone would jump to. Off by default: a page with every section a
   * landmark has none worth finding.
   */
  landmark?: boolean;
  /** Keeps the heading for assistive technology but does not draw it. */
  hideTitle?: boolean;
  /** A line above the section, apart from the one before it. */
  divider?: boolean;
  /**
   * Room between the heading and the content. `md` is 16px.
   * @default "md"
   */
  gap?: "sm" | "md" | "lg";
  xstyle?: stylex.StyleXStyles;
  children?: ReactNode;
}

export function Section({
  title,
  level = 2,
  size = "md",
  description,
  actions,
  landmark = false,
  hideTitle = false,
  divider = false,
  gap = "md",
  xstyle,
  children,
  ...props
}: SectionProps) {
  const id = useId();
  const titleId = `${id}-title`;
  const Heading = `h${level}` as const;
  const header =
    hideTitle && actions == null ? (
      <Heading id={titleId} {...stylex.props(visuallyHidden.text)}>
        {title}
      </Heading>
    ) : (
      <div {...stylex.props(s.header)}>
        <div {...stylex.props(s.heading, hideTitle && visuallyHidden.text)}>
          <Heading id={titleId} {...stylex.props(s.title, titles[size])}>
            {title}
          </Heading>
          {description != null && (
            <p {...stylex.props(s.description)}>{description}</p>
          )}
        </div>
        {actions != null && <div {...stylex.props(s.actions)}>{actions}</div>}
      </div>
    );
  return (
    <section
      {...props}
      {...(landmark ? { "aria-labelledby": titleId } : {})}
      {...stylex.props(s.section, gaps[gap], divider && s.divider, xstyle)}
    >
      {header}
      {children}
    </section>
  );
}

const s = stylex.create({
  section: { display: "flex", flexDirection: "column", minWidth: 0 },
  divider: {
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.strokeSubtle,
  },
  header: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "flex-end",
    justifyContent: "space-between",
    columnGap: 16,
    rowGap: 8,
  },
  heading: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    minWidth: 0,
    flexBasis: 240,
    flexGrow: 1,
  },
  title: {
    margin: 0,
    fontWeight: 600,
    color: color.textPrimary,
    textWrap: "balance",
  },
  description: {
    margin: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
  actions: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 },
});

const titles = stylex.create({
  md: {
    fontSize: text.titleSize,
    lineHeight: text.titleLeading,
    letterSpacing: font.trackingHeading,
  },
  sm: { fontSize: text.bodySize, lineHeight: text.bodyLeading },
});

const gaps = stylex.create({
  sm: { gap: 8 },
  md: { gap: 16 },
  lg: { gap: 24 },
});
