import {
  Badge,
  Button,
  CommandPalette,
  CommandProvider,
  DataTable,
  EmptyState,
  FilterBar,
  filtersFromSearchParams,
  filtersToSearchParams,
  formatShortcut,
  Kbd,
  matchesFilters,
  useCommandPalette,
  useFilterState,
  useRegisterCommands,
} from "@dxnter/ui";
import type { Column, Command, FilterField } from "@dxnter/ui";
import {
  iconArchive,
  iconCircle,
  iconCircleCheck,
  iconCircleDashed,
  iconCircleDot,
  iconCopy,
  iconFileText,
  iconFlag,
  iconFolder,
  iconInbox,
  iconLayoutDashboard,
  iconMoon,
  iconPlus,
  iconSearchX,
  iconSettings,
  iconSun,
  iconUser,
  iconUserPlus,
  iconUsers,
} from "@dxnter/ui/icons";
import { color, font, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useMemo, useState } from "react";

import { keysOf } from "../workbench.tsx";
import { Demo, Demos } from "./frame.tsx";
import type { ReviewEntry } from "./frame.tsx";

// Group 4: CommandPalette and FilterBar. Every name is invented.

// The review draws each entry twice, in light and dark. Only the first
// palette on the page binds $mod+K, so one press opens one palette.
let shortcutOwner: symbol | null = null;
function useOwnsShortcut(): boolean {
  const [me] = useState(() => Symbol("palette"));
  const [owns, setOwns] = useState(false);
  useEffect(() => {
    if (shortcutOwner === null) {
      shortcutOwner = me;
    }
    // oxlint-disable-next-line react/set-state-in-effect -- the claim is a module-level slot taken after mount; a claim made while rendering would not survive Strict Mode's second mount.
    setOwns(shortcutOwner === me);
    return () => {
      if (shortcutOwner === me) {
        shortcutOwner = null;
      }
    };
  }, [me]);
  return owns;
}

const people = [
  "Mara Quill",
  "Theo Brandt",
  "Kofi Asante",
  "Ines Varga",
  "Lena Ostrova",
  "Pim de Wit",
];

function paletteCommands(log: (what: string) => void): Array<Command> {
  return [
    {
      id: "go-dashboard",
      label: "Dashboard",
      section: "Go to",
      icon: iconLayoutDashboard,
      href: "/dashboard",
      shortcut: "alt+1",
      priority: 3,
    },
    {
      id: "go-inbox",
      label: "Inbox",
      section: "Go to",
      icon: iconInbox,
      href: "/inbox",
      subtitle: "4 unread",
      shortcut: "alt+2",
      priority: 2,
    },
    {
      id: "go-projects",
      label: "Projects",
      section: "Go to",
      icon: iconFolder,
      href: "/projects",
      keywords: ["work", "boards"],
      priority: 1,
    },
    {
      id: "new-project",
      label: "New project",
      section: "Create",
      icon: iconPlus,
      shortcut: "alt+N",
      perform: () => log("New project"),
    },
    {
      id: "new-doc",
      label: "New document",
      section: "Create",
      icon: iconFileText,
      perform: () => log("New document"),
    },
    {
      id: "assign",
      label: "Assign to…",
      section: "This project",
      icon: iconUserPlus,
      keywords: ["owner", "person"],
    },
    ...people.map((name): Command => ({
      id: `assign-${name}`,
      label: name,
      parent: "assign",
      icon: iconUser,
      perform: () => log(`Assigned to ${name}`),
    })),
    {
      id: "copy-link",
      label: "Copy link",
      section: "This project",
      icon: iconCopy,
      shortcut: "alt+shift+C",
      perform: () => log("Copied link"),
    },
    {
      id: "archive",
      label: "Archive project",
      section: "This project",
      icon: iconArchive,
      subtitle: "Only owners can archive",
      disabled: true,
    },
    {
      id: "theme",
      label: "Change theme",
      section: "Preferences",
      icon: iconSun,
      keywords: ["dark mode", "appearance"],
    },
    {
      id: "theme-light",
      label: "Light",
      parent: "theme",
      icon: iconSun,
      perform: () => log("Theme: light"),
    },
    {
      id: "theme-dark",
      label: "Dark",
      parent: "theme",
      icon: iconMoon,
      perform: () => log("Theme: dark"),
    },
    {
      id: "compact",
      label: "Toggle compact rows",
      section: "Preferences",
      icon: iconSettings,
      keepOpen: true,
      perform: () => log("Toggled compact rows"),
    },
  ];
}

