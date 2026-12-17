"use client";

import {
  Autocomplete as BaseAutocomplete,
  Dialog as BaseDialog,
} from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactElement, ReactNode } from "react";

import { focus } from "./focus.ts";
import { iconChevronLeft, iconChevronRight, iconSearch } from "./icon-set.ts";
import { Icon, renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { Kbd } from "./kbd.tsx";
import { useRenderLink } from "./link.tsx";
import { media } from "./media.stylex.ts";
import { overlay } from "./overlay.ts";
import { offstage, popup } from "./popup.ts";
import {
  ariaShortcut,
  formatShortcut,
  matchShortcut,
  useShortcut,
} from "./shortcut.ts";
import { Spinner } from "./spinner.tsx";
import { usePortalContainer } from "./theme-scope.tsx";
import { motion, color, radius, shadow, text } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

/** Something the palette can do, or a page of more commands. */
export interface Command {
  /**
   * Unique among the palette's commands. Another command's `parent` names
   * it to be listed on its page.
   */
  id: string;
  /**
   * Its name in the list, such as "Create project". What is typed matches
   * the label first, then `keywords` and `subtitle`.
   */
  label: string;
  /** The heading it is listed under. */
  section?: string;
  /** A 16px icon before the label: an icon from the set, or an element. */
  icon?: IconSlot;
  /** Quiet words after the label, such as where it goes or what it acts on. */
  subtitle?: string;
  /** Shown beside it, and with CommandProvider bound to it on the page. */
  shortcut?: string;
  /** Other words that should find it: synonyms, old names. */
  keywords?: ReadonlyArray<string>;
  /** Goes here when chosen, through the nearest LinkProvider's router. */
  href?: string;
  /** Runs when chosen. */
  perform?: () => void;
  /** The id of the command whose page lists this one. */
  parent?: string;
  /**
   * Higher comes first in its section, before anything is typed.
   * @default 0
   */
  priority?: number;
  /**
   * Lists it, dimmed, but it cannot be chosen, and its shortcut is not
   * bound.
   */
  disabled?: boolean;
  /** Keeps the palette open after it runs, as for a toggle. */
  keepOpen?: boolean;
}

/** A command's place in the text a person typed, for highlighting. */
export type MatchRange = readonly [start: number, end: number];

/** What a query is compared with: itself in lower case, and its word starts. */
interface Matcher {
  q: string;
  wordPattern: RegExp;
}

// Typing matches one query against every command's label, keywords and
// subtitle, so the matcher is built once per query, not once per text.
let lastMatcher: Matcher | undefined;

function matcherFor(query: string): Matcher {
  const q = query.trim().toLowerCase();
  if (lastMatcher?.q !== q) {
    lastMatcher = {
      q,
      wordPattern: new RegExp(
        `(^|[\\s\\-_/.])${q.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)}`,
      ),
    };
  }
  return lastMatcher;
}

// The words of each text, for initials, kept across keystrokes. Labels,
// keywords and subtitles are few; the cache starts over past a limit.
const wordCache = new Map<string, Array<RegExpExecArray>>();

function wordsOf(text: string): Array<RegExpExecArray> {
  let words = wordCache.get(text);
  if (!words) {
    if (wordCache.size >= 2000) {
      wordCache.clear();
    }
    words = [...text.matchAll(/[a-z0-9]+/g)];
    wordCache.set(text, words);
  }
  return words;
}

/**
 * How well `query` matches `text`, and where: an exact match scores
 * highest, then a prefix, the start of a word, the initials of the words,
 * anywhere inside, and last the letters in order with gaps. Null when the
 * letters are not all there in order.
 */
export function matchText(
  query: string,
  text: string,
): { score: number; ranges: Array<MatchRange> } | null {
  const { q, wordPattern } = matcherFor(query);
  const t = text.toLowerCase();
  if (q === "") {
    return { score: 0, ranges: [] };
  }
  if (t === q) {
    return { score: 1000, ranges: [[0, t.length]] };
  }
  if (t.startsWith(q)) {
    return { score: 900 - (t.length - q.length), ranges: [[0, q.length]] };
  }
  const wordStart = wordPattern.exec(t);
  if (wordStart) {
    const start = wordStart.index + (wordStart[1]?.length ?? 0);
    return { score: 800 - start, ranges: [[start, start + q.length]] };
  }
  // Initials: "np" finds "New project".
  const words = wordsOf(t);
  if (q.length > 1 && q.length <= words.length) {
    const initials = words.map((w) => w[0][0]).join("");
    const at = initials.indexOf(q);
    if (at !== -1) {
      return {
        score: 700 - at,
        ranges: words
          .slice(at, at + q.length)
          .map((w) => [w.index ?? 0, (w.index ?? 0) + 1] as const),
      };
    }
  }
  const inside = t.indexOf(q);
  if (inside !== -1) {
    return { score: 600 - inside, ranges: [[inside, inside + q.length]] };
  }
  // The letters in order, closer together scoring higher.
  const ranges: Array<[number, number]> = [];
  let from = 0;
  let gaps = 0;
  for (const char of q) {
    if (char === " ") {
      continue;
    }
    const at = t.indexOf(char, from);
    if (at === -1) {
      return null;
    }
    gaps += at - from;
    const last = ranges.at(-1);
    if (last && last[1] === at) {
      last[1] = at + 1;
    } else {
      ranges.push([at, at + 1]);
    }
    from = at + 1;
  }
  return { score: Math.max(1, 400 - gaps * 10 - ranges.length * 20), ranges };
}

/** How well a command matches: its label first, then keywords and subtitle. */
export function matchCommand(
  command: Command,
  query: string,
): { score: number; ranges: Array<MatchRange> } | null {
  const label = matchText(query, command.label);
  let best = label;
  for (const keyword of command.keywords ?? []) {
    const hit = matchText(query, keyword);
    if (hit && (!best || hit.score * 0.9 > best.score)) {
      best = { score: hit.score * 0.9, ranges: label?.ranges ?? [] };
    }
  }
  if (command.subtitle) {
    const hit = matchText(query, command.subtitle);
    if (hit && hit.score >= 600 && (!best || hit.score * 0.6 > best.score)) {
      best = { score: hit.score * 0.6, ranges: label?.ranges ?? [] };
    }
  }
  return best;
}

interface CommandContextValue {
  commands: ReadonlyArray<Command>;
  register: (key: string, commands: ReadonlyArray<Command>) => void;
  unregister: (key: string) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
}

const CommandContext = createContext<CommandContextValue | null>(null);

// One empty list, so a palette with no commands keeps the same one each render.
const noCommands: ReadonlyArray<Command> = [];

export interface CommandProviderProps {
  /**
   * Opens and closes the palette; false for none.
   * @default "$mod+K"
   */
  shortcut?: string | false;
  /**
   * Runs a command when its own shortcut is pressed.
   * @default true
   */
  bindShortcuts?: boolean;
  children: ReactNode;
}

/**
 * Holds the commands every part of the app registers, opens the palette
 * with $mod+K, and runs a command when its own shortcut is pressed. Put a
 * CommandPalette anywhere inside it.
 */
export function CommandProvider({
  shortcut = "$mod+K",
  bindShortcuts = true,
  children,
}: CommandProviderProps) {
  const [sets, setSets] = useState<ReadonlyMap<string, ReadonlyArray<Command>>>(
    new Map(),
  );
  const [open, setOpen] = useState(false);
  const register = useCallback((key: string, list: ReadonlyArray<Command>) => {
    setSets((current) => new Map(current).set(key, list));
  }, []);
  const unregister = useCallback((key: string) => {
    setSets((current) => {
      const next = new Map(current);
      next.delete(key);
      return next;
    });
  }, []);
  const commands = useMemo(() => [...sets.values()].flat(), [sets]);
  useShortcut(shortcut || null, () => setOpen((now) => !now));

  const latestCommands = useEffectEvent(() => commands);
  useEffect(() => {
    if (!bindShortcuts) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) {
        return;
      }
      const typing =
        event.target instanceof Element &&
        event.target.closest("input, textarea, select, [contenteditable]") !==
          null;
      for (const command of latestCommands()) {
        if (!command.shortcut || command.disabled || !command.perform) {
          continue;
        }
        if (!matchShortcut(event, command.shortcut)) {
          continue;
        }
        if (typing && !/\$mod|ctrl|meta|alt/i.test(command.shortcut)) {
          continue;
        }
        event.preventDefault();
        command.perform();
        return;
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [bindShortcuts]);

  const value = useMemo(
    () => ({ commands, register, unregister, open, setOpen }),
    [commands, register, unregister, open],
  );
  return (
    <CommandContext.Provider value={value}>{children}</CommandContext.Provider>
  );
}

/**
 * Adds commands while the component is mounted, such as a page's own
 * actions, and takes them away when it goes. Pass a list that keeps its
 * identity between renders, from useMemo or outside the component.
 */
export function useRegisterCommands(commands: ReadonlyArray<Command>): void {
  const context = useContext(CommandContext);
  const key = useId();
  const register = context?.register;
  const unregister = context?.unregister;
  useEffect(() => {
    if (!register || !unregister) {
      return;
    }
    register(key, commands);
    return () => unregister(key);
  }, [register, unregister, key, commands]);
}

/**
 * The commands registered with the nearest CommandProvider, for a view of
 * them other than the palette, such as ShortcutsDialog. Empty outside a
 * provider.
 */
export function useRegisteredCommands(): ReadonlyArray<Command> {
  return useContext(CommandContext)?.commands ?? noCommands;
}

/** The palette's state, from `useCommandPalette`. */
export interface CommandPaletteControls {
  open: boolean;
  setOpen: (open: boolean) => void;
  toggle: () => void;
}

/** Opens and closes the palette from anywhere inside CommandProvider. */
export function useCommandPalette(): CommandPaletteControls {
  const context = useContext(CommandContext);
  if (!context) {
    throw new Error("useCommandPalette must be inside a CommandProvider");
  }
  const { open, setOpen } = context;
  return { open, setOpen, toggle: () => setOpen(!open) };
}

export interface CommandPaletteProps {
  /** The commands. Defaults to the ones registered with CommandProvider. */
  commands?: ReadonlyArray<Command>;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /**
   * Opens the palette when no CommandProvider does. Defaults to $mod+K
   * outside a provider; false for none.
   */
  shortcut?: string | false;
  /**
   * Names the palette.
   * @default "Command palette"
   */
  label?: string;
  placeholder?: string;
  /** What to say when nothing matches. Gets what was typed. */
  emptyMessage?: (query: string) => ReactNode;
  /** The typed text, to control it, such as to load commands as it changes. */
  query?: string;
  onQueryChange?: (query: string) => void;
  /** Shows a spinner while commands for the query load. */
  loading?: boolean;
  /** Called with every command chosen, after it runs. */
  onSelect?: (command: Command) => void;
  /** Hides the hints at the bottom. */
  hideFooter?: boolean;
  xstyle?: stylex.StyleXStyles;
}

interface Section {
  label: string;
  items: Array<Row>;
}

interface Row {
  command: Command;
  ranges: ReadonlyArray<MatchRange>;
  /** The labels of the pages above it, when found from the top. */
  path: Array<string>;
  hasChildren: boolean;
}

/** Text with the ranges a search matched drawn in bold, as the palette does. */
export function Highlighted({
  text: label,
  ranges,
}: {
  text: string;
  ranges: ReadonlyArray<MatchRange>;
}) {
  if (ranges.length === 0) {
    return <>{label}</>;
  }
  const parts: Array<ReactNode> = [];
  let at = 0;
  for (const [start, end] of ranges) {
    if (start > at) {
      parts.push(label.slice(at, start));
    }
    parts.push(
      <mark key={start} {...stylex.props(popup.match)}>
        {label.slice(start, end)}
      </mark>,
    );
    at = end;
  }
  parts.push(label.slice(at));
  return <>{parts}</>;
}

/**
 * Finds and runs any command by typing: a modal search over the app's
 * actions and places, grouped into sections, with pages of more commands
 * under some. Arrow keys move, Enter runs, Backspace on an empty search
 * goes back a page and Escape clears the search, then goes back, then
 * closes. On a phone it opens from the top, full width.
 */
export function CommandPalette({
  commands: own,
  open: ownOpen,
  onOpenChange,
  shortcut,
  label = "Command palette",
  placeholder,
  emptyMessage = (query) => `Nothing found for “${query}”`,
  query: ownQuery,
  onQueryChange,
  loading = false,
  onSelect,
  hideFooter = false,
  xstyle,
}: CommandPaletteProps) {
  const context = useContext(CommandContext);
  const container = usePortalContainer();
  const renderLink = useRenderLink();
  const [selfOpen, setSelfOpen] = useState(false);
  const open = ownOpen ?? context?.open ?? selfOpen;
  const setOpen = (next: boolean) => {
    if (ownOpen === undefined) {
      if (context) {
        context.setOpen(next);
      } else {
        setSelfOpen(next);
      }
    }
    onOpenChange?.(next);
  };
  useShortcut(
    context ? null : shortcut === undefined ? "$mod+K" : shortcut || null,
    () => setOpen(!open),
  );

  const [selfQuery, setSelfQuery] = useState("");
  const query = ownQuery ?? selfQuery;
  const setQuery = (next: string) => {
    setSelfQuery(next);
    onQueryChange?.(next);
  };
  const [stack, setStack] = useState<Array<string>>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const hintId = useId();

  const all = own ?? context?.commands ?? noCommands;
  const byId = useMemo(() => new Map(all.map((c) => [c.id, c])), [all]);
  const page = stack.at(-1);
  const parentCommand = page === undefined ? undefined : byId.get(page);
  // "Assign to…" reads "Search assign to…", not "assign to……".
  const pageName = parentCommand?.label.replace(/(…|\.\.\.)$/, "");
  const hasChildren = useMemo(() => {
    const parents = new Set(all.map((c) => c.parent).filter(Boolean));
    return (id: string) => parents.has(id);
  }, [all]);

  const pathOf = useCallback(
    (command: Command): Array<string> => {
      const path: Array<string> = [];
      let up =
        command.parent === undefined ? undefined : byId.get(command.parent);
      while (up && up.id !== page) {
        path.unshift(up.label);
        up = up.parent === undefined ? undefined : byId.get(up.parent);
      }
      return path;
    },
    [byId, page],
  );

  const sections = useMemo((): Array<Section> => {
    const q = query.trim();
    // Below the current page: its children, or with a search from the top,
    // every command at any depth.
    const isUnder = (command: Command): boolean => {
      if (q !== "" && page === undefined) {
        return true;
      }
      if (q !== "") {
        let up = command.parent;
        while (up !== undefined) {
          if (up === page) {
            return true;
          }
          up = byId.get(up)?.parent;
        }
        return false;
      }
      return command.parent === page;
    };
    const rows: Array<Row & { score: number }> = [];
    for (const command of all) {
      if (!isUnder(command)) {
        continue;
      }
      const hit =
        q === ""
          ? { score: command.priority ?? 0, ranges: [] }
          : matchCommand(command, q);
      if (!hit) {
        continue;
      }
      rows.push({
        command,
        ranges: hit.ranges,
        path: q === "" ? [] : pathOf(command),
        hasChildren: hasChildren(command.id),
        score:
          q === ""
            ? (command.priority ?? 0)
            : hit.score + (command.priority ?? 0),
      });
    }
    const groups = new Map<string, Array<Row & { score: number }>>();
    for (const row of rows) {
      // A command on a page sits in the section of the page above it.
      let owner: Command | undefined = row.command;
      while (
        owner &&
        owner.section === undefined &&
        owner.parent !== undefined
      ) {
        owner = byId.get(owner.parent);
      }
      const key = owner?.section ?? "";
      const list = groups.get(key) ?? [];
      list.push(row);
      groups.set(key, list);
    }
    const ordered = [...groups.entries()].map(([sectionLabel, list]) => ({
      label: sectionLabel,
      items: list.sort((a, b) => b.score - a.score),
      best: Math.max(...list.map((r) => r.score)),
    }));
    // Before typing, sections keep the order they were declared in; while
    // searching, the section with the best match comes first.
    if (q !== "") {
      ordered.sort((a, b) => b.best - a.best);
    }
    return ordered;
  }, [all, query, page, byId, pathOf, hasChildren]);

  const count = sections.reduce((n, section) => n + section.items.length, 0);

  const reset = () => {
    setStack([]);
    setQuery("");
  };

  const choose = (row: Row) => {
    const { command } = row;
    if (command.disabled) {
      return;
    }
    if (row.hasChildren) {
      setStack((s) => [...s, command.id]);
      setQuery("");
      inputRef.current?.focus();
      return;
    }
    command.perform?.();
    onSelect?.(command);
    if (!command.keepOpen) {
      setOpen(false);
    }
  };

  const back = () => {
    setStack((s) => s.slice(0, -1));
    inputRef.current?.focus();
  };

  const itemStyle = (state: BaseAutocomplete.Item.State) =>
    stylex.props(
      popup.item,
      popup.itemPlain,
      s.item,
      state.highlighted && popup.highlighted,
      state.disabled && popup.disabled,
    );

  const renderRow = (row: Row) => {
    const { command } = row;
    const body = (
      <>
        {command.icon !== undefined && (
          <span aria-hidden="true" {...stylex.props(popup.icon)}>
            {renderIcon(command.icon, "md")}
          </span>
        )}
        <span {...stylex.props(s.text)}>
          {row.path.length > 0 && (
            <span {...stylex.props(s.path)}>{row.path.join(" › ")} › </span>
          )}
          <span {...stylex.props(s.label)}>
            <Highlighted text={command.label} ranges={row.ranges} />
          </span>
          {command.subtitle && (
            <span {...stylex.props(s.subtitle)}>{command.subtitle}</span>
          )}
        </span>
        {command.shortcut && (
          <span aria-hidden="true" {...stylex.props(s.keys)}>
            {formatShortcut(command.shortcut).map((key) => (
              <Kbd key={key}>{key}</Kbd>
            ))}
          </span>
        )}
        {row.hasChildren && (
          <span aria-hidden="true" {...stylex.props(s.more)}>
            <Icon icon={iconChevronRight} size="sm" mirrorInRtl />
          </span>
        )}
      </>
    );
    return (
      <BaseAutocomplete.Item
        key={command.id}
        value={row}
        {...(command.disabled ? { disabled: true } : {})}
        onClick={() => choose(row)}
        className={(state) => itemStyle(state).className}
        style={(state) => itemStyle(state).style}
        render={(itemProps) =>
          command.href !== undefined &&
          !row.hasChildren &&
          !command.disabled ? (
            // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a RenderLink returns the one anchor it was given props for
            (renderLink({
              ...(itemProps as object),
              href: command.href,
              ...(command.shortcut
                ? { "aria-keyshortcuts": ariaShortcut(command.shortcut) }
                : {}),
              children: body,
            }) as ReactElement)
          ) : (
            <div
              {...itemProps}
              {...(command.shortcut
                ? { "aria-keyshortcuts": ariaShortcut(command.shortcut) }
                : {})}
            >
              {body}
            </div>
          )
        }
      />
    );
  };

  return (
    <BaseDialog.Root
      open={open}
      onOpenChange={(next, details) => {
        // Escape clears the search, then goes back a page, then closes.
        if (!next && details.reason === "escape-key") {
          if (query !== "") {
            details.cancel();
            setQuery("");
            return;
          }
          if (stack.length > 0) {
            details.cancel();
            back();
            return;
          }
        }
        setOpen(next);
      }}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) {
          reset();
        }
      }}
    >
      <BaseDialog.Portal {...(container ? { container } : {})}>
        <BaseDialog.Backdrop
          className={(state) =>
            stylex.props(
              overlay.backdrop,
              offstage(state.transitionStatus) && overlay.backdropHidden,
            ).className ?? ""
          }
        />
        <BaseDialog.Popup
          aria-label={label}
          initialFocus={inputRef}
          className={(state) =>
            stylex.props(
              s.popup,
              offstage(state.transitionStatus) && s.popupHidden,
              xstyle,
            ).className ?? ""
          }
        >
          <BaseAutocomplete.Root
            open
            inline
            items={sections}
            filter={null}
            itemToStringValue={(row: Row) => row.command.label}
            autoHighlight="always"
            keepHighlight
            value={query}
            onValueChange={(next, details) => {
              // Choosing a command runs it; it does not fill the search.
              if (details.reason === "item-press") {
                return;
              }
              setQuery(next);
            }}
          >
            <div {...stylex.props(s.head)}>
              {parentCommand ? (
                <button
                  type="button"
                  onClick={back}
                  aria-label={`Back from ${parentCommand.label}`}
                  {...stylex.props(s.crumb, focus.ring)}
                >
                  <Icon icon={iconChevronLeft} size="sm" mirrorInRtl />
                  {parentCommand.label}
                </button>
              ) : (
                <span aria-hidden="true" {...stylex.props(s.searchIcon)}>
                  {loading ? <Spinner /> : <Icon icon={iconSearch} />}
                </span>
              )}
              <BaseAutocomplete.Input
                ref={inputRef}
                aria-label={pageName ? `Search ${pageName}` : "Search commands"}
                aria-describedby={hintId}
                placeholder={
                  placeholder ??
                  (pageName
                    ? `Search ${pageName.toLowerCase()}…`
                    : "Type a command or search…")
                }
                onKeyDown={(event) => {
                  if (
                    event.key === "Backspace" &&
                    query === "" &&
                    stack.length > 0 &&
                    !event.nativeEvent.isComposing
                  ) {
                    event.preventDefault();
                    back();
                  }
                }}
                {...stylex.props(s.input)}
              />
            </div>
            <BaseAutocomplete.Status {...stylex.props(visuallyHidden.text)}>
              {query.trim() === ""
                ? ""
                : count === 1
                  ? "1 result"
                  : `${count} results`}
            </BaseAutocomplete.Status>
            <BaseAutocomplete.Empty {...stylex.props(s.empty)}>
              {loading ? "Searching…" : emptyMessage(query.trim())}
            </BaseAutocomplete.Empty>
            <BaseAutocomplete.List {...stylex.props(popup.list, s.list)}>
              {(section: Section, index: number) => (
                <BaseAutocomplete.Group
                  key={section.label || `#${index}`}
                  items={section.items}
                  {...stylex.props(popup.group)}
                >
                  {section.label !== "" ? (
                    <BaseAutocomplete.GroupLabel
                      {...stylex.props(popup.groupLabel)}
                    >
                      {section.label}
                    </BaseAutocomplete.GroupLabel>
                  ) : (
                    index > 0 && (
                      <BaseAutocomplete.Separator
                        {...stylex.props(popup.separator)}
                      />
                    )
                  )}
                  <BaseAutocomplete.Collection>
                    {(row: Row) => renderRow(row)}
                  </BaseAutocomplete.Collection>
                </BaseAutocomplete.Group>
              )}
            </BaseAutocomplete.List>
            <div {...stylex.props(s.footer, hideFooter && visuallyHidden.text)}>
              <span id={hintId} {...stylex.props(s.hints)}>
                <span {...stylex.props(s.hint)}>
                  <Kbd aria-label="Up and down arrows">↑↓</Kbd> to move
                </span>
                <span {...stylex.props(s.hint)}>
                  <Kbd aria-label="Enter">↵</Kbd> to run
                </span>
                <span {...stylex.props(s.hint)}>
                  <Kbd>Esc</Kbd> {stack.length > 0 ? "to go back" : "to close"}
                </span>
              </span>
            </div>
          </BaseAutocomplete.Root>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}

