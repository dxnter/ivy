"use client";

import * as stylex from "@stylexjs/stylex";
import { useMemo } from "react";
import type { MouseEvent, ReactNode } from "react";

import { focus } from "./focus.ts";
import { iconChevronLeft, iconChevronRight } from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import { useRenderLink } from "./link.tsx";
import type { RenderLink } from "./link.tsx";
import { media } from "./media.stylex.ts";
import { Select } from "./select.tsx";
import { motion, color, radius, size as sizes, text } from "./tokens.stylex.ts";
import { useControlled } from "./use-controlled.ts";

/** One slot in a row of page numbers. */
export type PaginationItem =
  | { type: "page"; page: number; current: boolean }
  | { type: "ellipsis"; key: "start" | "end" };

/**
 * The page numbers to show: the first and last `boundaries` pages, the
 * current page with `siblings` either side, and an ellipsis for each gap.
 * The row always holds the same number of slots, so the buttons do not
 * jump as the page changes, and an ellipsis never hides a single page.
 */
export function pageRange(
  page: number,
  pageCount: number,
  {
    siblings = 1,
    boundaries = 1,
  }: { siblings?: number; boundaries?: number } = {},
): Array<PaginationItem> {
  const slots = 2 * boundaries + 2 * siblings + 3;
  const make = (p: number): PaginationItem => ({
    type: "page",
    page: p,
    current: p === page,
  });
  if (pageCount <= slots) {
    return Array.from({ length: pageCount }, (_, i) => make(i + 1));
  }
  // The window around the current page, slid in from the ends so the row
  // keeps its length.
  const start = Math.max(
    Math.min(page - siblings, pageCount - boundaries - 2 * siblings - 1),
    boundaries + 2,
  );
  const end = Math.min(
    Math.max(page + siblings, boundaries + 2 * siblings + 2),
    pageCount - boundaries - 1,
  );
  const items: Array<PaginationItem> = [];
  for (let p = 1; p <= boundaries; p += 1) {
    items.push(make(p));
  }
  // A gap of one page shows the page, not an ellipsis.
  if (start > boundaries + 2) {
    items.push({ type: "ellipsis", key: "start" });
  } else if (boundaries + 1 < start) {
    items.push(make(boundaries + 1));
  }
  for (let p = start; p <= end; p += 1) {
    items.push(make(p));
  }
  if (end < pageCount - boundaries - 1) {
    items.push({ type: "ellipsis", key: "end" });
  } else if (end < pageCount - boundaries) {
    items.push(make(pageCount - boundaries));
  }
  for (let p = pageCount - boundaries + 1; p <= pageCount; p += 1) {
    items.push(make(p));
  }
  return items;
}

export interface PaginationOptions {
  /** How many items there are in all. */
  count: number;
  /**
   * Items on a page.
   * @default 20
   */
  pageSize?: number;
  /** The page shown, from 1, to control it. */
  page?: number;
  /** @default 1 */
  defaultPage?: number;
  onPageChange?: (page: number) => void;
  /**
   * Pages either side of the current one.
   * @default 1
   */
  siblings?: number;
  /**
   * Pages always shown at each end.
   * @default 1
   */
  boundaries?: number;
}

export interface PaginationState {
  page: number;
  pageCount: number;
  pageSize: number;
  items: Array<PaginationItem>;
  hasPrevious: boolean;
  hasNext: boolean;
  /** The first and last item on the page, from 1; zeros with no items. */
  range: { start: number; end: number };
  setPage: (page: number) => void;
  previous: () => void;
  next: () => void;
  /** The items of an array that belong on the current page. */
  slice: <T>(all: ReadonlyArray<T>) => Array<T>;
}

/**
 * Pagination without its look: the page, the page count, the numbers to
 * show and the slice of items on the page, for a table, a list or a grid
 * of your own.
 */