function PaletteButton() {
  const palette = useCommandPalette();
  return (
    <Button variant="secondary" onClick={palette.toggle}>
      Open command palette
      <span {...stylex.props(s.keys)}>
        {formatShortcut("$mod+K").map((key) => (
          <Kbd key={key}>{key}</Kbd>
        ))}
      </span>
    </Button>
  );
}

function AppCommands({ commands }: { commands: ReadonlyArray<Command> }) {
  useRegisterCommands(commands);
  return null;
}

function PageCommands({ log }: { log: (what: string) => void }) {
  const commands = useMemo(
    (): Array<Command> => [
      {
        id: "page-share",
        label: "Share this page",
        section: "Added by the page",
        icon: iconUsers,
        perform: () => log("Shared the page"),
      },
    ],
    [log],
  );
  useRegisterCommands(commands);
  return null;
}

function PaletteDemo() {
  const owns = useOwnsShortcut();
  const [last, setLast] = useState("Nothing yet");
  const log = useMemo(() => (what: string) => setLast(what), []);
  const commands = useMemo(() => paletteCommands(log), [log]);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [found, setFound] = useState<Array<Command>>([]);
  const [loading, setLoading] = useState(false);
  const [plainOpen, setPlainOpen] = useState(false);

  // A palette whose results come from a slow search.
  useEffect(() => {
    if (search.trim() === "") {
      return;
    }
    const timer = setTimeout(() => {
      const q = search.trim().toLowerCase();
      setFound(
        people.flatMap((name) =>
          name.toLowerCase().includes(q)
            ? [
                {
                  id: `person-${name}`,
                  label: name,
                  section: "People",
                  icon: iconUser,
                  perform: () => log(`Opened ${name}`),
                },
              ]
            : [],
        ),
      );
      setLoading(false);
    }, 600);
    return () => clearTimeout(timer);
  }, [search, log]);
  const searchFor = (query: string) => {
    setSearch(query);
    const searching = query.trim() !== "";
    setLoading(searching);
    if (!searching) {
      setFound([]);
    }
  };

  return (
    <Demos min={300}>
      <Demo title="Registered through CommandProvider" wide>
        <CommandProvider
          shortcut={owns ? "$mod+K" : false}
          bindShortcuts={owns}
        >
          <AppCommands commands={commands} />
          <PageCommands log={log} />
          <div {...stylex.props(s.row)}>
            <PaletteButton />
            <span {...stylex.props(s.small)}>
              Last command: <strong>{last}</strong>
            </span>
          </div>
          <CommandPalette label="Commands" />
        </CommandProvider>
      </Demo>
      <Demo title="Results from a slow search">
        <div {...stylex.props(s.row)}>
          <Button variant="secondary" onClick={() => setSearchOpen(true)}>
            Find a person
          </Button>
        </div>
        <CommandPalette
          label="Find a person"
          placeholder="Type a name…"
          commands={found}
          open={searchOpen}
          onOpenChange={setSearchOpen}
          query={search}
          onQueryChange={searchFor}
          loading={loading}
          shortcut={false}
          emptyMessage={(query) =>
            query === "" ? "Start typing a name" : `No one called “${query}”`
          }
        />
      </Demo>
      <Demo title="Without the footer">
        <div {...stylex.props(s.row)}>
          <Button variant="secondary" onClick={() => setPlainOpen(true)}>
            Open
          </Button>
        </div>
        <PlainPalette
          open={plainOpen}
          onOpenChange={setPlainOpen}
          commands={commands}
        />
      </Demo>
    </Demos>
  );
}

function PlainPalette({
  open,
  onOpenChange,
  commands,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  commands: ReadonlyArray<Command>;
}) {
  return (
    <CommandPalette
      label="Commands without hints"
      commands={commands}
      open={open}
      onOpenChange={onOpenChange}
      shortcut={false}
      hideFooter
    />
  );
}

// The filter bar, over a table of invented tasks.

