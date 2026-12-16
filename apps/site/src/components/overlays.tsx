import {
  AlertDialog,
  AppShell,
  Badge,
  Button,
  Callout,
  Checkbox,
  Dialog,
  DialogClose,
  Field,
  Icon,
  IconButton,
  Input,
  Kbd,
  Menu,
  MenuCheckboxItem,
  MenuGroup,
  MenuItem,
  MenuLinkItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSubmenu,
  MetricCard,
  PageHeader,
  Popover,
  Select,
  Sheet,
  Textarea,
  ThemeScope,
  Tooltip,
  useToast,
} from "@dxnter/ui";
import type { NavSection, ShellBrand } from "@dxnter/ui";
import {
  iconBell,
  iconChartColumn,
  iconCopy,
  iconDownload,
  iconEllipsis,
  iconFolder,
  iconHouse,
  iconListFilter,
  iconLogOut,
  iconPencil,
  iconPlus,
  iconSearch,
  iconSettings,
  iconTrash2,
  iconUsers,
} from "@dxnter/ui/icons";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { Section } from "../workbench.tsx";
import { people } from "./fixtures.tsx";
import { Demo, Rules, Themes } from "./frame.tsx";

// Icon buttons, overlays, toasts and the app frame. Every name here is
// invented (see fixtures.tsx).

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

