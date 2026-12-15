"use client";

import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { IconButton } from "./button.tsx";
import { iconChevronLeft, iconChevronRight, iconEllipsis } from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import { Link } from "./link.tsx";
import { Menu, MenuItem, MenuLinkItem } from "./menu.tsx";
import { color, size, text } from "./tokens.stylex.ts";

/** One page on the path to the current one. */
export interface BreadcrumbItem {
  /** The page's name, as its own title says it. */
  label: ReactNode;
  /** Where the page is. The last item, the current page, is never a link. */
  href?: string;
}

export interface BreadcrumbsLabels {
  /**
   * Names the navigation.
   * @default "Breadcrumbs"
   */
  nav?: string;
  /**
   * Names the button that opens the folded pages.
   * @default "More pages"
   */
  more?: string;
}

export interface BreadcrumbsProps {
  /** The path from the top, ending with the current page. */
  items: ReadonlyArray<BreadcrumbItem>;
  /**
   * The most crumbs to show. Past it, the first stays and the pages after it
   * fold into a menu behind an ellipsis, leaving the last `maxItems - 1`.
   * At least 2.
   */
  maxItems?: number;
  labels?: BreadcrumbsLabels;
  xstyle?: stylex.StyleXStyles;
}

type Slot =
  | { type: "item"; item: BreadcrumbItem; index: number }
  | { type: "folded"; items: ReadonlyArray<BreadcrumbItem> };

/** The crumbs to show: the first, a fold for the middle, then the last. */
function slots(
  items: ReadonlyArray<BreadcrumbItem>,
  maxItems: number | undefined,
): Array<Slot> {
  const all = items.map((item, index) => ({
    type: "item" as const,
    item,
    index,
  }));
  if (maxItems === undefined || items.length <= maxItems) {
    return all;
  }
  const keep = Math.max(2, maxItems) - 1;
  const tail = all.slice(items.length - keep);
  return [
    ...all.slice(0, 1),
    { type: "folded", items: items.slice(1, items.length - keep) },
    ...tail,
  ];
}

/**
 * The path to the current page, each step a link back up. Long paths fold
 * their middle into a menu; in a narrow container the path becomes one link
 * back to the parent page.
 */
export function Breadcrumbs({
  items,
  maxItems,
  labels = {},
  xstyle,
}: BreadcrumbsProps) {
  const { nav = "Breadcrumbs", more = "More pages" } = labels;
  const last = items.length - 1;
  // The nearest page above this one that can be visited.
  const parent = items.slice(0, -1).findLast((item) => item.href !== undefined);

  const crumb = (item: BreadcrumbItem, index: number) => {
    if (index === last) {
      return (
        <span aria-current="page" {...stylex.props(s.text, s.current)}>
          {item.label}
        </span>
      );
    }
    if (item.href === undefined) {
      return <span {...stylex.props(s.text, s.plain)}>{item.label}</span>;
    }
    return (
      <Link
        href={item.href}
        variant="standalone"
        tone="muted"
        size="sm"
        xstyle={s.link}
      >
        <span {...stylex.props(s.text)}>{item.label}</span>
      </Link>
    );
  };

  const separator = (
    <Icon icon={iconChevronRight} size="xs" mirrorInRtl xstyle={s.separator} />
  );

  return (
    <nav aria-label={nav} {...stylex.props(s.root, xstyle)}>
      <ol {...stylex.props(s.list, parent !== undefined && s.wideOnly)}>
        {slots(items, maxItems).map((slot, position) => (
          <li
            key={slot.type === "item" ? slot.index : "folded"}
            {...stylex.props(
              s.step,
              slot.type === "item" && slot.index === last && s.last,
            )}
          >
            {position > 0 && separator}
            {slot.type === "item" ? (
              crumb(slot.item, slot.index)
            ) : (
              <Menu
                trigger={
                  <IconButton
                    label={more}
                    icon={iconEllipsis}
                    size="sm"
                    xstyle={s.more}
                  />
                }
              >
                {slot.items.map((item, index) =>
                  item.href === undefined ? (
                    // oxlint-disable-next-line react/no-array-index-key -- a path can repeat a name, and its order never changes
                    <MenuItem key={index} disabled>
                      {item.label}
                    </MenuItem>
                  ) : (
                    // oxlint-disable-next-line react/no-array-index-key -- a path can repeat a name, and its order never changes
                    <MenuLinkItem key={index} href={item.href}>
                      {item.label}
                    </MenuLinkItem>
                  ),
                )}
              </Menu>
            )}
          </li>
        ))}
      </ol>
      {parent?.href !== undefined && (
        <Link
          href={parent.href}
          variant="standalone"
          tone="muted"
          size="sm"
          icon={iconChevronLeft}
          xstyle={[s.link, s.back]}
        >
          <span {...stylex.props(s.text)}>{parent.label}</span>
        </Link>
      )}
    </nav>
  );
}

const narrow = "@container ivy-breadcrumbs (max-width: 479px)";

const s = stylex.create({
  root: {
    containerType: "inline-size",
    containerName: "ivy-breadcrumbs",
    // As wide as its container: the container query reads this width.
    width: "100%",
    minWidth: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
  },
  list: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    minWidth: 0,
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  wideOnly: { display: { default: "flex", [narrow]: "none" } },
  // A flex box rather than an inline one, so the row is a line of text tall
  // as the full path is.
  back: {
    display: { default: "none", [narrow]: "flex" },
    width: "fit-content",
  },
  step: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    minWidth: 0,
    flexShrink: 0,
  },
  // The current page gives way first when the path runs out of room.
  last: { flexShrink: 1 },
  link: { maxWidth: "100%", minWidth: 0 },
  text: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  plain: { color: color.textSecondary },
  current: { color: color.textPrimary, fontWeight: 500 },
  separator: { flexShrink: 0, color: color.textMuted },
  // The button keeps its full target but takes only a line of text's
  // height, so folding the path does not make the row taller.
  more: {
    marginBlock: `calc((${text.smallLeading} - ${size.controlSm}) / 2)`,
  },
});