interface Task {
  id: string;
  title: string;
  status: "backlog" | "todo" | "doing" | "review" | "done";
  priority: "urgent" | "high" | "medium" | "low";
  assignee: string;
  due: string;
}

const statusLabels: Record<Task["status"], string> = {
  backlog: "Backlog",
  todo: "To do",
  doing: "In progress",
  review: "In review",
  done: "Done",
};

const priorityLabels: Record<Task["priority"], string> = {
  urgent: "Urgent",
  high: "High",
  medium: "Medium",
  low: "Low",
};

const titles = [
  "Write the onboarding checklist",
  "Fix the export button on Safari",
  "Draft the spring newsletter",
  "Review the pricing page copy",
  "Migrate the archive to new storage",
  "Add keyboard shortcuts to the editor",
  "Audit color contrast on charts",
  "Rename the settings sections",
  "Plan the offsite agenda",
  "Clean up stale feature flags",
  "Speed up the search index",
  "Translate the help center",
  "Prepare the quarterly report",
  "Record the product walkthrough",
  "Update the privacy notice",
  "Interview three new customers",
  "Retire the old login page",
  "Sketch the mobile navigation",
  "Set up error alerts",
  "Tidy the design tokens",
];

const statuses = keysOf(statusLabels);
const priorities = keysOf(priorityLabels);

const tasks: Array<Task> = titles.map((title, i) => ({
  id: `T-${101 + i}`,
  title,
  status: statuses[(i * 3) % statuses.length] ?? "todo",
  priority: priorities[(i * 7) % priorities.length] ?? "medium",
  assignee: people[(i * 5) % people.length] ?? "Mara Quill",
  due: `Apr ${String(2 + ((i * 11) % 27)).padStart(2, "0")}`,
}));

const statusIcons = {
  backlog: iconCircleDashed,
  todo: iconCircle,
  doing: iconCircleDot,
  review: iconCircleDot,
  done: iconCircleCheck,
} as const;

const fields: Array<FilterField> = [
  {
    id: "status",
    label: "Status",
    icon: iconCircleDot,
    options: statuses.map((value) => ({
      value,
      label: statusLabels[value],
      icon: statusIcons[value],
    })),
  },
  {
    id: "priority",
    label: "Priority",
    icon: iconFlag,
    options: priorities.map((value) => ({
      value,
      label: priorityLabels[value],
    })),
  },
  {
    id: "assignee",
    label: "Assignee",
    icon: iconUser,
    options: people.map((name) => ({ value: name, label: name })),
  },
  { id: "title", label: "Title", icon: iconFileText, type: "text" },
];

const readers = {
  status: (task: Task) => task.status,
  priority: (task: Task) => task.priority,
  assignee: (task: Task) => task.assignee,
  title: (task: Task) => task.title,
  search: (task: Task) => `${task.id} ${task.title} ${task.assignee}`,
};

const priorityTone = {
  urgent: "danger",
  high: "warning",
  medium: "neutral",
  low: "neutral",
} as const;

const columns: Array<Column<Task>> = [
  { key: "id", header: "ID", mono: true },
  { key: "title", header: "Title", sortable: true },
  {
    key: "status",
    header: "Status",
    sortable: true,
    value: (task) => statuses.indexOf(task.status),
    cell: (task) => statusLabels[task.status],
  },
  {
    key: "priority",
    header: "Priority",
    sortable: true,
    value: (task) => priorities.indexOf(task.priority),
    cell: (task) => (
      <Badge tone={priorityTone[task.priority]} size="sm">
        {priorityLabels[task.priority]}
      </Badge>
    ),
  },
  { key: "assignee", header: "Assignee", sortable: true },
  { key: "due", header: "Due", sortable: true },
];

const sortOptions = [
  { value: "title", label: "Title" },
  { value: "status", label: "Status" },
  { value: "priority", label: "Priority" },
  { value: "due", label: "Due date" },
];

const startState = filtersFromSearchParams(
  "f=status.is:todo,doing,review&sort=priority.asc",
  fields,
  sortOptions,
);