export function usePagination({
  count,
  pageSize = 20,
  page: ownPage,
  defaultPage = 1,
  onPageChange,
  siblings = 1,
  boundaries = 1,
}: PaginationOptions): PaginationState {
  const pageCount = Math.max(1, Math.ceil(count / pageSize));
  const [rawPage, setOwnPage] = useControlled(ownPage, defaultPage);
  // A page past the end, as after the last item on it is deleted, shows
  // the last page.
  const page = Math.min(Math.max(1, rawPage), pageCount);
  const setPage = (next: number) => {
    const clamped = Math.min(Math.max(1, next), pageCount);
    if (clamped === page) {
      return;
    }
    setOwnPage(clamped);
    onPageChange?.(clamped);
  };
  const start = count === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(count, page * pageSize);
  return {
    page,
    pageCount,
    pageSize,
    items: pageRange(page, pageCount, { siblings, boundaries }),
    hasPrevious: page > 1,
    hasNext: page < pageCount,
    range: { start, end },
    setPage,
    previous: () => setPage(page - 1),
    next: () => setPage(page + 1),
    slice: (all) => all.slice((page - 1) * pageSize, page * pageSize),
  };
}

export interface PaginationLabels {
  /**
   * Names the navigation.
   * @default "Pagination"
   */
  nav?: string;
  /** @default "Previous" */
  previous?: string;
  /** @default "Next" */
  next?: string;
  /** A page button's name. Defaults to "Page 3". */
  page?: (page: number) => string;
  /** The compact row's words. Defaults to "Page 3 of 12". */
  pageOf?: (page: number, pageCount: number) => string;
  /** The summary. Defaults to "21–40 of 312". */
  summary?: (start: number, end: number, count: number) => string;
  /**
   * Names the page size select.
   * @default "Rows per page"
   */
  pageSize?: string;
}

export interface PaginationProps extends Omit<PaginationOptions, "count"> {
  /** How many items there are in all. Leave it out for cursor pagination. */
  count?: number;
  /**
   * `numbers` shows a row of page numbers, which turns into `compact` in a
   * narrow container; `compact` shows "Page 3 of 12" between the arrows;
   * `cursor` shows only the arrows, for an API that pages by cursor and
   * knows only whether there is more.
   * @default "numbers"
   */
  variant?: "numbers" | "compact" | "cursor";
  /** Cursor pagination: whether there is a page before. */
  hasPrevious?: boolean;
  /** Cursor pagination: whether there is a page after. */
  hasNext?: boolean;
  onPrevious?: () => void;
  onNext?: () => void;
  /**
   * Makes each page a link to this address, so pages can be bookmarked,
   * opened in a new tab and crawled. Drawn by the nearest LinkProvider's
   * router link.
   */
  getPageHref?: (page: number) => string;
  /** Cursor pagination's links. */
  previousHref?: string;
  nextHref?: string;
  renderLink?: RenderLink;
  /** Shows "21–40 of 312" at the start. */
  showSummary?: boolean;
  /** Offers these page sizes in a select at the start. */
  pageSizeOptions?: ReadonlyArray<number>;
  /** Called with the new size; the page goes back to 1. */
  onPageSizeChange?: (pageSize: number) => void;
  /** @default "md" */
  size?: "sm" | "md";
  labels?: PaginationLabels;
  /** How numbers are written. Defaults to the browser's language. */
  locale?: string;
  xstyle?: stylex.StyleXStyles;
}

/**
 * Moves between pages of a list: numbered, compact or by cursor, as
 * buttons or, with `getPageHref`, as links. The arrows stay put and stay
 * focusable at either end, so a keyboard user paging forward is never
 * dropped when Next runs out.
 */
