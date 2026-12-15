import {
  AppShell,
  Avatar,
  Button,
  EmptyState,
  IconButton,
  IconTile,
  List,
  ListRow,
  Popover,
  RelativeDate,
  Sheet,
  Skeleton,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  useNarrow,
} from "@dxnter/ui";
import {
  iconBell,
  iconCheck,
  iconCheckCheck,
  iconCompass,
  iconHouse,
  iconFolder,
} from "@dxnter/ui/icons";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";

// The notifications pattern's examples live here, not in its page: the
// panel's width, the unread dots and the day headings take StyleX, which
// compiles TypeScript modules and not MDX.

/** Today, for the fixtures: every example reads the same on any day. */
const today = "2026-12-14";

interface Notice {
  id: string;
  /** Who it is from: a person, or the app itself. */
  from: string;
  person: boolean;
  /** What happened, after the sender's name. */
  what: string;
  /** A line quoted from the thing itself, such as a comment. */
  quote?: string;
  day: string;
  time: string;
  unread: boolean;
  /** A request answered from the notification itself. */
  request?: {
    accept: string;
    decline: string;
    accepted: string;
    declined: string;
  };
}

const notices: ReadonlyArray<Notice> = [
  {
    id: "n1",
    from: "Ana Lima",
    person: true,
    what: "mentioned you in Spring catalog",
    quote: "Can you check the cover copy before Friday’s print run?",
    day: "2026-12-14",
    time: "9:40 AM",
    unread: true,
  },
  {
    id: "n2",
    from: "Theo Park",
    person: true,
    what: "asked you to approve a refund of $86.40 on order #1042",
    day: "2026-12-14",
    time: "8:15 AM",
    unread: true,
    request: {
      accept: "Approve",
      decline: "Decline",
      accepted: "You approved the refund.",
      declined: "You declined the refund.",
    },
  },
  {
    id: "n3",
    from: "Mira Osei",
    person: true,
    what: "assigned you Update the June open day schedule",
    day: "2026-12-13",
    time: "4:02 PM",
    unread: false,
  },
  {
    id: "n4",
    from: "Northwind",
    person: false,
    what: "received payment for invoice #1043 of $1,240.00",
    day: "2026-12-13",
    time: "11:30 AM",
    unread: false,
  },
  {
    id: "n5",
    from: "Jonah Reyes",
    person: true,
    what: "invited you to the Harbor Lights project",
    day: "2026-12-10",
    time: "2:18 PM",
    unread: true,
    request: {
      accept: "Join",
      decline: "Not now",
      accepted: "You joined Harbor Lights.",
      declined: "You turned down the invitation.",
    },
  },
];

type Answer = "accepted" | "declined";

const wait = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** The notifications, grouped by day, newest first. */
function byDay(list: ReadonlyArray<Notice>) {
  const days = new Map<string, Array<Notice>>();
  for (const notice of list) {
    days.set(notice.day, [...(days.get(notice.day) ?? []), notice]);
  }
  return [...days].toSorted(([a], [b]) => b.localeCompare(a));
}

interface Inbox {
  items: ReadonlyArray<Notice>;
  answers: Readonly<Record<string, Answer>>;
  unread: number;
  markAllRead: () => void;
  answer: (id: string, value: Answer) => void;
}

/**
 * The notifications and what has been done with them. It lives with the
 * bell, not the panel, since the panel unmounts each time it closes.
 */
function useInbox(initial: ReadonlyArray<Notice>): Inbox {
  const [items, setItems] = useState(initial);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  return {
    items,
    answers,
    unread: items.filter((item) => item.unread).length,
    markAllRead: () =>
      setItems((current) =>
        current.map((item) => ({ ...item, unread: false })),
      ),
    answer: (id, value) => {
      setAnswers((current) => ({ ...current, [id]: value }));
      setItems((current) =>
        current.map((item) =>
          item.id === id ? { ...item, unread: false } : item,
        ),
      );
    },
  };
}

/**
 * The panel inside the popover or sheet: All and Unread tabs, Mark all as
 * read, and the notifications grouped by day.
 */
