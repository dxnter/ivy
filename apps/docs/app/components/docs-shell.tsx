import {
  formatShortcut,
  isApplePlatform,
  AppShell,
  Badge,
  Button,
  CommandPalette,
  Kbd,
  Link,
} from "@dxnter/ui";
import type { Command } from "@dxnter/ui";
import { iconFileText, iconSearch } from "@dxnter/ui/icons";
import { media } from "@dxnter/ui/media.stylex";
import { color, space } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useSyncExternalStore, useState } from "react";
import type { ReactNode } from "react";

import type { SidebarItem, SidebarSection } from "../lib/navigation.ts";
import { ThemeToggle } from "./theme-toggle.tsx";

/** A page as search finds it. */
export interface SearchEntry {
  title: string;
  description: string | null;
  href: string;
  section: string;
}

const subscribe = () => () => {};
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
  search: Array<SearchEntry>;
  version: string;
  children: ReactNode;
}) {
  const apple = useSyncExternalStore(subscribe, isApplePlatform, () => false);
  const [open, setOpen] = useState(false);
  const commands: Array<Command> = search.map((entry) => ({
    id: entry.href,
    label: entry.title,
    section: entry.section,
    icon: iconFileText,
    href: entry.href,
    ...(entry.description === null ? {} : { subtitle: entry.description }),
  }));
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
            xstyle={s.search}
          >
            <span {...stylex.props(s.searchLabel)}>Search</span>
            <span aria-hidden="true" {...stylex.props(s.keys)}>
              {formatShortcut("$mod+K", apple).map((key) => (
                <Kbd key={key}>{key}</Kbd>
              ))}
            </span>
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
      <CommandPalette
        commands={commands}
        open={open}
        onOpenChange={setOpen}
        label="Search the docs"
        placeholder="Search pages"
        emptyMessage={(query) => `No page matches “${query}”`}
      />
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
    display: { default: "flex", [narrow]: "none", [media.coarse]: "none" },
    gap: space[1],
  },
  wide: { display: { default: "contents", [narrow]: "none" } },
});