export function Pagination({
  count,
  variant = "numbers",
  hasPrevious: cursorPrevious = false,
  hasNext: cursorNext = false,
  onPrevious,
  onNext,
  getPageHref,
  previousHref,
  nextHref,
  renderLink: ownRenderLink,
  showSummary = false,
  pageSizeOptions,
  onPageSizeChange,
  size = "md",
  labels = {},
  locale,
  xstyle,
  ...options
}: PaginationProps) {
  const renderLink = useRenderLink(ownRenderLink);
  const state = usePagination({ ...options, count: count ?? 0 });
  const cursor = variant === "cursor" || count === undefined;
  const numbers = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const {
    nav = "Pagination",
    previous = "Previous",
    next = "Next",
    page: pageLabel = (p: number) => `Page ${p}`,
    pageOf = (p: number, n: number) =>
      `Page ${numbers.format(p)} of ${numbers.format(n)}`,
    summary = (start: number, end: number, total: number) =>
      `${numbers.format(start)}–${numbers.format(end)} of ${numbers.format(total)}`,
    pageSize: pageSizeLabel = "Rows per page",
  } = labels;

  const canPrevious = cursor ? cursorPrevious : state.hasPrevious;
  const canNext = cursor ? cursorNext : state.hasNext;
  const goPrevious = cursor ? onPrevious : state.previous;
  const goNext = cursor ? onNext : state.next;
  const hrefPrevious = cursor
    ? previousHref
    : getPageHref && state.hasPrevious
      ? getPageHref(state.page - 1)
      : undefined;
  const hrefNext = cursor
    ? nextHref
    : getPageHref && state.hasNext
      ? getPageHref(state.page + 1)
      : undefined;

  // A step that cannot be taken stays in the tab order, marked disabled,
  // so focus is not lost from under a keyboard user at the last page.
  const step = (
    direction: "previous" | "next",
    enabled: boolean,
    href: string | undefined,
    go: (() => void) | undefined,
  ) => {
    const label = direction === "previous" ? previous : next;
    const look = stylex.props(
      s.item,
      s.step,
      itemSizes[size],
      !enabled && s.disabled,
      focus.ring,
    );
    const content = (
      <>
        {direction === "previous" && (
          <Icon icon={iconChevronLeft} size="sm" mirrorInRtl />
        )}
        <span {...stylex.props(s.stepText)}>{label}</span>
        {direction === "next" && (
          <Icon icon={iconChevronRight} size="sm" mirrorInRtl />
        )}
      </>
    );
    if (href !== undefined && enabled) {
      return renderLink({
        href,
        rel: direction === "previous" ? "prev" : "next",
        "aria-label": label,
        onClick: () => go?.(),
        ...look,
        children: content,
      });
    }
    return (
      <button
        type="button"
        aria-label={label}
        aria-disabled={enabled ? undefined : true}
        onClick={enabled ? go : undefined}
        {...look}
      >
        {content}
      </button>
    );
  };

  const pageItem = (item: PaginationItem) => {
    if (item.type === "ellipsis") {
      return (
        <li
          key={item.key}
          aria-hidden="true"
          {...stylex.props(s.ellipsis, itemSizes[size])}
        >
          …
        </li>
      );
    }
    const look = stylex.props(
      s.item,
      s.number,
      itemSizes[size],
      item.current && s.current,
      focus.ring,
    );
    const common = {
      "aria-label": pageLabel(item.page),
      ...(item.current ? { "aria-current": "page" as const } : {}),
    };
    const label = numbers.format(item.page);
    return (
      <li key={item.page}>
        {getPageHref !== undefined ? (
          renderLink({
            href: getPageHref(item.page),
            ...common,
            onClick: (event: MouseEvent<HTMLAnchorElement>) => {
              if (!event.defaultPrevented) {
                state.setPage(item.page);
              }
            },
            ...look,
            children: label,
          })
        ) : (
          <button
            type="button"
            {...common}
            onClick={() => state.setPage(item.page)}
            {...look}
          >
            {label}
          </button>
        )}
      </li>
    );
  };

  const compactText = !cursor && (
    <span {...stylex.props(s.pageOf, variant === "numbers" && s.compactOnly)}>
      {pageOf(state.page, state.pageCount)}
    </span>
  );

  let start: ReactNode = null;
  if (showSummary && !cursor && count !== undefined) {
    start = (
      <span {...stylex.props(s.summary)}>
        {summary(state.range.start, state.range.end, count)}
      </span>
    );
  }
  const sizeSelect = pageSizeOptions !== undefined &&
    pageSizeOptions.length > 0 && (
      <span {...stylex.props(s.sizeSelect)}>
        <Select
          aria-label={pageSizeLabel}
          size="sm"
          items={pageSizeOptions.map((n) => ({
            value: String(n),
            label: numbers.format(n),
          }))}
          value={String(state.pageSize)}
          onValueChange={(value) => {
            if (value === null) {
              return;
            }
            onPageSizeChange?.(Number(value));
            // A new size starts over at the first page.
            state.setPage(1);
          }}
          renderValue={(selected) =>
            `${pageSizeLabel}: ${selected[0]?.label ?? ""}`
          }
        />
      </span>
    );

  return (
    <nav aria-label={nav} {...stylex.props(s.root, xstyle)}>
      {(start !== null || sizeSelect) && (
        <span {...stylex.props(s.start)}>
          {start}
          {sizeSelect}
        </span>
      )}
      <span {...stylex.props(s.controls)}>
        {step("previous", canPrevious, hrefPrevious, goPrevious)}
        {variant === "numbers" && !cursor && (
          <ol {...stylex.props(s.list, s.wideOnly)}>
            {state.items.map(pageItem)}
          </ol>
        )}
        {(variant === "compact" || variant === "numbers") && compactText}
        {step("next", canNext, hrefNext, goNext)}
      </span>
    </nav>
  );
}