export function OverlaySections() {
  return (
    <>
      <Section
        title="Icon button and keys"
        note="An icon button is square, named by its label, and quiet by default. Give it a tooltip when the icon alone may not say what it does. Buttons can lead with an icon too."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <Demo title="Icon buttons, with tooltips">
              <div {...stylex.props(s.row)}>
                {(["sm", "md", "lg"] as const).map((size) => (
                  <Tooltip key={size} content={`Edit (${size})`}>
                    <IconButton label="Edit" size={size} icon={iconPencil} />
                  </Tooltip>
                ))}
                <Tooltip content="Copy link">
                  <IconButton
                    label="Copy link"
                    variant="secondary"
                    icon={iconCopy}
                  />
                </Tooltip>
                <Tooltip content="New project" shortcut={["N"]}>
                  <IconButton
                    label="New project"
                    variant="primary"
                    icon={iconPlus}
                  />
                </Tooltip>
                <Tooltip content="Delete">
                  <IconButton
                    label="Delete"
                    variant="danger"
                    icon={iconTrash2}
                  />
                </Tooltip>
                <IconButton label="Search" disabled icon={iconSearch} />
              </div>
            </Demo>
            <Demo title="Buttons with icons">
              <div {...stylex.props(s.row)}>
                <Button variant="primary" icon={iconPlus}>
                  New project
                </Button>
                <Button icon={iconDownload}>Export</Button>
                <Button variant="ghost" size="sm" icon={iconListFilter}>
                  Filter
                </Button>
                <Button variant="danger-subtle" icon={iconLogOut}>
                  Sign out
                </Button>
              </div>
            </Demo>
            <Demo title="Keys">
              <div {...stylex.props(s.row)}>
                <span {...stylex.props(s.inline)}>
                  Search with <Kbd>⌘</Kbd>
                  <Kbd>K</Kbd>
                </span>
                <span {...stylex.props(s.inline)}>
                  Close with <Kbd>Esc</Kbd>
                </span>
              </div>
            </Demo>
          </div>
        </Themes>
      </Section>

      <Section
        title="Dialog"
        note="A window for a short task. Focus moves in and is held there, the page behind goes inert, and closing returns focus to the trigger. A dialog can open another; the one behind steps back. An alert dialog asks before an action the user may regret: it ignores clicks outside, starts on Cancel, and keeps the confirm button loading until the action finishes."
      >
        <Themes>
          <div {...stylex.props(s.row)}>
            <RenameDialog />
            <Dialog
              trigger={<Button>Invite people</Button>}
              title="Invite people"
              description="They get an email with a link that expires in 7 days."
              size="lg"
              footer={
                <>
                  <DialogClose>
                    <Button>Cancel</Button>
                  </DialogClose>
                  <Dialog
                    trigger={<Button variant="primary">Review invites</Button>}
                    title="Send 2 invites?"
                    size="sm"
                    footer={
                      <>
                        <DialogClose>
                          <Button>Back</Button>
                        </DialogClose>
                        <DialogClose>
                          <Button variant="primary">Send</Button>
                        </DialogClose>
                      </>
                    }
                  >
                    Ruth Calloway and Sol Marquez will join as viewers.
                  </Dialog>
                </>
              }
            >
              <div {...stylex.props(s.form)}>
                <Field
                  label="Emails"
                  description="Separate addresses with commas."
                >
                  <Textarea placeholder="name@example.com" rows={3} />
                </Field>
                <Field label="Role">
                  <Select
                    items={[
                      { value: "viewer", label: "Viewer" },
                      { value: "editor", label: "Editor" },
                      { value: "owner", label: "Owner" },
                    ]}
                    defaultValue="viewer"
                  />
                </Field>
              </div>
            </Dialog>
            <MediaDialog />
            <AlertDialog
              trigger={<Button variant="danger">Delete project</Button>}
              title="Delete Atlas migration?"
              description="Its 1,204 runs and their logs go too. This cannot be undone."
              confirmLabel="Delete"
              tone="danger"
              onConfirm={() => wait(900)}
            />
            <AlertDialog
              trigger={<Button>Leave workspace</Button>}
              title="Leave Northwind?"
              description="You lose access until someone invites you again."
              confirmLabel="Leave"
            />
          </div>
        </Themes>
        <Rules
          rules={[
            "The title names the task; an alert dialog's title is the question, and its confirm button repeats the verb.",
            "Cancel first, the action last. Danger only for what destroys or cannot be undone.",
            "Keep dialogs short. A task that needs scrolling or a second step belongs on a page.",
          ]}
        />
      </Section>

      <Section
        title="Sheet"
        note="A panel that slides in from an edge and swipes back to it: navigation on a phone, filters, or a record beside a list. Side sheets come in three widths. On a phone a right sheet comes up from the bottom, follows the finger, and closes on a flick or a long drag; a list inside scrolls first. Given a container, a sheet opens inside it, with its menus and selects."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <div {...stylex.props(s.row)}>
              <FiltersSheet />
              <Sheet
                side="left"
                size="sm"
                trigger={<Button>From the left</Button>}
                title="Workspaces"
              >
                <p {...stylex.props(s.muted)}>
                  Northwind, Atlas Labs and Fieldnotes.
                </p>
              </Sheet>
              <Sheet
                trigger={<Button>With media</Button>}
                media={<img src={landscape} alt="" />}
                title="Lighthouse walk"
                description="4.2 km along the cliffs, about 70 minutes."
                footer={
                  <>
                    <Button>Save</Button>
                    <Button variant="primary">Start</Button>
                  </>
                }
              >
                <p {...stylex.props(s.muted)}>
                  Steep for the first kilometer, then level to the point.
                </p>
              </Sheet>
              <LongSheet />
              <LongSheet fullHeight />
              <Sheet
                side="bottom"
                trigger={<Button>Bottom sheet</Button>}
                title="Share"
                description="Anyone with the link can view."
              >
                <div {...stylex.props(s.share)}>
                  <Input defaultValue="https://example.com/p/7f3a2c" readOnly />
                  <Button icon={iconCopy}>Copy</Button>
                </div>
              </Sheet>
            </div>
            <Demo title="Inside a player that goes full screen">
              <Player />
            </Demo>
            <Demo title="A toast over a phone's bottom sheet, under 640px wide">
              <div {...stylex.props(s.row)}>
                <ToastOverSheet tall={false} />
                <ToastOverSheet tall />
              </div>
            </Demo>
          </div>
        </Themes>
      </Section>

      <Section
        title="Popover"
        note="Content anchored to a trigger: details, a short form, or options that are not actions. It closes on Escape or a click outside."
      >
        <Themes>
          <div {...stylex.props(s.row)}>
            <Popover
              trigger={<Button>Details</Button>}
              title="Atlas migration"
              description="Moves records to the new schema, 500 at a time."
            >
              <div {...stylex.props(s.details)}>
                <span>Owner</span>
                <span>Mara Quill</span>
                <span>Runs</span>
                <span>1,204</span>
                <span>Status</span>
                <span>
                  <Badge tone="info" dot>
                    Running
                  </Badge>
                </span>
              </div>
            </Popover>
            <Popover
              trigger={<Button icon={iconPencil}>Rename</Button>}
              title="Rename"
              closeButton
              side="top"
            >
              <div {...stylex.props(s.form)}>
                <Input defaultValue="Atlas migration" aria-label="Name" />
                <Button size="sm" variant="primary">
                  Save
                </Button>
              </div>
            </Popover>
            <Popover
              trigger={<Button variant="ghost">Hover for help</Button>}
              openOnHover
              description="Paused jobs keep their schedule and resume where they stopped."
            />
          </div>
        </Themes>
      </Section>

      <Section
        title="Menu"
        note="Actions behind a button. Items run and close; checkbox and radio items set an option and stay open; links navigate; submenus nest. Arrow keys move, typing jumps to an item, and Escape closes."
      >
        <Themes>
          <div {...stylex.props(s.row)}>
            <MenuDemo />
            <Menu
              trigger={
                <IconButton
                  label="More actions"
                  variant="secondary"
                  icon={iconEllipsis}
                />
              }
              align="end"
            >
              <MenuItem icon={iconPencil}>Rename</MenuItem>
              <MenuItem icon={iconCopy} shortcut="⌘D">
                Duplicate
              </MenuItem>
              <MenuSubmenu label="Move to" icon={iconFolder}>
                <MenuItem>Northwind</MenuItem>
                <MenuItem>Atlas Labs</MenuItem>
                <MenuItem disabled>Fieldnotes (read only)</MenuItem>
              </MenuSubmenu>
              <MenuLinkItem href="#activity" icon={iconChartColumn}>
                View activity
              </MenuLinkItem>
              <MenuSeparator />
              <MenuItem icon={iconTrash2} tone="danger" shortcut="⌫">
                Delete
              </MenuItem>
            </Menu>
          </div>
        </Themes>
        <Rules
          rules={[
            "Items are verbs. Options and choices are nouns or adjectives.",
            "Destructive items go last, after a separator, and ask before they act.",
            "A menu is for actions. To choose a value for a form, use a select.",
          ]}
        />
      </Section>

      <Section
        title="Toast"
        note="A short notice of what just happened, stacked at the bottom corner. It leaves after five seconds, or ten when it holds an action, pauses while hovered or focused, and swipes away. Failures interrupt a screen reader. F6 moves focus into the stack. An open sheet or dialog keeps its footer: the stack steps beside it, or above it on a phone (try Reset in the Filters sheet)."
      >
        <ToastDemo />
      </Section>

      <Section
        title="App shell"
        note="The frame around every screen: brand, navigation, actions and the page. Navigation runs across the top or down a sidebar. The shell switches by its own width, not the window's, so below 600px (860px with a sidebar) navigation moves into a sheet behind a menu button."
      >
        <ShellDemos />
      </Section>

      <Section
        title="Page header and metric card"
        note="The top of a page, with its actions wrapping under the title when there is no room. Metric cards show one number with its change and context; the change is colored by whether it is good news, not by its direction."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <PageHeader
              level={2}
              eyebrow="Projects / Atlas"
              title="Atlas migration"
              description="Moves records to the new schema."
              actions={
                <>
                  <Button>Pause</Button>
                  <Button variant="primary">Run now</Button>
                </>
              }
            />
            <div {...stylex.props(s.tiles)}>
              <MetricCard
                label="Runs"
                value="1,204"
                change={{ label: "+86", direction: "up" }}
                note="Since last week"
              />
              <MetricCard
                label="Response time"
                value="182"
                unit="ms"
                change={{
                  label: "−14 ms",
                  direction: "down",
                  sentiment: "positive",
                }}
                note="Median, last hour"
              />
              <MetricCard
                label="Failures"
                value="7"
                change={{ label: "+3", direction: "up", sentiment: "negative" }}
                note="Today"
              />
              <MetricCard label="Storage" value="61%" note="Of 2 TB" loading />
            </div>
          </div>
        </Themes>
      </Section>
    </>
  );
}