function FilterDemo() {
  const filters = useFilterState({ defaultValue: startState });
  const { state } = filters;
  const rows = tasks.filter((task) => matchesFilters(task, state, readers));
  const link = filtersToSearchParams(state).toString();
  return (
    <Demos min={320}>
      <Demo title="Over a table, with sort and a shareable link" wide>
        <FilterBar
          fields={fields}
          value={state}
          onValueChange={filters.setState}
          searchLabel="Search tasks"
          sortOptions={sortOptions}
          resultCount={rows.length}
          totalCount={tasks.length}
          actions={
            <Button size="sm" icon={iconPlus}>
              New task
            </Button>
          }
        />
        <p {...stylex.props(s.link)}>
          ?{link === "" ? "(no filters)" : decodeURIComponent(link)}
        </p>
        <DataTable
          aria-label="Tasks"
          columns={columns}
          rows={rows}
          getRowId={(task) => task.id}
          density="compact"
          sort={
            state.sort
              ? {
                  key: state.sort.field,
                  direction:
                    state.sort.direction === "asc" ? "ascending" : "descending",
                }
              : null
          }
          onSortChange={(sort) =>
            filters.setSort(
              sort
                ? {
                    field: sort.key,
                    direction: sort.direction === "ascending" ? "asc" : "desc",
                  }
                : undefined,
            )
          }
          empty={
            <EmptyState
              size="sm"
              icon={iconSearchX}
              title="No tasks match"
              titleAs="p"
              description="Try fewer filters, or a shorter search."
              actions={
                <Button size="sm" variant="secondary" onClick={filters.clear}>
                  Clear filters
                </Button>
              }
            />
          }
        />
      </Demo>
      <Demo title="Fields only, uncontrolled">
        <FilterBar
          fields={fields.slice(0, 3)}
          noSearch
          defaultValue={{
            query: "",
            filters: [
              {
                id: "p",
                field: "priority",
                operator: "is-not",
                value: ["low"],
              },
              { id: "a", field: "assignee", operator: "is", value: [] },
            ],
          }}
        />
      </Demo>
      <Demo title="Nothing left">
        <FilterBar
          fields={fields}
          defaultValue={{
            query: "zebra",
            filters: [
              {
                id: "t",
                field: "title",
                operator: "contains",
                value: "invoice",
              },
            ],
          }}
          resultCount={0}
          totalCount={tasks.length}
        />
      </Demo>
    </Demos>
  );
}

export const find: ReadonlyArray<ReviewEntry> = [
  {
    id: "command-palette",
    title: "Command palette",
    note: "Every command in one modal search, opened with ⌘K or Ctrl+K. Commands are grouped into sections, can open a page of more commands, go through the router or run, and show their own shortcut, which CommandProvider also binds on the page. Matches are highlighted and the count is announced.",
    tryList: [
      "⌘K or Ctrl+K anywhere on the page, then type “np” or “dark”: a search finds commands on every page, with the path before them.",
      "Choose Assign to…, then Backspace on the empty search to go back.",
      "Escape clears the search, then goes back a page, then closes.",
      "Alt+N runs New project without opening anything. Toggle compact rows keeps the palette open.",
      "Find a person: results arrive after a pause, with a spinner in place of the search icon.",
    ],
    phoneHeight: 760,
    render: () => <PaletteDemo />,
  },
  {
    id: "filter-bar",
    title: "Filter bar",
    note: "Search, filters and sort above a list. Each filter is a token of field, operator, values and remove, all editable in place; the Filter menu adds them from Ivy's Menu, and values are picked with Ivy's Combobox. The state reads from and writes to the URL. On a phone the tokens fold into a Filters sheet.",
    tryList: [
      "Filter › Status › check a value: it joins the Status token. Two values read “is any of”.",
      "Click “is” in a token to switch it to “is not”.",
      "Filter › Title adds a text filter with its field focused.",
      "Sort from the menu or a column header: they stay in step.",
      "Show at phone width, then tap Filters (n): Reset and Show n results.",
    ],
    phoneHeight: 820,
    render: () => <FilterDemo />,
  },
];

const s = stylex.create({
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 },
  keys: { display: "inline-flex", gap: 2, marginInlineStart: 8 },
  small: { fontSize: text.smallSize, color: color.textSecondary },
  link: {
    margin: 0,
    fontFamily: font.mono,
    fontSize: text.smallSize,
    color: color.textMuted,
    overflowWrap: "anywhere",
  },
});
