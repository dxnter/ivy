"use client";

import * as stylex from "@stylexjs/stylex";
import { useId, useMemo, useState } from "react";

import {
  Highlighted,
  matchCommand,
  useRegisteredCommands,
} from "./command-palette.tsx";
import type { Command, MatchRange } from "./command-palette.tsx";
import { Dialog } from "./dialog.tsx";
import { EmptyState } from "./empty-state.tsx";
import { iconCommand } from "./icon-set.ts";
import { Kbd } from "./kbd.tsx";
import { SearchField } from "./search-field.tsx";
import { formatShortcut, useShortcut } from "./shortcut.ts";
import { color, text } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

export interface ShortcutsDialogProps {
  /**
   * Opens and closes the dialog while no text field has focus; false for
   * none, when something else opens it.
   * @default "?"
   */
  shortcut?: string | false;
  /** Whether it is open, when controlled. */
  open?: boolean;
  /** Called when it opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /**
   * Names the dialog.
   * @default "Keyboard shortcuts"
   */
  title?: string;
}

interface Row {
  command: Command;
  ranges: ReadonlyArray<MatchRange>;
  /** The labels of the pages above it, as the palette shows them. */
  path: Array<string>;
  score: number;
}

/**
 * Lists every keyboard shortcut the app has registered with
 * CommandProvider, grouped by section and searchable. It opens with "?"
 * when no text field has focus. Only commands with a `shortcut` appear,
 * and disabled ones, whose shortcuts are not bound, are left out. On a
 * phone it comes up from the bottom, as Dialog does.
 */
export function ShortcutsDialog({
  shortcut = "?",
  open: own,
  onOpenChange,
  title = "Keyboard shortcuts",
}: ShortcutsDialogProps) {
  const commands = useRegisteredCommands();
  const [selfOpen, setSelfOpen] = useState(false);
  const open = own ?? selfOpen;
  const setOpen = (next: boolean) => {
    if (own === undefined) {
      setSelfOpen(next);
    }
    onOpenChange?.(next);
  };
  useShortcut(shortcut || null, () => setOpen(!open));
  const [query, setQuery] = useState("");
  const headingId = useId();

  const listed = useMemo(
    () =>
      commands.filter(
        (command) => command.shortcut !== undefined && !command.disabled,
      ),
    [commands],
  );

  const sections = useMemo(() => {
    const byId = new Map(commands.map((command) => [command.id, command]));
    const q = query.trim();
    const groups = new Map<string, Array<Row>>();
    for (const command of listed) {
      const hit = matchCommand(command, q);
      if (!hit) {
        continue;
      }
      // A command on a page of the palette sits in the section of the page
      // above it, and is named with that page's label before its own.
      const path: Array<string> = [];
      let owner = command;
      while (owner.section === undefined && owner.parent !== undefined) {
        const up = byId.get(owner.parent);
        if (!up) {
          break;
        }
        path.unshift(up.label);
        owner = up;
      }
      const key = owner.section ?? "";
      const rows = groups.get(key) ?? [];
      rows.push({
        command,
        ranges: hit.ranges,
        path,
        score: hit.score + (command.priority ?? 0),
      });
      groups.set(key, rows);
    }
    const ordered = [...groups.entries()].map(([label, rows]) => ({
      label,
      rows: q === "" ? rows : rows.toSorted((a, b) => b.score - a.score),
      best: Math.max(...rows.map((row) => row.score)),
    }));
    // Sections keep the order they were declared in until something is
    // typed; then the one with the best match comes first.
    return q === "" ? ordered : ordered.toSorted((a, b) => b.best - a.best);
  }, [commands, listed, query]);

  const count = sections.reduce((n, section) => n + section.rows.length, 0);

  return (
    <Dialog
      title={title}
      open={open}
      onOpenChange={(next) => setOpen(next)}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) {
          setQuery("");
        }
      }}
    >
      {listed.length === 0 ? (
        <EmptyState
          size="sm"
          icon={iconCommand}
          title="No keyboard shortcuts"
          titleAs="p"
        />
      ) : (
        <>
          <div {...stylex.props(s.search)}>
            <SearchField
              aria-label="Search shortcuts"
              placeholder="Search shortcuts…"
              value={query}
              onValueChange={setQuery}
            />
          </div>
          <div role="status" {...stylex.props(visuallyHidden.text)}>
            {query.trim() === ""
              ? ""
              : count === 1
                ? "1 shortcut"
                : `${count} shortcuts`}
          </div>
          {count === 0 && (
            <p {...stylex.props(s.empty)}>Nothing found for “{query.trim()}”</p>
          )}
          {sections.map((section, index) => (
            <section
              key={section.label || `#${index}`}
              {...(section.label === ""
                ? {}
                : { "aria-labelledby": `${headingId}-${index}` })}
              {...stylex.props(s.section)}
            >
              {section.label !== "" && (
                <h3 id={`${headingId}-${index}`} {...stylex.props(s.heading)}>
                  {section.label}
                </h3>
              )}
              <ul {...stylex.props(s.list)}>
                {section.rows.map((row) => (
                  <li key={row.command.id} {...stylex.props(s.row)}>
                    <span {...stylex.props(s.label)}>
                      {row.path.length > 0 && (
                        <span {...stylex.props(s.path)}>
                          {row.path.join(" › ")} ›{" "}
                        </span>
                      )}
                      <Highlighted
                        text={row.command.label}
                        ranges={row.ranges}
                      />
                    </span>
                    <span {...stylex.props(s.keys)}>
                      {formatShortcut(row.command.shortcut ?? "").map((key) => (
                        <Kbd key={key}>{key}</Kbd>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </Dialog>
  );
}

const s = stylex.create({
  // The search stays at the top of the dialog's body while the list
  // scrolls beneath it.
  search: {
    position: "sticky",
    top: 0,
    zIndex: 1,
    marginTop: -12,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: color.surfaceOverlay,
  },
  empty: {
    margin: 0,
    paddingBlock: 28,
    textAlign: "center",
    fontSize: text.smallSize,
    color: color.textMuted,
  },
  section: { display: "flex", flexDirection: "column" },
  heading: {
    margin: 0,
    paddingTop: 12,
    paddingBottom: 4,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
  },
  list: { margin: 0, padding: 0, listStyle: "none" },
  row: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    minHeight: 36,
    borderBottomWidth: { default: 1, ":last-child": 0 },
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
  },
  label: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  path: { color: color.textMuted },
  keys: { display: "flex", gap: 4, flexShrink: 0 },
});