// An invented backdrop: a harbor at dusk, drawn rather than photographed,
// with a bright sky so the close button is seen over a light picture.
const landscape = `data:image/svg+xml,${encodeURIComponent(
  // oxlint-disable-next-line ivy/color-literal -- fixture artwork, not interface color
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="sky" x2="0" y2="1"><stop offset="0" stop-color="#f6d8b8"/><stop offset=".55" stop-color="#e9a27a"/><stop offset="1" stop-color="#8c5a6e"/></linearGradient><linearGradient id="sea" x2="0" y2="1"><stop offset="0" stop-color="#5b5476"/><stop offset="1" stop-color="#2a2840"/></linearGradient></defs><rect width="320" height="180" fill="url(#sky)"/><circle cx="226" cy="92" r="20" fill="#fff2d6" opacity=".9"/><path d="M0 112 L60 86 L104 104 L158 78 L214 108 L262 92 L320 110 V180 H0Z" fill="#6c4a62"/><rect y="120" width="320" height="60" fill="url(#sea)"/><path d="M200 124h52M186 134h80M210 146h40" stroke="#f6c9a0" stroke-width="2" opacity=".6"/><path d="M70 128v-22l4-4 4 4v22z" fill="#2a2234"/><path d="M68 102h12l-6-8z" fill="#f2b766"/></svg>',
)}`;