function NotificationPanel({
  inbox,
  tab = "all",
}: {
  inbox: Inbox;
  tab?: "all" | "unread";
}) {
  const { items, answers, unread, markAllRead } = inbox;
  // A request answered here stays in Unread, showing its answer in place,
  // until the panel opens again.
  const [kept, setKept] = useState<ReadonlyArray<string>>([]);
  const unreadView = items.filter(
    (item) => item.unread || kept.includes(item.id),
  );
  const answer = (id: string, value: Answer) => {
    setKept((current) => [...current, id]);
    inbox.answer(id, value);
  };

  return (
    <Tabs defaultValue={tab}>
      <div {...stylex.props(s.bar)}>
        <TabList aria-label="Show">
          <Tab value="all">All</Tab>
          <Tab value="unread" count={unread > 0 ? unread : undefined}>
            Unread
          </Tab>
        </TabList>
        <Button
          size="sm"
          variant="ghost"
          icon={iconCheckCheck}
          disabled={unread === 0}
          onClick={markAllRead}
        >
          Mark all as read
        </Button>
      </div>
      <TabPanel value="all" xstyle={s.panel}>
        <Notices items={items} answers={answers} onAnswer={answer} />
      </TabPanel>
      <TabPanel value="unread" xstyle={s.panel}>
        {unreadView.length > 0 ? (
          <Notices items={unreadView} answers={answers} onAnswer={answer} />
        ) : (
          <EmptyState
            size="sm"
            icon={iconCheck}
            titleAs="p"
            title="No unread notifications"
            description="New ones show here as they arrive."
          />
        )}
      </TabPanel>
    </Tabs>
  );
}

function Notices({
  items,
  answers,
  onAnswer,
}: {
  items: ReadonlyArray<Notice>;
  answers: Record<string, Answer>;
  onAnswer: (id: string, value: Answer) => void;
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        size="sm"
        icon={iconBell}
        titleAs="p"
        title="No notifications yet"
        description="Mentions, requests and changes to your projects show here."
      />
    );
  }
  return (
    <div {...stylex.props(s.days)}>
      {byDay(items).map(([day, list]) => (
        <Day key={day} day={day}>
          {list.map((notice) => (
            <NoticeRow
              key={notice.id}
              notice={notice}
              answer={answers[notice.id]}
              onAnswer={(value) => onAnswer(notice.id, value)}
            />
          ))}
        </Day>
      ))}
    </div>
  );
}

/** A day's heading, as RelativeDate reads it, over that day's list. */
function Day({ day, children }: { day: string; children: ReactNode }) {
  const id = useId();
  return (
    <section {...stylex.props(s.day)}>
      <h3 id={id} {...stylex.props(s.dayHeading)}>
        <RelativeDate date={day} now={today} threshold={1} locale="en-US" />
      </h3>
      <List aria-labelledby={id}>{children}</List>
    </section>
  );
}

function NoticeRow({
  notice,
  answer,
  onAnswer,
}: {
  notice: Notice;
  answer: Answer | undefined;
  onAnswer: (value: Answer) => void;
}) {
  const [pending, setPending] = useState<Answer | null>(null);
  const [answeredHere, setAnsweredHere] = useState(false);
  const status = useRef<HTMLSpanElement>(null);
  // The pressed button goes with the answer, so focus moves to the line
  // that takes its place.
  useEffect(() => {
    if (answeredHere) {
      status.current?.focus();
    }
  }, [answeredHere]);
  const respond = async (value: Answer) => {
    setPending(value);
    await wait(600);
    setPending(null);
    onAnswer(value);
    setAnsweredHere(true);
  };
  const { request } = notice;
  return (
    <ListRow
      leading={
        <Avatar
          name={notice.from}
          size="md"
          {...(notice.person ? {} : { shape: "square" as const })}
        />
      }
      title={notice.from}
      description={
        <span {...stylex.props(s.body)}>
          <span {...stylex.props(s.what)}>{notice.what}</span>
          {notice.quote !== undefined && (
            <span {...stylex.props(s.quote)}>“{notice.quote}”</span>
          )}
          {request !== undefined &&
            (answer === undefined ? (
              <span {...stylex.props(s.request)}>
                <Button
                  size="sm"
                  loading={pending === "accepted"}
                  disabled={pending === "declined"}
                  onClick={() => void respond("accepted")}
                >
                  {request.accept}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  loading={pending === "declined"}
                  disabled={pending === "accepted"}
                  onClick={() => void respond("declined")}
                >
                  {request.decline}
                </Button>
              </span>
            ) : (
              <span
                ref={status}
                role="status"
                tabIndex={-1}
                {...stylex.props(s.answered)}
              >
                {answer === "accepted" ? request.accepted : request.declined}
              </span>
            ))}
        </span>
      }
      meta={notice.time}
      actions={
        notice.unread ? (
          <span {...stylex.props(s.unread)}>
            <span aria-hidden="true" {...stylex.props(s.dot)} />
            <span {...stylex.props(s.hidden)}>Unread</span>
          </span>
        ) : undefined
      }
    />
  );
}