const narrow = "@container ivy-pagination (max-width: 479px)";

const s = stylex.create({
  root: {
    containerType: "inline-size",
    containerName: "ivy-pagination",
    // As wide as its container: the container query reads this width.
    width: "100%",
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: 16,
    rowGap: 8,
    minWidth: 0,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    color: color.textPrimary,
  },
  start: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 12,
    minWidth: 0,
  },
  summary: {
    fontSize: text.smallSize,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },
  sizeSelect: { display: "inline-flex", width: "auto", minWidth: 150 },
  controls: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    marginInlineStart: "auto",
  },
  list: {
    display: "flex",
    alignItems: "center",
    gap: 2,
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  wideOnly: { display: { default: "flex", [narrow]: "none" } },
  compactOnly: { display: { default: "none", [narrow]: "inline" } },
  item: {
    boxSizing: "border-box",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: "transparent",
    borderRadius: radius.control,
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceSelected,
    },
    color: color.textPrimary,
    fontFamily: "inherit",
    fontSize: "inherit",
    fontVariantNumeric: "tabular-nums",
    textDecoration: "none",
    cursor: "pointer",
    userSelect: "none",
    touchAction: "manipulation",
    WebkitTapHighlightColor: "transparent",
    transitionProperty: "background-color, color",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
  },
  // Every number is as wide as the widest, so the row does not shift as
  // 9 becomes 10.
  number: { paddingInline: 6 },
  step: { paddingInline: 8 },
  // In a narrow container the arrows carry the step alone; their names stay.
  stepText: { display: { default: "inline", [narrow]: "none" } },
  current: {
    borderColor: color.strokeStrong,
    backgroundColor: color.surfaceRaised,
    fontWeight: 600,
  },
  disabled: {
    backgroundColor: "transparent",
    color: color.textMuted,
    cursor: "not-allowed",
  },
  ellipsis: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    color: color.textMuted,
  },
  pageOf: {
    paddingInline: 8,
    fontSize: text.smallSize,
    color: color.textSecondary,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },
});

const itemSizes = stylex.create({
  sm: {
    minWidth: sizes.controlSm,
    height: sizes.controlSm,
    fontSize: text.smallSize,
  },
  md: { minWidth: sizes.controlMd, height: sizes.controlMd },
});