function MediaDialog() {
  return (
    <Dialog
      trigger={<Button>With media</Button>}
      media={<img src={landscape} alt="" />}
      title="Harbor at dusk"
      description="Kept by Ines Okafor · 3 photos · Added in March"
      footer={
        <>
          <DialogClose>
            <Button>Close</Button>
          </DialogClose>
          <Button variant="primary">Open album</Button>
        </>
      }
    >
      <div {...stylex.props(s.details)}>
        <span>Place</span>
        <span>North pier</span>
        <span>Taken</span>
        <span>14 March, 18:42</span>
        <span>Camera</span>
        <span>Fieldnotes 2</span>
      </div>
    </Dialog>
  );
}

/**
 * Reset keeps the sheet open and offers an undo, so the toast lands while
 * the sheet's footer is on screen and steps aside from it.
 */
function FiltersSheet() {
  const toast = useToast();
  return (
    <Sheet
      trigger={<Button icon={iconListFilter}>Filters</Button>}
      title="Filters"
      description="Narrow the jobs shown."
      footer={
        <>
          <Button
            onClick={() =>
              toast.add({
                title: "Filters reset",
                action: { label: "Undo", onClick: () => {} },
              })
            }
          >
            Reset
          </Button>
          <Button variant="primary">Apply</Button>
        </>
      }
    >
      <div {...stylex.props(s.form)}>
        <Field label="Owner">
          <Select items={people.slice(0, 6)} placeholder="Anyone" />
        </Field>
        <Checkbox label="Failed jobs only" />
        <Checkbox label="Include paused jobs" defaultChecked />
      </div>
    </Sheet>
  );
}

const speeds = [
  { value: "0.75", label: "0.75×" },
  { value: "1", label: "Normal" },
  { value: "1.5", label: "1.5×" },
  { value: "2", label: "2×" },
];

/**
 * A mock video player. Its settings sheet opens inside it, so the sheet, the
 * menu and select inside the sheet, and its toast all stay on screen when
 * the player goes full screen.
 */