/** The bell: a popover beside it on a wide screen, a sheet on a phone. */
function NotificationBell({ phone = false }: { phone?: boolean }) {
  const narrow = useNarrow() || phone;
  const inbox = useInbox(notices);
  const { unread } = inbox;
  const trigger = (
    <IconButton
      icon={iconBell}
      label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
    />
  );
  const panel = <NotificationPanel inbox={inbox} />;
  return (
    <span {...stylex.props(s.bell)}>
      {narrow ? (
        <Sheet side="bottom" title="Notifications" trigger={trigger}>
          {panel}
        </Sheet>
      ) : (
        <Popover
          title="Notifications"
          align="end"
          trigger={trigger}
          xstyle={s.popover}
        >
          {panel}
        </Popover>
      )}
      {unread > 0 && <span aria-hidden="true" {...stylex.props(s.badge)} />}
    </span>
  );
}

/**
 * An app's shell with the bell among its actions. `phone` opens the sheet
 * whatever the screen's width, to show it on a wide one.
 */
export function NotificationCenter({ phone = false }: { phone?: boolean }) {
  return (
    <div {...stylex.props(s.frame, phone && s.phone)}>
      <AppShell
        fullHeight={false}
        brand={{
          mark: (
            <IconTile
              icon={iconCompass}
              tone="accent"
              variant="solid"
              size="sm"
            />
          ),
          name: "Northwind",
        }}
        nav={[
          { label: "Home", href: "/home", icon: iconHouse, current: true },
          { label: "Projects", href: "/projects", icon: iconFolder },
        ]}
        actions={<NotificationBell phone={phone} />}
      >
        <div {...stylex.props(s.page)} />
      </AppShell>
    </div>
  );
}

/** The panel on its own, as it shows inside the popover. */
export function PanelPreview({
  state = "unread",
}: {
  state?: "unread" | "read" | "empty" | "loading";
}) {
  const initial =
    state === "empty"
      ? []
      : state === "read"
        ? notices.map((item) => ({ ...item, unread: false }))
        : notices;
  return (
    <div {...stylex.props(s.preview)}>
      {state === "loading" ? (
        <Loading />
      ) : (
        <Preview initial={initial} tab={state === "read" ? "unread" : "all"} />
      )}
    </div>
  );
}

function Preview({
  initial,
  tab,
}: {
  initial: ReadonlyArray<Notice>;
  tab: "all" | "unread";
}) {
  return <NotificationPanel inbox={useInbox(initial)} tab={tab} />;
}

/** Rows in the shape of notifications, while they load. */
function Loading() {
  return (
    <div {...stylex.props(s.loading)} aria-busy="true">
      <Skeleton width={72} />
      {[0, 1, 2].map((row) => (
        <div key={row} {...stylex.props(s.loadingRow)}>
          <Skeleton shape="circle" width={32} height={32} />
          <div {...stylex.props(s.loadingLines)}>
            <Skeleton width="40%" />
            <Skeleton width="85%" />
          </div>
        </div>
      ))}
    </div>
  );
}

const s = stylex.create({
  frame: {
    width: "100%",
    height: 220,
    overflow: "hidden",
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
  },
  phone: { maxWidth: 390, marginInline: "auto" },
  page: { height: 160 },
  bell: { position: "relative", display: "inline-flex" },
  // The count is in the button's name; the dot says there is something new.
  badge: {
    position: "absolute",
    insetBlockStart: 6,
    insetInlineEnd: 6,
    width: 8,
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: color.accentSolid,
    boxShadow: `0 0 0 2px ${color.surfaceCanvas}`,
    pointerEvents: "none",
  },
  popover: {
    width: 380,
    maxWidth: "min(380px, var(--available-width))",
    maxHeight: "min(520px, var(--available-height))",
  },
  preview: {
    boxSizing: "border-box",
    width: 380,
    maxWidth: "100%",
    padding: 14,
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceOverlay,
  },
  bar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  panel: { paddingBlockStart: 8 },
  days: { display: "flex", flexDirection: "column", gap: 12 },
  day: { display: "flex", flexDirection: "column" },
  dayHeading: {
    margin: 0,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
  },
  body: { display: "flex", flexDirection: "column", gap: 4 },
  what: { color: color.textSecondary },
  quote: { color: color.textMuted },
  request: { display: "flex", gap: 8, paddingBlockStart: 4 },
  answered: { color: color.textPrimary, outlineStyle: "none" },
  unread: { display: "grid", placeItems: "center", width: 16, height: 16 },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: color.accentSolid,
  },
  hidden: {
    position: "absolute",
    width: 1,
    height: 1,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
  },
  loading: {
    display: "flex",
    flexDirection: "column",
    gap: 16,
    paddingBlock: 8,
  },
  loadingRow: { display: "flex", alignItems: "center", gap: 12 },
  loadingLines: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    flexGrow: 1,
  },
});
