"use client";

import * as stylex from "@stylexjs/stylex";
import { useEffect, useId, useRef, useState } from "react";
import type { MouseEvent, ReactNode, RefObject } from "react";
import { flushSync } from "react-dom";

import { Disclosure } from "./disclosure.tsx";
import { focus } from "./focus.ts";
import { media } from "./media.stylex.ts";
import { color, text } from "./tokens.stylex.ts";

/** One heading in a `TableOfContents`. */
export interface TableOfContentsItem {
  /** The heading's `id`, which its link goes to. */
  id: string;
  /** The heading's words. */
  label: ReactNode;
  /** The heading's level: 2 for an `<h2>`. */
  level: number;
}

export interface TableOfContentsProps {
  /**
   * The page's headings, in order. Rendered on the server with the page, so
   * the list is there from the first paint.
   */
  items?: ReadonlyArray<TableOfContentsItem>;
  /**
   * The element to read headings from, when there are no `items`: every
   * heading at one of `levels` with an `id`, read once it mounts. The list
   * is empty until then, so use it only for content drawn in the browser.
   */
  container?: RefObject<HTMLElement | null> | HTMLElement | null;
  /**
   * The heading levels to list. The first is drawn flush and each level
   * under it one step in.
   * @default [2, 3]
   */
  levels?: ReadonlyArray<number>;
  /**
   * Names the list, above it and in its landmark.
   * @default "On this page"
   */
  label?: string;
  xstyle?: stylex.StyleXStyles;
}

const defaultLevels: ReadonlyArray<number> = [2, 3];

/**
 * The headings of a long page, as links that scroll to each one, with the
 * section being read marked as the page scrolls. Put it in a column beside
 * the content; under 640px wide it folds into a `Disclosure` to place at the
 * top of the content instead. A link scrolls smoothly, or at once under
 * reduced motion, and puts the heading in the address without adding to
 * the history.
 */
export function TableOfContents({
  items: given,
  container,
  levels = defaultLevels,
  label = "On this page",
  xstyle,
}: TableOfContentsProps) {
  const read = useHeadings(given === undefined ? container : undefined, levels);
  const items = (given ?? read).filter((item) => levels.includes(item.level));
  const top = Math.min(...levels);
  const [active, pin] = useActiveHeading(items.map((item) => item.id));
  const [open, setOpen] = useState(false);
  const titleId = useId();

  if (items.length === 0) {
    return null;
  }

  const go = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    const heading = document.getElementById(id);
    if (!heading) {
      return;
    }
    event.preventDefault();
    // Folded first, so the heading's place is measured without the open list
    // above it.
    flushSync(() => setOpen(false));
    pin(id);
    const reduced =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    scrollToHeading(heading, reduced ? "auto" : "smooth");
    window.history.replaceState(window.history.state, "", `#${id}`);
    // Focus follows, so Tab and a screen reader go on from the heading.
    if (!heading.hasAttribute("tabindex")) {
      heading.setAttribute("tabindex", "-1");
    }
    heading.focus({ preventScroll: true });
  };

  const list = (
    <ul {...stylex.props(s.list)}>
      {items.map((item) => (
        <li key={item.id} {...stylex.props(s.item)}>
          <a
            href={`#${item.id}`}
            onClick={(event) => go(event, item.id)}
            {...(active === item.id
              ? { "aria-current": "location" as const }
              : {})}
            {...stylex.props(
              s.link,
              steps[Math.min(3, Math.max(0, item.level - top))],
              active === item.id && s.active,
              focus.ring,
            )}
          >
            {item.label}
          </a>
        </li>
      ))}
    </ul>
  );

  return (
    <nav aria-labelledby={titleId} {...stylex.props(s.nav, xstyle)}>
      <div {...stylex.props(s.wide)}>
        <p id={titleId} {...stylex.props(s.title)}>
          {label}
        </p>
        {list}
      </div>
      <Disclosure
        framed
        summary={label}
        open={open}
        onOpenChange={setOpen}
        xstyle={s.narrow}
      >
        {list}
      </Disclosure>
    </nav>
  );
}

/** The headings inside `container`, read once it mounts. */
function useHeadings(
  container: TableOfContentsProps["container"],
  levels: ReadonlyArray<number>,
): ReadonlyArray<TableOfContentsItem> {
  const [read, setRead] = useState<ReadonlyArray<TableOfContentsItem>>([]);
  const selector = levels.map((level) => `h${level}[id]`).join(",");
  useEffect(() => {
    const element =
      container != null && "current" in container
        ? container.current
        : container;
    if (!element || selector === "") {
      return;
    }
    const headings = Array.from(
      element.querySelectorAll<HTMLElement>(selector),
      (heading) => ({
        id: heading.id,
        label: heading.textContent.trim(),
        level: Number(heading.tagName.slice(1)),
      }),
    );
    // oxlint-disable-next-line react/set-state-in-effect -- the headings can be read only once the container is in the document
    setRead(headings);
  }, [container, selector]);
  return read;
}

/**
 * The id of the heading whose section is being read, and a way to mark one
 * at once, as a click does, until the scroll it starts comes to rest.
 */
