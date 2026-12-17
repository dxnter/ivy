import {
  AppShell,
  Badge,
  Button,
  Link,
  ShortcutKeys,
  useShortcut,
} from "@dxnter/ui";
import { iconSearch } from "@dxnter/ui/icons";
import { media } from "@dxnter/ui/media.stylex";
import { color, space } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { lazy, Suspense, useEffect, useState } from "react";
import type { ReactNode } from "react";

import type { SidebarItem, SidebarSection } from "../lib/navigation.ts";
import { ThemeToggle } from "./theme-toggle.tsx";

// Search is not part of any page: the palette and the index of every page
// load when the browser is idle, or sooner when the pointer or focus reaches
// the search button, so that the first open is as quick as the rest.
const loadSearch = () => import("./search-palette.tsx");
const SearchPalette = lazy(() =>
  loadSearch().then((module) => ({ default: module.SearchPalette })),
);
const preloadSearch = (index: string) =>
  void loadSearch().then((module) => module.loadIndex(index));

const narrow = "@media (max-width: 720px)";

/**
 * The frame of every page: the site's areas as tabs in the top bar, the
 * sidebar of the area being read, and search, the version, the repository
 * and the theme.
 */
export function DocsShell({
  areas,
  nav,
  search,
  version,
  children,
}: {
  areas: Array<SidebarItem>;
  nav: Array<SidebarSection>;
  /** The address of the search index. */
  search: string;
  version: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // The palette mounts the first time it opens and stays mounted, so that
  // closing it plays its transition.
  const [opened, setOpened] = useState(false);
  if (open && !opened) {
    setOpened(true);
  }
  useShortcut("$mod+K", () => setOpen((now) => !now));
  useEffect(() => {
    const preload = () => preloadSearch(search);
    if (typeof requestIdleCallback === "function") {
      const id = requestIdleCallback(preload, { timeout: 4000 });
      return () => cancelIdleCallback(id);
    }
    const timer = setTimeout(preload, 2000);
    return () => clearTimeout(timer);
  }, [search]);
  return (
    <AppShell
      brand={{
        mark: <img src="/mark.svg" alt="" width={24} height={24} />,
        name: "Ivy",
      }}
      areas={areas}
      areasLabel="Sections of the docs"
      nav={nav}
      layout="sidebar"
      navLabel="Documentation"
      actions={
        <div {...stylex.props(s.actions)}>
          <Button
            size="sm"
            icon={iconSearch}
            onClick={() => setOpen(true)}
            onPointerEnter={() => preloadSearch(search)}
            onFocus={() => preloadSearch(search)}
            xstyle={s.search}
          >
            <span {...stylex.props(s.searchLabel)}>Search</span>
            <ShortcutKeys
              shortcut="$mod+K"
              aria-hidden="true"
              xstyle={s.keys}
            />
          </Button>
          <span {...stylex.props(s.wide)}>
            <Badge variant="outline">{version}</Badge>
          </span>
          <span {...stylex.props(s.wide)}>
            <Link
              href="https://github.com/dxnter/ivy"
              variant="standalone"
              tone="muted"
              size="sm"
            >
              GitHub
            </Link>
          </span>
          <ThemeToggle />
        </div>
      }
    >
      {children}
      {opened && (
        <Suspense fallback={null}>
          <SearchPalette index={search} open={open} onOpenChange={setOpen} />
        </Suspense>
      )}
    </AppShell>
  );
}

const s = stylex.create({
  actions: { display: "flex", alignItems: "center", gap: space[3] },
  search: {
    minWidth: { default: 200, [narrow]: 0 },
    justifyContent: "space-between",
  },
  searchLabel: { flexGrow: 1, textAlign: "start", color: color.textMuted },
  keys: {
    display: {
      default: "inline-grid",
      [narrow]: "none",
      [media.coarse]: "none",
    },
    gap: space[1],
  },
  wide: { display: { default: "contents", [narrow]: "none" } },
});