function Player() {
  const [player, setPlayer] = useState<HTMLDivElement | null>(null);
  const [full, setFull] = useState(false);
  const [quality, setQuality] = useState("auto");
  const toast = useToast();
  useEffect(() => {
    const change = () => setFull(document.fullscreenElement === player);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, [player]);
  return (
    <div ref={setPlayer} {...stylex.props(s.player)}>
      <img src={landscape} alt="" {...stylex.props(s.picture)} />
      <div data-theme="dark" {...stylex.props(s.controls)}>
        <Sheet
          container={player}
          trigger={<Button icon={iconSettings}>Settings</Button>}
          title="Playback"
          footer={
            <Button
              variant="primary"
              onClick={() => toast.add({ title: "Saved as your default" })}
            >
              Save as default
            </Button>
          }
        >
          <div {...stylex.props(s.form)}>
            <Menu trigger={<Button>Quality: {quality}</Button>}>
              <MenuRadioGroup
                label="Quality"
                value={quality}
                onValueChange={setQuality}
              >
                <MenuRadioItem value="auto">Auto</MenuRadioItem>
                <MenuRadioItem value="1080p">1080p</MenuRadioItem>
                <MenuRadioItem value="720p">720p</MenuRadioItem>
                <MenuRadioItem value="480p">480p</MenuRadioItem>
              </MenuRadioGroup>
            </Menu>
            <Field label="Speed">
              <Select items={speeds} defaultValue="1" />
            </Field>
            <Checkbox label="Subtitles" defaultChecked />
          </div>
        </Sheet>
        <Button
          onClick={() =>
            full ? document.exitFullscreen() : player?.requestFullscreen()
          }
        >
          {full ? "Exit full screen" : "Full screen"}
        </Button>
      </div>
    </div>
  );
}

/**
 * A bottom sheet with a warning in its body and a button that raises a
 * toast. On a phone the toast sits above a short sheet, clear of the
 * warning, and docks at the top of the screen over a tall one.
 */
function ToastOverSheet({ tall }: { tall: boolean }) {
  const toast = useToast();
  return (
    <Sheet
      trigger={<Button icon={iconDownload}>{tall ? "Tall" : "Short"}</Button>}
      title="Save maps for offline"
      description="Coastal trail, 14 maps, 2.3 GB."
      footer={
        <Button
          variant="primary"
          onClick={() =>
            toast.add({
              title: "Saving 14 maps",
              action: { label: "Undo", onClick: () => {} },
            })
          }
        >
          Save
        </Button>
      }
    >
      <div {...stylex.props(s.form)}>
        <Callout tone="warning" title="Only 3.1 GB free">
          Saving pauses when the device has under 1 GB left.
        </Callout>
        {tall &&
          Array.from({ length: 14 }, (_, index) => (
            <Checkbox
              key={index}
              label={`Section ${index + 1}`}
              defaultChecked
            />
          ))}
      </div>
    </Sheet>
  );
}

/** A sheet long enough to scroll, to show a drag scrolls it before closing it. */
function LongSheet({ fullHeight = false }: { fullHeight?: boolean }) {
  return (
    <Sheet
      fullHeight={fullHeight}
      trigger={
        <Button>{fullHeight ? "Full height on phones" : "Long list"}</Button>
      }
      footer={
        fullHeight ? <span>Choose one or more workspaces.</span> : undefined
      }
      title="Choose a workspace"
      description="Drag down on the list once it is scrolled to its top to close."
    >
      <div {...stylex.props(s.form)}>
        {Array.from({ length: 30 }, (_, index) => (
          <Checkbox key={index} label={`Workspace ${index + 1}`} />
        ))}
      </div>
    </Sheet>
  );
}

function RenameDialog() {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      trigger={<Button>Rename</Button>}
      title="Rename project"
      description="The new name shows in every report and link."
      size="sm"
      footer={
        <>
          <DialogClose>
            <Button>Cancel</Button>
          </DialogClose>
          <Button
            variant="primary"
            onClick={() => {
              setOpen(false);
              toast.add({ title: "Project renamed", tone: "success" });
            }}
          >
            Save
          </Button>
        </>
      }
    >
      <Field label="Name">
        <Input defaultValue="Atlas migration" />
      </Field>
    </Dialog>
  );
}