function useActiveHeading(
  ids: ReadonlyArray<string>,
): [string | null, (id: string) => void] {
  const [active, setActive] = useState<string | null>(null);
  // While a link's scroll runs, the sections it passes are not marked.
  const pinned = useRef<(() => void) | null>(null);
  const key = ids.join("\n");

  useEffect(() => {
    const headings = key
      .split("\n")
      .map((id) => (id === "" ? null : document.getElementById(id)))
      .filter((heading): heading is HTMLElement => heading !== null);
    const first = headings[0];
    if (first === undefined || typeof IntersectionObserver === "undefined") {
      return;
    }
    const root = scrollRootOf(first);
    // The observer watches headings cross the top quarter of the scroll
    // area; which one is marked comes from where they all are, so the mark
    // never flickers between two close headings.
    const observer = new IntersectionObserver(
      () => {
        if (pinned.current === null) {
          setActive(readingAt(headings, root));
        }
      },
      { root, rootMargin: "0px 0px -75% 0px" },
    );
    for (const heading of headings) {
      observer.observe(heading);
    }
    return () => observer.disconnect();
  }, [key]);

  useEffect(() => () => pinned.current?.(), []);

  const pin = (id: string) => {
    pinned.current?.();
    setActive(id);
    const heading = document.getElementById(id);
    const root = heading ? scrollRootOf(heading) : null;
    const target: HTMLElement | Window = root ?? window;
    let timer: ReturnType<typeof setTimeout>;
    const release = () => {
      clearTimeout(timer);
      target.removeEventListener("scroll", settle);
      pinned.current = null;
    };
    // The scroll has ended once it has been still for a moment.
    function settle() {
      clearTimeout(timer);
      timer = setTimeout(release, 120);
    }
    timer = setTimeout(release, 300);
    target.addEventListener("scroll", settle, { passive: true });
    pinned.current = release;
  };

  return [active, pin];
}

/**
 * Brings a heading to the top of the area it scrolls in, short of its
 * `scroll-margin-top`. Inside a scrolling element only that element moves,
 * so a page around it stays where it is.
 */
function scrollToHeading(heading: HTMLElement, behavior: ScrollBehavior) {
  const root = scrollRootOf(heading);
  if (root === null) {
    heading.scrollIntoView({ behavior, block: "start" });
    return;
  }
  const margin = Number.parseFloat(getComputedStyle(heading).scrollMarginTop);
  root.scrollTo({
    top:
      root.scrollTop +
      heading.getBoundingClientRect().top -
      root.getBoundingClientRect().top -
      (Number.isNaN(margin) ? 0 : margin),
    behavior,
  });
}

/** The nearest ancestor that scrolls, or null for the page itself. */
function scrollRootOf(element: HTMLElement): HTMLElement | null {
  for (
    let parent = element.parentElement;
    parent && parent !== document.body && parent !== document.documentElement;
    parent = parent.parentElement
  ) {
    const overflow = getComputedStyle(parent).overflowY;
    if (overflow === "auto" || overflow === "scroll") {
      return parent;
    }
  }
  return null;
}

/**
 * The last heading above the reading line, a quarter of the way down the
 * scroll area; before the first reaches it, the first while it is in view.
 */
function readingAt(
  headings: ReadonlyArray<HTMLElement>,
  root: HTMLElement | null,
): string | null {
  const box = root
    ? root.getBoundingClientRect()
    : { top: 0, bottom: window.innerHeight, height: window.innerHeight };
  const line = box.top + box.height / 4;
  let reading: string | null = null;
  for (const heading of headings) {
    if (heading.getBoundingClientRect().top <= line) {
      reading = heading.id;
    }
  }
  const first = headings[0];
  if (
    reading === null &&
    first !== undefined &&
    first.getBoundingClientRect().top < box.bottom
  ) {
    return first.id;
  }
  return reading;
}

// Ivy's phone width, the same as useNarrow's, by the window or by an
// AppShell's own width.
const narrowWindow = "@media (max-width: 639px)";
const narrowShell = "@container ivy-shell (max-width: 639px)";

const s = stylex.create({
  nav: { minWidth: 0 },
  wide: {
    display: { default: "flex", [narrowWindow]: "none", [narrowShell]: "none" },
    flexDirection: "column",
    gap: 8,
  },
  narrow: {
    display: {
      default: "none",
      [narrowWindow]: "block",
      [narrowShell]: "block",
    },
  },
  title: {
    margin: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    fontWeight: 600,
    color: color.textPrimary,
  },
  // A hairline down the start, which the marked link's bar sits on.
  list: {
    display: "flex",
    flexDirection: "column",
    margin: 0,
    padding: 0,
    listStyle: "none",
    borderInlineStartWidth: 1,
    borderInlineStartStyle: "solid",
    borderInlineStartColor: color.strokeSubtle,
  },
  item: { display: "flex", minWidth: 0 },
  link: {
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    flexGrow: 1,
    minWidth: 0,
    minHeight: { default: 28, [media.coarse]: 44 },
    paddingBlock: 4,
    paddingInlineEnd: 4,
    marginInlineStart: -1,
    borderInlineStartWidth: 2,
    borderInlineStartStyle: "solid",
    borderInlineStartColor: "transparent",
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    textDecoration: "none",
    overflowWrap: "anywhere",
    color: {
      default: color.textSecondary,
      ":hover": { default: null, [media.hover]: color.textPrimary },
      ":active": color.textPrimary,
    },
    WebkitTapHighlightColor: "transparent",
  },
  // The weight stays, so marking a heading never rewraps it.
  active: {
    color: color.textPrimary,
    borderInlineStartColor: color.accentSolid,
  },
});

// Each level under the first steps in by 12px.
const depths = stylex.create({
  first: { paddingInlineStart: 12 },
  second: { paddingInlineStart: 24 },
  third: { paddingInlineStart: 36 },
  fourth: { paddingInlineStart: 48 },
});
const steps = [depths.first, depths.second, depths.third, depths.fourth];
