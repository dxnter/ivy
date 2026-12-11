import * as stylex from "@stylexjs/stylex";
import type { ComponentProps, ReactNode } from "react";

import { IconTile, renderIcon } from "./icon.tsx";
import type { IconSize, IconSlot, IconTileSize } from "./icon.tsx";
import { color, font, text } from "./tokens.stylex.ts";
import type { Tone } from "./tone.ts";

export type EmptyStateSize = "sm" | "md" | "lg";

export interface EmptyStateProps extends Omit<
  ComponentProps<"div">,
  "className" | "style" | "title"
> {
  /**
   * An icon on a tile above the title: an icon from the set, or an element
   * such as an app's own mark. Leave it out where space is short.
   */
  icon?: IconSlot | undefined;
  /**
   * The tile's tone. Neutral for nothing yet and no results; danger when the
   * content could not be loaded.
   * @default "neutral"
   */
  tone?: Tone;
  /** What is missing, in a few words: "No saved views yet". */
  title: ReactNode;
  /**
   * The title's element. A heading, so it can be found by heading; `h1` when
   * the empty state is the whole page, such as a page that was not found; `p`
   * inside a table cell or a list row, where a heading would break the
   * outline.
   * @default "h2"
   */
  titleAs?: "h1" | "h2" | "h3" | "h4" | "p";
  /** Why it is empty, or what fills it, in a sentence or two. */
  description?: ReactNode;
  /** One or two buttons or links: the way to fill it, or to try again. */
  actions?: ReactNode;
  /**
   * `sm` inside a table, a list or a small card; `md` in a card or a panel;
   * `lg` as the whole page.
   * @default "md"
   */
  size?: EmptyStateSize;
  /**
   * `start` lines it up with the content around it, such as a section's
   * heading: it takes no padding of its own, so its title starts where the
   * heading does.
   * @default "center"
   */
  align?: "center" | "start";
  xstyle?: stylex.StyleXStyles;
}

const tileSizes: Readonly<Record<EmptyStateSize, IconTileSize>> = {
  sm: "md",
  md: "lg",
  lg: "xl",
};

const iconSizes: Readonly<Record<EmptyStateSize, IconSize>> = {
  sm: "md",
  md: "lg",
  lg: "xl",
};

/**
 * What stands in place of content that is not there: nothing yet, no
 * results for a filter, or content that could not be loaded. It fills the
 * space the content would have, inside a page, a card, a list or a table,
 * and draws no box of its own. A message about content that is still shown
 * is a Callout instead.
 */
export function EmptyState({
  icon,
  tone = "neutral",
  title,
  titleAs: Title = "h2",
  description,
  actions,
  size = "md",
  align = "center",
  xstyle,
  ...props
}: EmptyStateProps) {
  return (
    <div
      {...props}
      {...stylex.props(
        s.root,
        sizes[size],
        align === "center" ? s.center : s.start,
        xstyle,
      )}
    >
      {icon != null && (
        <IconTile tone={tone} size={tileSizes[size]} xstyle={s.tile}>
          {renderIcon(icon, iconSizes[size])}
        </IconTile>
      )}
      <div {...stylex.props(s.copy)}>
        <Title {...stylex.props(s.title, titles[size])}>{title}</Title>
        {description != null && (
          <p {...stylex.props(s.description, descriptions[size])}>
            {description}
          </p>
        )}
      </div>
      {actions != null && <div {...stylex.props(s.actions)}>{actions}</div>}
    </div>
  );
}

const s = stylex.create({
  root: {
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
    width: "100%",
  },
  center: { alignItems: "center", textAlign: "center" },
  // Flush with the content around it; the layout around it spaces it.
  start: {
    alignItems: "flex-start",
    textAlign: "start",
    paddingBlock: 0,
    paddingInline: 0,
  },
  tile: { marginBlockEnd: 4 },
  copy: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    maxWidth: "min(100%, 28rem)",
  },
  title: {
    margin: 0,
    color: color.textPrimary,
    textWrap: "balance",
  },
  description: {
    margin: 0,
    color: color.textSecondary,
    textWrap: "pretty",
  },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "inherit",
    gap: 8,
    marginBlockStart: 4,
  },
});

const sizes = stylex.create({
  sm: { gap: 8, paddingBlock: 20, paddingInline: 16 },
  md: { gap: 12, paddingBlock: 40, paddingInline: 20 },
  lg: {
    gap: 16,
    paddingBlock: { default: 64, "@media (max-width: 640px)": 48 },
    paddingInline: 20,
  },
});

const titles = stylex.create({
  sm: {
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    fontWeight: 500,
  },
  md: {
    fontSize: text.titleSize,
    lineHeight: text.titleLeading,
    fontWeight: 600,
  },
  lg: {
    fontSize: text.headingSize,
    lineHeight: text.headingLeading,
    fontWeight: 600,
    letterSpacing: font.trackingHeading,
  },
});

const descriptions = stylex.create({
  sm: { fontSize: text.smallSize, lineHeight: text.smallLeading },
  md: { fontSize: text.smallSize, lineHeight: text.smallLeading },
  lg: { fontSize: text.bodySize, lineHeight: text.bodyLeading },
});