function MenuDemo() {
  const [columns, setColumns] = useState({
    owner: true,
    runs: true,
    id: false,
  });
  const [sort, setSort] = useState("name");
  return (
    <Menu trigger={<Button>View options</Button>}>
      <MenuGroup label="Columns">
        <MenuCheckboxItem
          checked={columns.owner}
          onCheckedChange={(owner) => setColumns({ ...columns, owner })}
        >
          Owner
        </MenuCheckboxItem>
        <MenuCheckboxItem
          checked={columns.runs}
          onCheckedChange={(runs) => setColumns({ ...columns, runs })}
        >
          Runs
        </MenuCheckboxItem>
        <MenuCheckboxItem
          checked={columns.id}
          onCheckedChange={(id) => setColumns({ ...columns, id })}
        >
          ID
        </MenuCheckboxItem>
      </MenuGroup>
      <MenuSeparator />
      <MenuRadioGroup label="Sort by" value={sort} onValueChange={setSort}>
        <MenuRadioItem value="name">Name</MenuRadioItem>
        <MenuRadioItem value="runs">Runs</MenuRadioItem>
        <MenuRadioItem value="updated">Last updated</MenuRadioItem>
      </MenuRadioGroup>
    </Menu>
  );
}

function ToastDemo() {
  const toast = useToast();
  return (
    <div {...stylex.props(s.row)}>
      <Button
        onClick={() => toast.add({ title: "Project renamed", tone: "success" })}
      >
        Success
      </Button>
      <Button
        onClick={() =>
          toast.add({
            title: "Project archived",
            description: "It keeps its history for 90 days.",
            action: {
              label: "Undo",
              onClick: () => toast.add({ title: "Restored" }),
            },
          })
        }
      >
        With undo
      </Button>
      <Button
        onClick={() =>
          toast.add({
            title: "Could not export",
            description: "The destination refused the upload.",
            tone: "danger",
          })
        }
      >
        Failure
      </Button>
      <Button
        onClick={() =>
          toast.add({
            title: "Storage almost full",
            description: "61% of 2 TB used.",
            tone: "warning",
          })
        }
      >
        Warning
      </Button>
      <Button
        onClick={() =>
          toast.promise(wait(1500), {
            loading: "Exporting 1,204 runs…",
            success: "Export ready",
            error: "Could not export",
          })
        }
      >
        Loading, then done
      </Button>
    </div>
  );
}

const shellNav: Array<NavSection> = [
  {
    items: [
      {
        label: "Overview",
        href: "#overview",
        icon: <Icon icon={iconHouse} />,
        current: true,
      },
      {
        label: "Projects",
        href: "#projects",
        icon: <Icon icon={iconFolder} />,
        count: 12,
      },
      {
        label: "Reports",
        href: "#reports",
        icon: <Icon icon={iconChartColumn} />,
      },
    ],
  },
  {
    label: "Workspace",
    items: [
      { label: "Members", href: "#members", icon: <Icon icon={iconUsers} /> },
      {
        label: "Settings",
        href: "#settings",
        icon: <Icon icon={iconSettings} />,
      },
    ],
  },
];

const brandLook = stylex.create({
  mark: {
    display: "block",
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: color.accentSolid,
  },
});

/** An invented app's brand, which the shell lays out as its link home. */
export const brand: ShellBrand = {
  mark: <span {...stylex.props(brandLook.mark)} />,
  name: "Northwind",
  href: "#home",
};

function ShellActions() {
  return (
    <>
      <Tooltip content="Search" shortcut={["⌘", "K"]}>
        <IconButton label="Search" icon={iconSearch} />
      </Tooltip>
      <Tooltip content="Notifications">
        <IconButton label="Notifications" icon={iconBell} />
      </Tooltip>
    </>
  );
}

// The shell switches by its own width, so these run full width, light
// above dark, rather than in the half-width pairs the other demos use.
function Stacked({ children }: { children: ReactNode }) {
  return (
    <div {...stylex.props(s.stack)}>
      {(["light", "dark"] as const).map((theme) => (
        <ThemeScope key={theme} theme={theme} xstyle={s.panel}>
          {children}
        </ThemeScope>
      ))}
    </div>
  );
}

