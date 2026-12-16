"use client";

import { Popover as BasePopover } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { KeyboardEvent, ReactNode, RefObject } from "react";

import { Avatar } from "./avatar.tsx";
import { Button, IconButton } from "./button.tsx";
import { useConfirm } from "./confirm.tsx";
import { instantFormatting, parseInstant } from "./dates.ts";
import type { IsoInstant } from "./dates.ts";
import { EmptyState } from "./empty-state.tsx";
import {
  iconChevronDown,
  iconCircleCheck,
  iconEllipsis,
  iconMessageSquareText,
  iconPencil,
  iconTrash2,
} from "./icon-set.ts";
import { renderIcon } from "./icon.tsx";
import { Kbd } from "./kbd.tsx";
import { media } from "./media.stylex.ts";
import { Menu, MenuItem } from "./menu.tsx";
import { offstage, popup } from "./popup.ts";
import { Pressable } from "./pressable.tsx";
import { formatShortcut, isApplePlatform } from "./shortcut.ts";
import { Skeleton } from "./skeleton.tsx";
import { Textarea } from "./textarea.tsx";
import { usePortalContainer } from "./theme-scope.tsx";
import { color, motion, text } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

// Comments on one record by several people, oldest first, with a reply
// field at the foot. A person's own comments can be edited and deleted.
// Typing "@" in a field lists the people who can be mentioned, and a picked
// person goes into the text as "@Ana Lima", which reads emphasized once
// posted. A resolved thread folds into one line that opens again.

/** Someone who writes or is mentioned in a thread. */
export interface CommentPerson {
  /** A stable key, unique among the people. */
  id: string;
  name: string;
  /** Their photo; without one their initials show. */
  avatar?: string | null;
}

/** One comment in a CommentThread. */
export interface ThreadComment {
  /** A stable key, unique within the thread. */
  id: string;
  author: CommentPerson;
  /** When it was written, as `"2026-12-10T14:32:00Z"`. */
  createdAt: IsoInstant;
  /** What it says. Line breaks are kept; "@Name" of a person in `people` reads as a mention. */
  text: string;
  /** Marks it edited after it was posted. */
  edited?: boolean;
}

export interface CommentThreadProps {
  /** The comments, oldest first. */
  comments: ReadonlyArray<ThreadComment>;
  /**
   * The list's accessible name.
   * @default "Comments"
   */
  label?: string;
  /** Who can be mentioned: typing "@" in a field lists them. */
  people?: ReadonlyArray<CommentPerson>;
  /**
   * Whether the person reading can edit and delete a comment, usually
   * because they wrote it. Those comments get a menu of actions.
   */
  canEdit?: (comment: ThreadComment) => boolean;
  /**
   * Posts a reply. Without it there is no reply field. A promise keeps the
   * field busy until it settles; a rejection keeps the text and shows why.
   * `mentions` are the people from `people` whose "@Name" is in the text.
   */
  onReply?: (
    text: string,
    mentions: ReadonlyArray<CommentPerson>,
  ) => void | Promise<void>;
  /**
   * Saves an edit to a comment, opened from its menu. A promise keeps the
   * field busy; a rejection keeps it open and shows why.
   */
  onEdit?: (comment: ThreadComment, text: string) => void | Promise<void>;
  /** Deletes a comment, from its menu, once the person confirms. */
  onDelete?: (comment: ThreadComment) => void | Promise<void>;
  /**
   * Resolves the thread, from a Resolve button beside the reply field. A
   * promise keeps the button busy; a rejection shows why.
   */
  onResolve?: () => void | Promise<void>;
  /**
   * Who resolved the thread. While set, the thread folds into one line,
   * "Resolved by Ana Lima · 3 comments", that opens to show the comments,
   * and there is no reply field.
   */
  resolvedBy?: CommentPerson | null;
  /**
   * Draws placeholder comments, this many or three, holding the room the
   * comments will take while they load.
   */
  loading?: boolean | number;
  /**
   * Now, as `"2026-12-10T16:00:00Z"`, for a page that must render the same
   * everywhere, such as a fixture or a test. Defaults to the person's own
   * clock, which a server cannot read: a page rendered there shows dates
   * until it runs in the browser.
   */
  now?: IsoInstant;
  /** Formats times; defaults to the runtime's locale. */
  locale?: string;
  /** Words for a rejected reply, edit, delete or resolve. Defaults to an Error's message. */
  errorMessage?: (error: unknown) => ReactNode;
  xstyle?: stylex.StyleXStyles;
}