const s = stylex.create({
  popup: {
    boxSizing: "border-box",
    position: "fixed",
    zIndex: 50,
    top: { default: "12vh", [media.coarse]: 8 },
    left: "50%",
    translate: "-50% 0",
    display: "flex",
    flexDirection: "column",
    width: {
      default: "min(640px, calc(100vw - 32px))",
      [media.coarse]: "calc(100vw - 16px)",
    },
    maxHeight: {
      default: "min(560px, 76vh)",
      [media.coarse]: "calc(100dvh - 16px)",
    },
    borderRadius: radius.frame,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceOverlay,
    color: color.textPrimary,
    boxShadow: shadow.modal,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    overflow: "hidden",
    outline: "none",
    transitionProperty: "opacity, scale",
    transitionDuration: {
      default: motion.enter,
      ":focus-visible": "0s",
      ":has(:focus-visible)": "0s",
      ":is([data-instant])": "0s",
      ":is([data-ending-style])": motion.fast,
      [media.reducedMotion]: "0s",
    },
    transitionTimingFunction: motion.ease,
  },
  popupHidden: { opacity: 0, scale: 0.98 },
  head: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    minHeight: 52,
    paddingInline: 14,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
  },
  searchIcon: { display: "grid", placeItems: "center", color: color.textMuted },
  crumb: {
    display: "inline-flex",
    alignItems: "center",
    gap: 2,
    flexShrink: 0,
    height: 26,
    paddingInlineStart: 4,
    paddingInlineEnd: 8,
    borderWidth: 0,
    borderRadius: `calc(${radius.control} - 2px)`,
    backgroundColor: {
      default: color.surfaceSelected,
      ":hover": { default: null, [media.hover]: color.surfaceHover },
    },
    color: color.textPrimary,
    fontFamily: "inherit",
    fontSize: text.smallSize,
    fontWeight: 500,
    cursor: "pointer",
  },
  input: {
    flexGrow: 1,
    minWidth: 0,
    height: 50,
    padding: 0,
    borderWidth: 0,
    outline: "none",
    backgroundColor: "transparent",
    color: "inherit",
    fontFamily: "inherit",
    fontSize: { default: text.readingSize, [media.coarse]: 16 },
    "::placeholder": { color: color.textMuted },
  },
  list: { maxHeight: "none", padding: 6 },
  item: {
    gridTemplateColumns: "minmax(0, 1fr)",
    minHeight: { default: 40, [media.coarse]: 48 },
    display: "flex",
    alignItems: "center",
    gap: 10,
    paddingInline: 10,
    color: color.textPrimary,
    textDecoration: "none",
    scrollMarginBlock: 6,
  },
  text: {
    display: "flex",
    alignItems: "baseline",
    gap: 8,
    flexGrow: 1,
    minWidth: 0,
    overflow: "hidden",
    whiteSpace: "nowrap",
  },
  path: { flexShrink: 0, color: color.textMuted, marginInlineEnd: -4 },
  label: { overflow: "hidden", textOverflow: "ellipsis" },
  subtitle: {
    flexShrink: 1,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    fontSize: text.smallSize,
    color: color.textMuted,
  },
  keys: {
    display: { default: "flex", [media.coarse]: "none" },
    gap: 4,
    flexShrink: 0,
  },
  more: { display: "grid", color: color.textMuted, flexShrink: 0 },
  empty: {
    paddingBlock: { default: 28, ":empty": 0 },
    paddingInline: 16,
    textAlign: "center",
    fontSize: text.smallSize,
    color: color.textMuted,
  },
  footer: {
    display: { default: "flex", [media.coarse]: "none" },
    alignItems: "center",
    gap: 16,
    minHeight: 36,
    paddingInline: 14,
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.strokeSubtle,
    fontSize: text.captionSize,
    color: color.textMuted,
  },
  hints: { display: "flex", gap: 16 },
  hint: { display: "inline-flex", alignItems: "center", gap: 6 },
});