function ShellDemos() {
  return (
    <div {...stylex.props(s.stack)}>
      <Demo title="Header navigation">
        <Stacked>
          <AppShell
            brand={brand}
            nav={shellNav[0]?.items ?? []}
            actions={<ShellActions />}
            fullHeight={false}
            xstyle={s.shell}
          >
            <ShellPage />
          </AppShell>
        </Stacked>
      </Demo>
      <Demo title="Sidebar navigation, with sections">
        <Stacked>
          <AppShell
            layout="sidebar"
            brand={brand}
            nav={shellNav}
            actions={<ShellActions />}
            sidebarFooter={
              <span {...stylex.props(s.muted)}>Free plan · 3 of 5 seats</span>
            }
            fullHeight={false}
            xstyle={s.shell}
          >
            <ShellPage />
          </AppShell>
        </Stacked>
      </Demo>
      <Demo title="Narrow: navigation in a glass tab bar, Search set apart">
        <Themes>
          <AppShell
            brand={brand}
            nav={[
              ...shellNav.flatMap((section) => section.items).slice(0, 4),
              {
                label: "Search",
                href: "#search",
                icon: <Icon icon={iconSearch} />,
                apart: true,
              },
            ]}
            phoneNav="tabs"
            fullHeight={false}
            xstyle={[s.shell, s.narrow, s.phone]}
          >
            <ShellPage />
            <ShellPage />
          </AppShell>
        </Themes>
      </Demo>
      <Demo title="Narrow: navigation moves into a sheet">
        <Themes>
          <AppShell
            brand={brand}
            nav={shellNav[0]?.items ?? []}
            actions={<ShellActions />}
            fullHeight={false}
            xstyle={[s.shell, s.narrow]}
          >
            <ShellPage />
          </AppShell>
        </Themes>
      </Demo>
    </div>
  );
}

function ShellPage() {
  return (
    <div {...stylex.props(s.page)}>
      <PageHeader
        level={3}
        title="Overview"
        description="Updated 4 minutes ago"
      />
      <div {...stylex.props(s.tiles)}>
        <MetricCard
          label="Open tasks"
          value="128"
          note="12 more than last week"
        />
        <MetricCard label="Completed" value="1,904" note="This month" />
      </div>
    </div>
  );
}

const s = stylex.create({
  stack: { display: "flex", flexDirection: "column", gap: 20, minWidth: 0 },
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 },
  inline: {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    marginInlineEnd: 16,
    color: color.textSecondary,
  },
  form: { display: "flex", flexDirection: "column", gap: 12 },
  share: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    gap: 8,
  },
  muted: { margin: 0, color: color.textMuted, fontSize: text.smallSize },
  details: {
    display: "grid",
    gridTemplateColumns: "auto 1fr",
    columnGap: 16,
    rowGap: 6,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
  },
  tiles: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
    gap: 12,
  },
  shell: {
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    overflow: "hidden",
  },
  narrow: { maxWidth: 360 },
  player: {
    position: "relative",
    aspectRatio: "16 / 9",
    width: "100%",
    maxWidth: 560,
    // Room for the settings sheet on a phone, where 16:9 is a sliver.
    minHeight: 360,
    borderRadius: radius.card,
    overflow: "hidden",
    backgroundColor: color.surfaceSunken,
  },
  picture: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    objectFit: "cover",
  },
  controls: {
    position: "absolute",
    insetInline: 12,
    bottom: 12,
    display: "flex",
    justifyContent: "flex-end",
    gap: 8,
  },
  // A phone-height window that scrolls, so the tab bar floats over the page.
  phone: { height: 560, overflowY: "auto" },
  panel: {
    padding: 20,
    borderRadius: radius.frame,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceCanvas,
    color: color.textPrimary,
    minWidth: 0,
  },
  page: { display: "flex", flexDirection: "column", gap: 16, padding: 16 },
});
