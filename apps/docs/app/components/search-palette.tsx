import { CommandPalette } from "@dxnter/ui";
import type { Command } from "@dxnter/ui";
import { iconFileText } from "@dxnter/ui/icons";
import { use } from "react";

// The search palette and the index it searches. Neither is part of a page:
// DocsShell loads this module, and this module the index, when a reader
// first reaches for search or the browser is idle.

/** A page as search finds it. */
export interface SearchEntry {
  title: string;
  description: string | null;
  href: string;
  section: string;
}

const indexes = new Map<string, Promise<Array<Command>>>();

/** The index at `href` as the palette's commands, fetched once. */
export function loadIndex(href: string): Promise<Array<Command>> {
  let index = indexes.get(href);
  if (index === undefined) {
    index = fetch(href)
      .then((response) => {
        if (!response.ok) {
          throw new Error(
            `Could not load the search index: ${response.status}`,
          );
        }
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- searchIndex in source.server.ts writes this file from SearchEntry values at build time.
        return response.json() as Promise<Array<SearchEntry>>;
      })
      .then((entries) =>
        entries.map((entry) => ({
          id: entry.href,
          label: entry.title,
          section: entry.section,
          icon: iconFileText,
          href: entry.href,
          ...(entry.description === null
            ? {}
            : { subtitle: entry.description }),
        })),
      )
      .catch(() => {
        // Search finds nothing this time and fetches again when next opened.
        indexes.delete(href);
        return [];
      });
    indexes.set(href, index);
  }
  return index;
}

/**
 * Search over every page. DocsShell owns the shortcut, so the palette has
 * none of its own: one press opens it, before this module has loaded too.
 */
export function SearchPalette({
  index,
  open,
  onOpenChange,
}: {
  /** The address of the search index. */
  index: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const commands = use(loadIndex(index));
  return (
    <CommandPalette
      commands={commands}
      open={open}
      onOpenChange={onOpenChange}
      shortcut={false}
      label="Search the docs"
      placeholder="Search pages"
      emptyMessage={(query) => `No page matches “${query}”`}
    />
  );
}