const fallbackMessage = (error: unknown): ReactNode =>
  error instanceof Error && error.message
    ? error.message
    : "Something went wrong. Try again.";

const noSubscription = () => () => {};
const onTheMinute = (change: () => void) => {
  const timer = setInterval(change, 60_000);
  return () => clearInterval(timer);
};
const currentMinute = () => Math.floor(Date.now() / 60_000) * 60_000;

/** The clock, to the minute, ticking; null on a server and while hydrating. */
function useNow(): number | null {
  return useSyncExternalStore(onTheMinute, currentMinute, () => null);
}

/** Whether this render runs in the browser after hydration. */
function useHydrated(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
}

const escapePattern = (value: string) =>
  value.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);

/** A pattern that finds "@Name" for each person, the longest name first. */
function mentionPattern(people: ReadonlyArray<CommentPerson>): RegExp | null {
  const names = [...new Set(people.map((person) => person.name.trim()))]
    .filter(Boolean)
    .toSorted((a, b) => b.length - a.length);
  return names.length === 0
    ? null
    : new RegExp(
        `@(${names.map(escapePattern).join("|")})(?![\\p{L}\\p{N}])`,
        "gu",
      );
}

/** The people whose "@Name" is in the text, each once. */
function mentionsIn(
  value: string,
  people: ReadonlyArray<CommentPerson>,
): ReadonlyArray<CommentPerson> {
  const pattern = mentionPattern(people);
  if (pattern === null) {
    return [];
  }
  const named = new Set(
    Array.from(value.matchAll(pattern), (match) => match[1]),
  );
  return people.filter((person) => named.has(person.name.trim()));
}

/**
 * Comments on one record by several people: who wrote each, when, and what
 * it says, oldest first, with a reply field at the foot. Cmd or Ctrl and
 * Enter send a reply. Typing "@" lists the people who can be mentioned.
 * The person's own comments carry a menu to edit or delete them, and a
 * resolved thread folds into one line that opens to show it.
 */
