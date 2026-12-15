"use client";

import * as stylex from "@stylexjs/stylex";
import { useId } from "react";

import { AppMark, appMarkSizes } from "./app-mark.tsx";
import type { AppMarkArt } from "./app-mark.tsx";
import { focus } from "./focus.ts";
import { useRenderLink } from "./link.tsx";
import type { RenderLink } from "./link.tsx";
import { media } from "./media.stylex.ts";
import { color, font, radius, text } from "./tokens.stylex.ts";

// A launcher: apps as tiles with their names under them, as a phone's home
// screen draws them. Four to a row on a phone; on a wider screen, larger
// tiles in columns that wrap. The first tile's edge lines up with the page's
// content edge, so the grid sits under the page's heading, not indented
// from it.

/** One app on the grid. */
export interface AppGridItem {
  /** The app's name, under its tile. */
  name: string;
  /** Where the app opens. */
  href: string;
  /** The app's mark, drawn on its tile. See AppMark. */
  mark?: AppMarkArt | undefined;
}

/** Apps under an optional heading, set apart from the section before. */
export interface AppGridSection {
  /** The section's heading, an `<h2>` that names its list. */
  label?: string;
  apps: ReadonlyArray<AppGridItem>;
}

export interface AppGridProps {
  /** The apps, as one grid or in sections, each under a line. */
  apps: ReadonlyArray<AppGridItem> | ReadonlyArray<AppGridSection>;
  /**
   * Names a grid that has no heading of its own.
   * @default "Apps"
   */
  label?: string;
  /**
   * Draws the tiles' links. Defaults to the nearest LinkProvider's, else a
   * plain `<a>`.
   */
  renderLink?: RenderLink;
  xstyle?: stylex.StyleXStyles;
}

const isSectioned = (
  apps: AppGridProps["apps"],
): apps is ReadonlyArray<AppGridSection> => {
  const first = apps[0];
  return first !== undefined && "apps" in first;
};

/**
 * A grid of app tiles, each a link with the app's mark above its name: a
 * launcher, for a page that is the way into several apps.
 */
export function AppGrid({
  apps,
  label = "Apps",
  renderLink,
  xstyle,
}: AppGridProps) {
  const sections: ReadonlyArray<AppGridSection> = isSectioned(apps)
    ? apps
    : [{ apps }];
  const id = useId();
  const draw = useRenderLink(renderLink);
  return (
    <div {...stylex.props(s.grid, xstyle)}>
      {sections.map((section, index) => {
        const headingId = `${id}-${index}`;
        return (
          <div
            // oxlint-disable-next-line react/no-array-index-key -- sections are given in order
            key={index}
            {...stylex.props(s.section, index > 0 && s.divided)}
          >
            {section.label !== undefined && (
              <h2 id={headingId} {...stylex.props(s.heading)}>
                {section.label}
              </h2>
            )}
            <ul
              {...(section.label === undefined
                ? { "aria-label": label }
                : { "aria-labelledby": headingId })}
              {...stylex.props(s.list, s.tiles)}
            >
              {section.apps.map((app) => (
                <li key={app.href} {...stylex.props(s.cell)}>
                  {draw({
                    href: app.href,
                    draggable: false,
                    ...stylex.props(s.entry, focus.ring),
                    children: (
                      <>
                        <AppMark
                          name={app.name}
                          mark={app.mark}
                          size={appMarkSizes["2xl"]}
                        />
                        <span {...stylex.props(s.name)}>{app.name}</span>
                      </>
                    ),
                  })}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

// The phone width: the window's, or the AppShell's the grid sits in.
const narrowWindow = "@media (max-width: 639px)";
const narrowShell = "@container ivy-shell (max-width: 639px)";

// A wide screen's tile and the column that holds it with its name: the
// column is wider than the tile, so the grid starts half the difference
// early and the first tile lines up with the content edge.
const wideTile = "80px";
const wideColumn = "112px";
// A phone's tile, four to a row. The grid reaches past both content edges
// by the room a column has beyond its tile, halved, so the outer tiles line
// up with the edges: (4 × tile + 3 × gap − width) / 6.
const phoneTile = "64px";
const phoneGap = "8px";
const phoneReach = `calc((4 * ${phoneTile} + 3 * ${phoneGap} - 100%) / 6)`;

const s = stylex.create({
  grid: { display: "flex", flexDirection: "column", gap: 32, minWidth: 0 },
  section: { display: "flex", flexDirection: "column", gap: 16 },
  divided: {
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.strokeSubtle,
  },
  heading: {
    margin: 0,
    fontSize: text.titleSize,
    lineHeight: text.titleLeading,
    letterSpacing: font.trackingHeading,
    fontWeight: 600,
    color: color.textPrimary,
  },
  list: {
    display: "grid",
    gridTemplateColumns: {
      default: `repeat(auto-fill, ${wideColumn})`,
      [narrowWindow]: "repeat(4, minmax(0, 1fr))",
      [narrowShell]: "repeat(4, minmax(0, 1fr))",
    },
    columnGap: {
      default: 16,
      [narrowWindow]: phoneGap,
      [narrowShell]: phoneGap,
    },
    rowGap: { default: 24, [narrowWindow]: 16, [narrowShell]: 16 },
    marginBlock: 0,
    marginInlineStart: {
      default: `calc((${wideTile} - ${wideColumn}) / 2)`,
      [narrowWindow]: phoneReach,
      [narrowShell]: phoneReach,
    },
    marginInlineEnd: {
      default: 0,
      [narrowWindow]: phoneReach,
      [narrowShell]: phoneReach,
    },
    padding: 0,
    listStyle: "none",
  },
  cell: { display: "grid", minWidth: 0 },
  entry: {
    display: "grid",
    justifyItems: "center",
    alignContent: "start",
    gap: { default: 12, [narrowWindow]: 8, [narrowShell]: 8 },
    minWidth: 0,
    paddingBlock: 8,
    paddingInline: 4,
    borderRadius: radius.card,
    color: color.textPrimary,
    textDecorationLine: "none",
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
      ":active": color.surfaceHover,
    },
    WebkitTapHighlightColor: "transparent",
    WebkitUserDrag: "none",
  },
  // The tiles' side, which every AppMark in the list takes.
  tiles: {
    "--ivy-app-mark-size": {
      default: wideTile,
      [narrowWindow]: phoneTile,
      [narrowShell]: phoneTile,
    },
  },
  // A long name ends in an ellipsis on its one line.
  name: {
    maxWidth: "100%",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: {
      default: text.bodySize,
      [narrowWindow]: text.smallSize,
      [narrowShell]: text.smallSize,
    },
    lineHeight: {
      default: text.bodyLeading,
      [narrowWindow]: text.smallLeading,
      [narrowShell]: text.smallLeading,
    },
    fontWeight: 500,
  },
});