export function CommentThread({
  comments,
  label = "Comments",
  people = [],
  canEdit,
  onReply,
  onEdit,
  onDelete,
  onResolve,
  resolvedBy,
  loading = false,
  now,
  locale,
  errorMessage = fallbackMessage,
  xstyle,
}: CommentThreadProps) {
  const [expanded, setExpanded] = useState(false);
  const [confirm, confirmation] = useConfirm();
  const listId = useId();
  const pattern = useMemo(() => mentionPattern(people), [people]);
  const clock = useNow();
  const hydrated = useHydrated();
  const reference = now === undefined ? clock : parseInstant(now);
  const times = { reference, hydrated, locale };

  if (loading !== false) {
    const rows = typeof loading === "number" ? loading : 3;
    return (
      <div
        aria-busy="true"
        aria-label={`Loading ${label.toLowerCase()}`}
        role="group"
        {...stylex.props(s.thread, xstyle)}
      >
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} aria-hidden="true" {...stylex.props(s.comment)}>
            <Skeleton shape="circle" width={24} height={24} />
            <div {...stylex.props(s.body)}>
              <Skeleton width={120} height={12} xstyle={s.lineSkeleton} />
              <Skeleton width="80%" height={12} xstyle={s.lineSkeleton} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const list =
    comments.length === 0 ? (
      <EmptyState
        size="sm"
        titleAs="p"
        icon={iconMessageSquareText}
        title="No comments yet"
      />
    ) : (
      <ol id={listId} aria-label={label} {...stylex.props(s.list)}>
        {comments.map((comment) => (
          <CommentRow
            key={comment.id}
            comment={comment}
            people={people}
            pattern={pattern}
            times={times}
            editable={canEdit?.(comment) ?? false}
            onEdit={onEdit}
            onDelete={
              onDelete === undefined
                ? undefined
                : () =>
                    void confirm({
                      title: "Delete this comment?",
                      description:
                        "It is removed from the thread for everyone. This cannot be undone.",
                      confirmLabel: "Delete",
                      tone: "danger",
                      onConfirm: () => onDelete(comment),
                      errorMessage,
                    })
            }
            errorMessage={errorMessage}
          />
        ))}
      </ol>
    );

  if (resolvedBy != null) {
    const count =
      comments.length === 1 ? "1 comment" : `${comments.length} comments`;
    return (
      <div {...stylex.props(s.thread, xstyle)}>
        <Pressable
          aria-expanded={expanded}
          {...(expanded ? { "aria-controls": listId } : {})}
          onClick={() => setExpanded(!expanded)}
          xstyle={s.resolved}
        >
          <span aria-hidden="true" {...stylex.props(s.resolvedIcon)}>
            {renderIcon(iconCircleCheck, "sm")}
          </span>
          <span {...stylex.props(s.resolvedText)}>
            Resolved by {resolvedBy.name} · {count}
          </span>
          <span
            aria-hidden="true"
            {...stylex.props(s.chevron, expanded && s.chevronOpen)}
          >
            {renderIcon(iconChevronDown, "sm")}
          </span>
        </Pressable>
        {expanded && list}
        {confirmation}
      </div>
    );
  }

  return (
    <div {...stylex.props(s.thread, xstyle)}>
      {list}
      {(onReply !== undefined || onResolve !== undefined) && (
        <Composer
          people={people}
          label={label}
          onReply={onReply}
          onResolve={onResolve}
          errorMessage={errorMessage}
        />
      )}
      {confirmation}
    </div>
  );
}

interface Times {
  reference: number | null;
  hydrated: boolean;
  locale: string | undefined;
}

function CommentRow({
  comment,
  people,
  pattern,
  times,
  editable,
  onEdit,
  onDelete,
  errorMessage,
}: {
  comment: ThreadComment;
  people: ReadonlyArray<CommentPerson>;
  pattern: RegExp | null;
  times: Times;
  editable: boolean;
  onEdit: CommentThreadProps["onEdit"];
  onDelete: (() => void) | undefined;
  errorMessage: (error: unknown) => ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ReactNode>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  // Set when Edit is chosen, so the menu leaves focus for the field.
  const toField = useRef(false);
  const errorId = useId();
  const nameId = useId();

  const open = () => {
    setDraft(comment.text);
    setError(null);
    setEditing(true);
  };
  const close = () => {
    setEditing(false);
    setError(null);
    // The field is gone; the menu it was opened from takes focus back.
    requestAnimationFrame(() => trigger.current?.focus());
  };
  useLayoutEffect(() => {
    if (editing && toField.current) {
      toField.current = false;
      const input = field.current;
      input?.focus();
      input?.setSelectionRange(input.value.length, input.value.length);
    }
  }, [editing]);

  const trimmed = draft.trim();
  const save = async () => {
    if (busy || trimmed === "" || onEdit === undefined) {
      return;
    }
    if (trimmed === comment.text) {
      close();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onEdit(comment, trimmed);
    } catch (error_) {
      setBusy(false);
      setError(errorMessage(error_));
      field.current?.focus();
      return;
    }
    setBusy(false);
    close();
  };

  const keys = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void save();
    }
    if (event.key === "Escape" && !busy) {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  };

  const actions = editable && (onEdit !== undefined || onDelete !== undefined);
  return (
    <li aria-labelledby={nameId} {...stylex.props(s.comment)}>
      <Avatar
        name={comment.author.name}
        src={comment.author.avatar ?? null}
        size="sm"
        decorative
      />
      <div {...stylex.props(s.body)}>
        <div {...stylex.props(s.header)}>
          <span id={nameId} {...stylex.props(s.name)}>
            {comment.author.name}
          </span>
          <CommentTime at={comment.createdAt} times={times} />
          {comment.edited === true && (
            <span {...stylex.props(s.meta)}>· edited</span>
          )}
          {actions && !editing && (
            <span {...stylex.props(s.actions)}>
              <Menu
                align="end"
                finalFocus={() => !toField.current}
                trigger={
                  <IconButton
                    ref={trigger}
                    label="Comment actions"
                    icon={iconEllipsis}
                    size="sm"
                    xstyle={s.more}
                  />
                }
              >
                {onEdit !== undefined && (
                  <MenuItem
                    icon={iconPencil}
                    onClick={() => {
                      toField.current = true;
                      open();
                    }}
                  >
                    Edit
                  </MenuItem>
                )}
                {onDelete !== undefined && (
                  <MenuItem icon={iconTrash2} tone="danger" onClick={onDelete}>
                    Delete
                  </MenuItem>
                )}
              </Menu>
            </span>
          )}
        </div>
        {editing ? (
          <div {...stylex.props(s.editor)}>
            <MentionField
              inputRef={field}
              label="Edit comment"
              value={draft}
              onValueChange={(next) => {
                setDraft(next);
                setError(null);
              }}
              onKeyDown={keys}
              people={people}
              readOnly={busy}
              {...(error == null ? {} : { errorId })}
            />
            {error != null && (
              <p id={errorId} role="alert" {...stylex.props(s.error)}>
                {error}
              </p>
            )}
            <div {...stylex.props(s.editActions)}>
              <Button size="sm" variant="ghost" disabled={busy} onClick={close}>
                Cancel
              </Button>
              <Button
                size="sm"
                variant="primary"
                loading={busy}
                disabled={trimmed === ""}
                onClick={() => void save()}
              >
                Save
              </Button>
            </div>
          </div>
        ) : (
          <p {...stylex.props(s.text)}>
            <CommentText value={comment.text} pattern={pattern} />
          </p>
        )}
      </div>
    </li>
  );
}

/** The text, with each "@Name" of a known person emphasized. */
function CommentText({
  value,
  pattern,
}: {
  value: string;
  pattern: RegExp | null;
}) {
  if (pattern === null) {
    return value;
  }
  const parts: Array<ReactNode> = [];
  let last = 0;
  for (const match of value.matchAll(pattern)) {
    const at = match.index;
    if (at > last) {
      parts.push(value.slice(last, at));
    }
    parts.push(
      <span key={at} {...stylex.props(s.mention)}>
        {match[0]}
      </span>,
    );
    last = at + match[0].length;
  }
  if (last < value.length) {
    parts.push(value.slice(last));
  }
  return parts;
}

/**
 * How long ago, "2h ago", while under a week, and the date after that. A
 * screen reader hears the full date and time after the words.
 */
function CommentTime({ at, times }: { at: IsoInstant; times: Times }) {
  const then = parseInstant(at);
  if (then === null) {
    return null;
  }
  // Until it runs in the browser the date is read in UTC, so a page rendered
  // on a server matches its first render in the browser.
  const format = instantFormatting(
    times.locale,
    times.hydrated ? undefined : "UTC",
  );
  const words =
    times.reference === null ? null : format.elapsed(then, times.reference);
  return (
    <time dateTime={at} {...stylex.props(s.meta, s.time)}>
      {words ?? format.date(then, times.reference)}
      <span {...stylex.props(visuallyHidden.text)}>, {format.full(then)}</span>
    </time>
  );
}

/** Whether the keyboard's command key is ⌘, once in the browser. */
function useApple(): boolean {
  return useSyncExternalStore(noSubscription, isApplePlatform, () => false);
}

function Composer({
  people,
  label,
  onReply,
  onResolve,
  errorMessage,
}: {
  people: ReadonlyArray<CommentPerson>;
  label: string;
  onReply: CommentThreadProps["onReply"];
  onResolve: CommentThreadProps["onResolve"];
  errorMessage: (error: unknown) => ReactNode;
}) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState<ReactNode>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const errorId = useId();
  const apple = useApple();
  const trimmed = draft.trim();

  const send = async () => {
    if (sending || trimmed === "" || onReply === undefined) {
      return;
    }
    setSending(true);
    setError(null);
    try {
      await onReply(trimmed, mentionsIn(trimmed, people));
    } catch (error_) {
      setSending(false);
      setError(errorMessage(error_));
      field.current?.focus();
      return;
    }
    setSending(false);
    setDraft("");
  };

  const resolve = async () => {
    if (resolving || onResolve === undefined) {
      return;
    }
    setResolving(true);
    setError(null);
    try {
      await onResolve();
    } catch (error_) {
      setError(errorMessage(error_));
    }
    setResolving(false);
  };

  return (
    <div {...stylex.props(s.composer)}>
      {onReply !== undefined && (
        <MentionField
          inputRef={field}
          label={`Reply to ${label.toLowerCase()}`}
          placeholder="Reply…"
          value={draft}
          onValueChange={(next) => {
            setDraft(next);
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              void send();
            }
          }}
          people={people}
          readOnly={sending}
          {...(error == null ? {} : { errorId })}
        />
      )}
      {error != null && (
        <p id={errorId} role="alert" {...stylex.props(s.error)}>
          {error}
        </p>
      )}
      <div {...stylex.props(s.footer)}>
        {onResolve !== undefined && (
          <Button
            size="sm"
            variant="ghost"
            icon={iconCircleCheck}
            loading={resolving}
            onClick={() => void resolve()}
          >
            Resolve
          </Button>
        )}
        {onReply !== undefined && (
          <>
            <span aria-hidden="true" {...stylex.props(s.hint)}>
              {formatShortcut("$mod+Enter", apple).map((key) => (
                <Kbd key={key}>{key}</Kbd>
              ))}
            </span>
            <Button
              size="sm"
              variant="primary"
              loading={sending}
              disabled={trimmed === ""}
              onClick={() => void send()}
            >
              Reply
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

/** The "@" being typed before the caret, and what follows it. */
interface MentionQuery {
  /** Where the "@" is in the text. */
  at: number;
  query: string;
}

const mentionBeforeCaret = /(?:^|[\s(])@([^\s@][^@\n]{0,40}|)$/u;

function queryAt(value: string, caret: number): MentionQuery | null {
  const match = mentionBeforeCaret.exec(value.slice(0, caret));
  if (match === null) {
    return null;
  }
  const query = match[1] ?? "";
  return { at: caret - query.length - 1, query };
}

/** People whose name, or a word of it, starts with the query. */
function matching(
  people: ReadonlyArray<CommentPerson>,
  query: string,
): ReadonlyArray<CommentPerson> {
  const wanted = query.toLocaleLowerCase();
  return people
    .filter((person) => {
      const name = person.name.toLocaleLowerCase();
      return (
        name.startsWith(wanted) ||
        name.split(/\s+/).some((word) => word.startsWith(wanted))
      );
    })
    .slice(0, 6);
}

/**
 * A Textarea that lists matching people while an "@" is typed before the
 * caret. Arrow keys move through the list and Enter or Tab puts the person
 * into the text; focus stays in the field throughout.
 */
function MentionField({
  inputRef,
  label,
  placeholder,
  value,
  onValueChange,
  onKeyDown,
  people,
  readOnly,
  errorId,
}: {
  inputRef: RefObject<HTMLTextAreaElement | null>;
  label: string;
  placeholder?: string;
  value: string;
  onValueChange: (value: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  people: ReadonlyArray<CommentPerson>;
  readOnly: boolean;
  errorId?: string;
}) {
  const [caret, setCaret] = useState<number | null>(null);
  // The "@" whose list was closed, by a pick or by Escape; it stays closed
  // until another "@" is typed.
  const [closedAt, setClosedAt] = useState<number | null>(null);
  const [highlight, setHighlight] = useState(0);
  const listId = useId();
  const container = usePortalContainer();
  const nextCaret = useRef<number | null>(null);

  const mention = caret === null ? null : queryAt(value, caret);
  const found =
    mention === null || mention.at === closedAt || readOnly
      ? []
      : matching(people, mention.query);
  const open = found.length > 0;
  const active = Math.min(highlight, found.length - 1);

  useLayoutEffect(() => {
    const at = nextCaret.current;
    if (at !== null) {
      nextCaret.current = null;
      inputRef.current?.setSelectionRange(at, at);
    }
  });

  const track = () => setCaret(inputRef.current?.selectionStart ?? null);

  const pick = (person: CommentPerson) => {
    if (mention === null || caret === null) {
      return;
    }
    const token = `@${person.name} `;
    const next = value.slice(0, mention.at) + token + value.slice(caret);
    const after = mention.at + token.length;
    nextCaret.current = after;
    setClosedAt(mention.at);
    setCaret(after);
    onValueChange(next);
  };

  const keys = (event: KeyboardEvent<HTMLElement>) => {
    if (open && !event.nativeEvent.isComposing) {
      const person = found[active];
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        setHighlight((active + step + found.length) % found.length);
        return;
      }
      if (
        (event.key === "Enter" || event.key === "Tab") &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey &&
        person !== undefined
      ) {
        event.preventDefault();
        pick(person);
        return;
      }
      if (event.key === "Escape") {
        // The list's Escape, not the dialog's or the edit's around it.
        event.preventDefault();
        event.stopPropagation();
        setClosedAt(mention?.at ?? null);
        return;
      }
    }
    onKeyDown(event);
  };

  const optionId = (index: number) => `${listId}-${index}`;
  return (
    <>
      <Textarea
        ref={inputRef}
        aria-label={label}
        rows={2}
        value={value}
        readOnly={readOnly}
        {...(placeholder === undefined ? {} : { placeholder })}
        aria-autocomplete="list"
        aria-keyshortcuts="Meta+Enter Control+Enter"
        {...(open
          ? {
              "aria-controls": listId,
              "aria-activedescendant": optionId(active),
            }
          : {})}
        {...(errorId === undefined
          ? {}
          : { "aria-invalid": true, "aria-describedby": errorId })}
        onValueChange={(next: string) => {
          setHighlight(0);
          onValueChange(next);
          requestAnimationFrame(track);
        }}
        onSelect={track}
        onClick={track}
        onKeyUp={(event) => {
          if (
            event.key.startsWith("Arrow") ||
            event.key === "Home" ||
            event.key === "End"
          ) {
            track();
          }
        }}
        onKeyDown={keys}
        onBlur={() => setCaret(null)}
        xstyle={s.field}
      />
      <BasePopover.Root
        open={open}
        modal={false}
        onOpenChange={(next) => {
          if (!next) {
            setClosedAt(mention?.at ?? null);
          }
        }}
      >
        <BasePopover.Portal {...(container ? { container } : {})}>
          <BasePopover.Positioner
            anchor={inputRef}
            side="bottom"
            align="start"
            sideOffset={4}
            collisionPadding={8}
            {...stylex.props(popup.positioner)}
          >
            <BasePopover.Popup
              initialFocus={false}
              finalFocus={false}
              className={(state) =>
                stylex.props(
                  popup.surface,
                  s.mentions,
                  offstage(state.transitionStatus) && popup.hidden,
                ).className
              }
            >
              <div
                id={listId}
                role="listbox"
                aria-label="People"
                {...stylex.props(popup.list)}
              >
                {found.map((person, index) => (
                  // The field keeps focus and answers the keys for the list,
                  // pointing at the highlighted option; a click picks one.
                  // oxlint-disable-next-line jsx-a11y/interactive-supports-focus, jsx-a11y/click-events-have-key-events -- focus stays in the field, which handles the keys
                  <div
                    key={person.id}
                    id={optionId(index)}
                    role="option"
                    aria-selected={index === active}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseMove={() => setHighlight(index)}
                    onClick={() => pick(person)}
                    {...stylex.props(
                      popup.item,
                      popup.itemPlain,
                      index === active && popup.highlighted,
                    )}
                  >
                    <span {...stylex.props(popup.body)}>
                      <Avatar
                        name={person.name}
                        src={person.avatar ?? null}
                        size="xs"
                        decorative
                      />
                      <span {...stylex.props(popup.label)}>{person.name}</span>
                    </span>
                  </div>
                ))}
              </div>
            </BasePopover.Popup>
          </BasePopover.Positioner>
        </BasePopover.Portal>
      </BasePopover.Root>
    </>
  );
}

const s = stylex.create({
  thread: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    minWidth: 0,
  },
  list: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
  },
  comment: {
    display: "grid",
    gridTemplateColumns: "24px minmax(0, 1fr)",
    alignItems: "start",
    columnGap: 10,
    paddingBlock: 8,
  },
  body: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    minWidth: 0,
  },
  // One line with the avatar: the name's line box is 24px tall at least, as
  // the avatar is, so their centers meet.
  header: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    columnGap: 6,
    minHeight: 24,
    minWidth: 0,
  },
  name: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    fontWeight: 600,
    color: color.textPrimary,
  },
  meta: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
    whiteSpace: "nowrap",
  },
  time: { position: "relative", fontVariantNumeric: "tabular-nums" },
  actions: {
    marginInlineStart: "auto",
    // The button is 28px; it overhangs the 24px line rather than pushing
    // the text down.
    marginBlock: -2,
    marginInlineEnd: -4,
  },
  more: { color: color.textMuted },
  text: {
    margin: 0,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    color: color.textPrimary,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
  },
  mention: { fontWeight: 600, color: color.accentText },
  editor: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    marginTop: 4,
  },
  editActions: { display: "flex", justifyContent: "flex-end", gap: 6 },
  field: { resize: "none" },
  error: {
    margin: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.dangerText,
  },
  composer: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    paddingTop: 4,
  },
  footer: {
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
    ":empty": { display: "none" },
  },
  hint: {
    display: { default: "inline-flex", [media.coarse]: "none" },
    alignItems: "center",
    gap: 2,
    marginInlineStart: "auto",
  },
  mentions: { width: 240, maxWidth: "var(--available-width)" },
  resolved: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    width: "100%",
    paddingBlock: 6,
    paddingInline: 8,
    color: color.textSecondary,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
  },
  resolvedIcon: { display: "grid", color: color.successText, flexShrink: 0 },
  resolvedText: {
    flexGrow: 1,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  chevron: {
    display: "grid",
    flexShrink: 0,
    color: color.textMuted,
    transitionProperty: "rotate",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
    transitionTimingFunction: motion.ease,
  },
  chevronOpen: { rotate: "180deg" },
  lineSkeleton: { marginBlock: 4 },
});
