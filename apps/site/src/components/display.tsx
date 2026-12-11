import {
  Avatar,
  Badge,
  Button,
  Callout,
  DataTable,
  DescriptionItem,
  DescriptionList,
  EmptyState,
  EventTimeline,
  Field,
  IconButton,
  Progress,
  Rail,
  Select,
  Skeleton,
  Switch,
  Tab,
  TabList,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TabPanel,
  Tabs,
} from "@dxnter/ui";
import type { BadgeProps, Column, Density, Sort, Tone } from "@dxnter/ui";
import {
  iconArrowUpRight,
  iconBell,
  iconCheck,
  iconCircleAlert,
  iconClock,
  iconDownload,
  iconFolderOpen,
  iconInbox,
  iconLayoutGrid,
  iconLock,
  iconPlus,
  iconSearchX,
} from "@dxnter/ui/icons";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";

import { Section } from "../workbench.tsx";
import { jobs, titles } from "./fixtures.tsx";
import type { Job, Title } from "./fixtures.tsx";
import { Demo, Fields, Rules, Themes } from "./frame.tsx";

// Badge, Callout, Tabs, Table, Progress, Avatar, Rail, Skeleton, EmptyState
// and DescriptionList in their variants and states. Every record here is
// invented (see fixtures.tsx).

const tones: ReadonlyArray<Tone> = [
  "neutral",
  "accent",
  "info",
  "success",
  "warning",
  "danger",
];
const badgeVariants: ReadonlyArray<NonNullable<BadgeProps["variant"]>> = [
  "subtle",
  "solid",
  "outline",
];
const toneLabel: Record<Tone, string> = {
  neutral: "Draft",
  accent: "New",
  info: "Running",
  success: "Healthy",
  warning: "Degraded",
  danger: "Failed",
};

export function ago(minutes: number) {
  if (minutes < 1) {
    return "Just now";
  }
  if (minutes < 60) {
    return `${minutes} min ago`;
  }
  if (minutes < 1440) {
    return `${Math.round(minutes / 60)} h ago`;
  }
  return `${Math.round(minutes / 1440)} d ago`;
}

function seconds(total: number) {
  return total < 60
    ? `${total} s`
    : `${Math.floor(total / 60)} min ${total % 60} s`;
}

const number = new Intl.NumberFormat("en-US");

export const jobColumns: Array<Column<Job>> = [
  { key: "name", header: "Job", sortable: true },
  { key: "id", header: "ID", mono: true },
  {
    key: "status",
    header: "Status",
    sortable: true,
    value: (job) => job.status.label,
    cell: (job) => (
      <Badge tone={job.status.tone} dot>
        {job.status.label}
      </Badge>
    ),
  },
  { key: "owner", header: "Owner", muted: true, sortable: true },
  {
    key: "runs",
    header: "Runs",
    numeric: true,
    sortable: true,
    cell: (job) => number.format(job.runs),
  },
];

const wideColumns: Array<Column<Job>> = [
  ...jobColumns,
  {
    key: "lastRun",
    header: "Last run",
    numeric: true,
    sortable: true,
    compare: (a, b) => b.lastRun - a.lastRun,
    cell: (job) => ago(job.lastRun),
  },
  {
    key: "duration",
    header: "Median time",
    numeric: true,
    sortable: true,
    cell: (job) => seconds(job.duration),
  },
];

const densities: Array<{ value: Density; label: string }> = [
  { value: "compact", label: "Compact" },
  { value: "regular", label: "Regular" },
  { value: "relaxed", label: "Relaxed" },
];

export function DisplaySections() {
  return (
    <>
      <Section
        title="Badge"
        note="A short, non-interactive label for a status, a category or a count. Subtle for most, solid for the one that must stand out, outline for a quiet label among others. The dot reads at a glance in a table column."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <table {...stylex.props(s.grid)}>
              <thead>
                <tr>
                  <th />
                  {badgeVariants.map((variant) => (
                    <th key={variant} {...stylex.props(s.colHead)}>
                      {variant}
                    </th>
                  ))}
                  <th {...stylex.props(s.colHead)}>dot</th>
                </tr>
              </thead>
              <tbody>
                {tones.map((tone) => (
                  <tr key={tone}>
                    <th {...stylex.props(s.rowHead)}>{tone}</th>
                    {badgeVariants.map((variant) => (
                      <td key={variant} {...stylex.props(s.cell)}>
                        <Badge tone={tone} variant={variant}>
                          {toneLabel[tone]}
                        </Badge>
                      </td>
                    ))}
                    <td {...stylex.props(s.cell)}>
                      <Badge tone={tone} dot>
                        {toneLabel[tone]}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Demo title="Sizes, counts and icons">
              <div {...stylex.props(s.row)}>
                <Badge size="sm">Small</Badge>
                <Badge>Medium</Badge>
                <Badge tone="accent" variant="solid" size="sm">
                  3
                </Badge>
                <Badge tone="danger" variant="solid">
                  12
                </Badge>
                <Badge variant="outline" icon={iconLock}>
                  Private
                </Badge>
                <Badge tone="info" icon={iconClock}>
                  Scheduled
                </Badge>
              </div>
            </Demo>
          </div>
        </Themes>
        <Rules
          rules={[
            "Badges label; they do not act. Put a button or link around one that must do something.",
            "One or two words in sentence case. A count is a number alone, with tabular figures.",
            "Color is never the only signal: the label says the status, and the dot repeats it.",
          ]}
        />
      </Section>

      <Section
        title="Callout"
        note="A message that sits in the page. Statuses are named for screen readers before the title. A callout that appears in response to something the user did takes role alert or status."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <Callout tone="info" title="Maintenance on Sunday.">
              Exports pause between 2 and 3 am.
            </Callout>
            <Callout tone="success" title="Backup finished.">
              All 14 volumes were copied.
            </Callout>
            <Callout
              tone="warning"
              title="Two builds are waiting for approval."
              action={
                <Button size="sm" variant="secondary">
                  Review
                </Button>
              }
            >
              They stay queued until someone reviews them.
            </Callout>
            <Callout tone="danger" title="Could not run the billing export.">
              The destination refused the upload. Check its credentials, then
              run the export again.
            </Callout>
            <DismissDemo />
            <Fields>
              <Demo title="Neutral, text only">
                <Callout tone="neutral">
                  Archived projects keep their history for 90 days.
                </Callout>
              </Demo>
              <Demo title="Accent, outline">
                <Callout
                  tone="accent"
                  variant="outline"
                  title="New: saved views."
                />
              </Demo>
              <Demo title="Small, in a form">
                <Callout tone="warning" size="sm">
                  Changing the owner moves every alert.
                </Callout>
              </Demo>
            </Fields>
          </div>
        </Themes>
        <Rules
          rules={[
            "The title says what happened in one sentence; the body says what to do about it.",
            "One action at most, as a small secondary button. Danger is for what failed, not for emphasis.",
            "Dismissible callouts remember being dismissed; never make one return on every visit.",
          ]}
        />
      </Section>

      <Section
        title="Tabs"
        note="Views of one place, one visible at a time. Underline tabs switch a page or card; segmented tabs switch between a few modes. Arrow keys move between tabs, and the indicator slides to the one chosen. A row too wide for its space scrolls sideways."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <Demo title="Underline, with counts and a disabled tab">
              <Tabs defaultValue="active">
                <TabList aria-label="Jobs">
                  <Tab value="active" count={8}>
                    Active
                  </Tab>
                  <Tab value="scheduled" count={3}>
                    Scheduled
                  </Tab>
                  <Tab value="archived">Archived</Tab>
                  <Tab value="drafts" disabled>
                    Drafts
                  </Tab>
                </TabList>
                <TabPanel value="active" xstyle={s.panel}>
                  Eight jobs are running or waiting.
                </TabPanel>
                <TabPanel value="scheduled" xstyle={s.panel}>
                  Three jobs start later today.
                </TabPanel>
                <TabPanel value="archived" xstyle={s.panel}>
                  Archived jobs keep their history for 90 days.
                </TabPanel>
              </Tabs>
            </Demo>
            <Fields>
              <Demo title="Segmented">
                <Tabs variant="segmented" defaultValue="list">
                  <TabList aria-label="Layout">
                    <Tab value="list">List</Tab>
                    <Tab value="board">Board</Tab>
                    <Tab value="calendar">Calendar</Tab>
                  </TabList>
                  <TabPanel value="list" xstyle={s.panel}>
                    The list layout.
                  </TabPanel>
                  <TabPanel value="board" xstyle={s.panel}>
                    The board layout.
                  </TabPanel>
                  <TabPanel value="calendar" xstyle={s.panel}>
                    The calendar layout.
                  </TabPanel>
                </Tabs>
              </Demo>
              <Demo title="Segmented, small, stretched">
                <Tabs variant="segmented" size="sm" stretch defaultValue="day">
                  <TabList aria-label="Range">
                    <Tab value="day">Day</Tab>
                    <Tab value="week">Week</Tab>
                    <Tab value="month">Month</Tab>
                  </TabList>
                  <TabPanel value="day" xstyle={s.panel}>
                    Today, by hour.
                  </TabPanel>
                  <TabPanel value="week" xstyle={s.panel}>
                    This week, by day.
                  </TabPanel>
                  <TabPanel value="month" xstyle={s.panel}>
                    This month, by week.
                  </TabPanel>
                </Tabs>
              </Demo>
            </Fields>
            <Demo title="Segmented, stretched, in a slot that sizes to its content">
              <div {...stylex.props(s.end)}>
                <span>Activity</span>
                <Tabs variant="segmented" stretch defaultValue="recent">
                  <TabList aria-label="Activity">
                    <Tab value="recent">Recent</Tab>
                    <Tab value="everything">Everything</Tab>
                  </TabList>
                </Tabs>
              </div>
            </Demo>
            <Fields>
              <Demo title="Small, with icons">
                <Tabs size="sm" defaultValue="overview">
                  <TabList aria-label="Project">
                    <Tab value="overview" icon={iconLayoutGrid}>
                      Overview
                    </Tab>
                    <Tab value="activity" icon={iconClock}>
                      Activity
                    </Tab>
                  </TabList>
                  <TabPanel value="overview" xstyle={s.panel}>
                    Tiles and charts.
                  </TabPanel>
                  <TabPanel value="activity" xstyle={s.panel}>
                    What changed, newest first.
                  </TabPanel>
                </Tabs>
              </Demo>
              <Demo title="Vertical, opens on focus">
                <Tabs orientation="vertical" defaultValue="general">
                  <TabList aria-label="Settings" activateOnFocus>
                    <Tab value="general">General</Tab>
                    <Tab value="members">Members</Tab>
                    <Tab value="billing">Billing</Tab>
                  </TabList>
                  <TabPanel value="general" xstyle={s.panel}>
                    Name, mark and time zone.
                  </TabPanel>
                  <TabPanel value="members" xstyle={s.panel}>
                    Who can see and change this project.
                  </TabPanel>
                  <TabPanel value="billing" xstyle={s.panel}>
                    Plan and invoices.
                  </TabPanel>
                </Tabs>
              </Demo>
            </Fields>
            <Demo title="More tabs than fit: the row scrolls">
              <Tabs defaultValue="t0">
                <TabList aria-label="Reports">
                  {[
                    "Summary",
                    "Revenue",
                    "Costs",
                    "Margins",
                    "Forecast",
                    "Cohorts",
                    "Retention",
                    "Exports",
                  ].map((label, i) => (
                    <Tab key={label} value={`t${i}`}>
                      {label}
                    </Tab>
                  ))}
                </TabList>
              </Tabs>
            </Demo>
          </div>
        </Themes>
        <Rules
          rules={[
            "Tabs switch views of the same thing. To go somewhere else, use navigation links.",
            "Labels are one or two words. A count after a label is how many items the view holds.",
            "Keep the order stable: tabs never reorder or disappear because of what they hold.",
          ]}
        />
      </Section>

      <Section
        title="Table"
        note="A real table, so screen readers announce rows, columns and headers. DataTable adds sorting by header, selection with Shift for a range, a pinned header, skeleton rows while loading, an empty state and a footer. Numbers align to the end with tabular figures."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <JobsDemo />
            <Fields>
              <Demo title="Loading">
                <div {...stylex.props(s.card)}>
                  <DataTable
                    aria-label="Jobs, loading"
                    columns={jobColumns.slice(0, 3)}
                    rows={[]}
                    getRowId={(job) => job.id}
                    loading
                    loadingRows={3}
                  />
                </div>
              </Demo>
              <Demo title="Empty">
                <div {...stylex.props(s.card)}>
                  <DataTable
                    aria-label="Jobs, filtered"
                    columns={jobColumns.slice(0, 3)}
                    rows={[]}
                    getRowId={(job) => job.id}
                    empty="No jobs match these filters."
                  />
                </div>
              </Demo>
            </Fields>
            <Demo title="Wide, with the first column pinned">
              <div {...stylex.props(s.card)}>
                <DataTable
                  aria-label="Jobs, every column"
                  columns={wideColumns}
                  rows={jobs.slice(0, 5)}
                  getRowId={(job) => job.id}
                  density="compact"
                  stickyFirstColumn
                  surface="raised"
                />
              </div>
            </Demo>
            <Demo title="Parts, for a table without DataTable">
              <div {...stylex.props(s.card)}>
                <Table caption="Storage by region" surface="raised">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Region</TableHead>
                      <TableHead numeric>Volumes</TableHead>
                      <TableHead numeric>Used</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow>
                      <TableCell>North</TableCell>
                      <TableCell numeric>6</TableCell>
                      <TableCell numeric>412 GB</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell>South</TableCell>
                      <TableCell numeric>5</TableCell>
                      <TableCell numeric>388 GB</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell>West</TableCell>
                      <TableCell numeric>3</TableCell>
                      <TableCell numeric>420 GB</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            </Demo>
          </div>
        </Themes>
        <Rules
          rules={[
            "Text sorts A to Z first; numbers and dates sort largest or newest first. A third click restores the original order.",
            "Loading with no rows shows skeleton rows the size of a page; loading new rows dims the old ones in place.",
            "Rows are not buttons. Put a link in the first cell to open a record.",
          ]}
        />
      </Section>

      <Section
        title="Progress"
        note="How far a task has come. A bar under a label for work with a known amount, a ring where space is square, and a sliding or spinning mark while the amount is unknown."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <Demo title="Bar">
              <div {...stylex.props(s.progressList)}>
                <Progress label="Uploading 3 files" value={64} showValue />
                <Progress
                  label="Storage used"
                  value={91}
                  tone="warning"
                  showValue
                />
                <Progress
                  label="Walked today, of a 10 km goal"
                  value={7.4}
                  max={10}
                  showValue
                  format={{ style: "unit", unit: "kilometer" }}
                  tone="success"
                />
                <Progress label="Importing contacts" value={null} />
              </div>
            </Demo>
            <Demo title="Sizes, label hidden">
              <div {...stylex.props(s.progressList)}>
                {(["sm", "md", "lg"] as const).map((size) => (
                  <Progress
                    key={size}
                    label={`Progress, ${size}`}
                    hideLabel
                    size={size}
                    value={40}
                  />
                ))}
              </div>
            </Demo>
            <Demo title="Ring">
              <div {...stylex.props(s.row, s.rings)}>
                <Progress shape="ring" size="sm" label="Syncing" value={30} />
                <Progress shape="ring" label="Syncing" value={55} showValue />
                <Progress
                  shape="ring"
                  size="lg"
                  label="Backup"
                  value={82}
                  tone="success"
                  showValue
                />
                <Progress shape="ring" label="Checking" value={null} />
              </div>
            </Demo>
            <Demo title="Ring with a mark inside, as a button's icon">
              <div {...stylex.props(s.row, s.rings)}>
                <IconButton
                  label="Download the report"
                  variant="secondary"
                  icon={iconDownload}
                />
                <IconButton
                  label="Waiting to download, stop"
                  variant="secondary"
                  icon={
                    <Progress
                      shape="ring"
                      size="sm"
                      label="Waiting to download"
                      hideLabel
                      value={null}
                      inner="stop"
                    />
                  }
                />
                <IconButton
                  label="Downloading 40%, stop"
                  variant="secondary"
                  icon={
                    <Progress
                      shape="ring"
                      size="sm"
                      label="Downloading"
                      hideLabel
                      value={40}
                      inner="stop"
                    />
                  }
                />
                <Progress
                  shape="ring"
                  label="Exporting"
                  value={72}
                  inner="stop"
                  showValue
                />
                <Progress
                  shape="ring"
                  size="lg"
                  label="Exported"
                  value={100}
                  tone="success"
                  inner={iconCheck}
                />
                <Progress
                  shape="ring"
                  size="lg"
                  label="Export failed at 64%"
                  value={64}
                  tone="danger"
                  inner={iconCircleAlert}
                />
              </div>
            </Demo>
          </div>
        </Themes>
        <Rules
          rules={[
            "Always give a label; hide it only where the context already says what is progressing.",
            "Show the value when the number matters to the person, such as storage used.",
            "Use the unknown state only until the amount is known, then switch to the bar.",
            "A spinner is for a control that is busy; progress is for a task with an end.",
            "A stop square inside a ring says the task can be stopped; the button around it does the stopping and names it.",
          ]}
        />
      </Section>

      <Section
        title="Avatar"
        note="A person or an organization: the photo when there is one, otherwise initials. Circle for a person, square for an organization or a service, portrait for a large photo of a person where the face is the subject, such as a credit."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <Demo title="Sizes">
              <div {...stylex.props(s.row)}>
                {(["xs", "sm", "md", "lg", "xl"] as const).map((size) => (
                  <Avatar key={size} name="Mara Quill" size={size} />
                ))}
              </div>
            </Demo>
            <Demo title="Photo, tones and shape">
              <div {...stylex.props(s.row)}>
                <Avatar name="Theo Brandt" src={portrait} size="lg" />
                <Avatar name="Ines Varga" tone="accent" size="lg" />
                <Avatar name="Oren Hale" tone="info" size="lg" />
                <Avatar name="Lena Ostrow" tone="success" size="lg" />
                <Avatar name="Kofi Asante" tone="warning" size="lg" />
                <Avatar name="Northwind" shape="square" size="lg" />
              </div>
            </Demo>
            <Demo title="Portrait, 2:3, for a credit">
              <div {...stylex.props(s.row, s.portraits)}>
                {[
                  { name: "Theo Brandt", role: "Narrator", src: tallPortrait },
                  {
                    name: "Ines Varga",
                    role: "Director",
                    tone: "accent" as const,
                  },
                  {
                    name: "Oren Hale",
                    role: "Composer",
                    tone: "info" as const,
                  },
                ].map((person) => (
                  <div key={person.name} {...stylex.props(s.credit)}>
                    <Avatar
                      name={person.name}
                      shape="portrait"
                      size={72}
                      decorative
                      {...(person.src ? { src: person.src } : {})}
                      {...(person.tone ? { tone: person.tone } : {})}
                    />
                    <span {...stylex.props(s.personName)}>{person.name}</span>
                    <span {...stylex.props(s.personMeta)}>{person.role}</span>
                  </div>
                ))}
              </div>
            </Demo>
            <Demo title="Beside a name">
              <div {...stylex.props(s.person)}>
                <Avatar name="Ruth Calloway" tone="accent" decorative />
                <div>
                  <div {...stylex.props(s.personName)}>Ruth Calloway</div>
                  <div {...stylex.props(s.personMeta)}>Finance</div>
                </div>
              </div>
            </Demo>
          </div>
        </Themes>
        <Rules
          rules={[
            "Mark an avatar decorative when the name sits beside it, so it is not read twice.",
            "Pick a tone from the person's identifier so it stays the same everywhere they appear.",
            "Initials show while a photo loads and when it fails, so the layout never jumps.",
          ]}
        />
      </Section>

      <Section
        title="Rail"
        note="A row that scrolls sideways, for a shelf of artwork or cards. Items snap to the start. A mouse drags the row and lets go onto the nearest item, and previous and next buttons, named after the rail, appear at the ends. On touch the row swipes with native momentum, the next item peeks in from the edge, and the buttons stay away."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <Demo title="Posters, reaching the panel's edge">
              <Rail label="Recently added" bleed={20} controlOffset={22}>
                {titles.map((title) => (
                  <Poster key={title.id} title={title} />
                ))}
              </Rail>
            </Demo>
            <Demo title="Wide cards, with progress">
              <Rail label="Continue watching" bleed={20} gap="lg">
                {titles
                  .filter((title) => title.watched != null)
                  .map((title) => (
                    <Still key={title.id} title={title} />
                  ))}
              </Rail>
            </Demo>
          </div>
        </Themes>
        <Rules
          rules={[
            "Give every rail a label; the visible heading above it is usually the right one.",
            "Size items so part of the next one shows; that edge is what says the row scrolls.",
            "Set the bleed to the page's gutter, so the first item lines up with the content above.",
            "Keep each item a link or a button in its own right; the rail adds no selection.",
            "The buttons read Previous in and Next in the rail's label; pass previousLabel and nextLabel only when that reads badly.",
          ]}
        />
      </Section>

      <Section
        title="Skeleton"
        note="A placeholder the size of what it stands for, so nothing moves when the content arrives. An aspect ratio sizes artwork from its width: 2:3 for a poster or a portrait, 16:9 for a still. Turn the switch to swap content in and out; nothing around it shifts."
      >
        <Themes>
          <SkeletonDemo />
        </Themes>
        <Rules
          rules={[
            "Draw the shape of the content, not a spinner: a line per line of text, the artwork's own ratio.",
            "Mark the region that is loading with aria-busy; skeletons are hidden from assistive technology.",
            "Keep the count close to what will arrive, so the page does not grow or shrink on load.",
          ]}
        />
      </Section>

      <Section
        title="Empty state"
        note="What stands in place of content that is not there: nothing yet, no results, or content that could not load. It draws no box of its own, so it sits inside a page, a card, a list or a table. A message about content that is still on screen is a Callout instead."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <Demo title="Page, large">
              <div {...stylex.props(s.card)}>
                <EmptyState
                  size="lg"
                  icon={iconFolderOpen}
                  title="No projects yet"
                  description="A project holds its jobs, alerts and the people who watch them."
                  actions={
                    <>
                      <Button variant="primary" icon={iconPlus}>
                        Create a project
                      </Button>
                      <Button variant="ghost">Import</Button>
                    </>
                  }
                />
              </div>
            </Demo>
            <Fields>
              <Demo title="Card, no results">
                <div {...stylex.props(s.card)}>
                  <EmptyState
                    icon={iconSearchX}
                    title="No jobs match “owner:ruth”"
                    titleAs="h3"
                    description="Try another owner, or clear the filter."
                    actions={
                      <Button size="sm" variant="secondary">
                        Clear the filter
                      </Button>
                    }
                  />
                </div>
              </Demo>
              <Demo title="Error, with a retry">
                <div {...stylex.props(s.card)}>
                  <RetryDemo />
                </div>
              </Demo>
              <Demo title="In a list, aligned to the start">
                <div {...stylex.props(s.card, s.padded)}>
                  <EmptyState
                    size="sm"
                    align="start"
                    icon={iconInbox}
                    titleAs="p"
                    title="Nothing waiting for review"
                    description="New requests land here."
                  />
                </div>
              </Demo>
              <Demo title="Under a heading, flush with it">
                <div {...stylex.props(s.card, s.padded, s.section)}>
                  <h3 {...stylex.props(s.sectionHeading)}>Recent activity</h3>
                  <EmptyState
                    size="sm"
                    align="start"
                    tone="danger"
                    titleAs="p"
                    title="Could not load"
                    description="The server did not answer."
                  />
                </div>
              </Demo>
            </Fields>
            <Demo title="In a table">
              <div {...stylex.props(s.card)}>
                <DataTable
                  aria-label="Jobs, none yet"
                  columns={jobColumns.slice(0, 3)}
                  rows={[]}
                  getRowId={(job) => job.id}
                  empty={
                    <EmptyState
                      size="sm"
                      titleAs="p"
                      title="No jobs yet"
                      description="Jobs appear here once one is scheduled."
                    />
                  }
                />
              </div>
            </Demo>
          </div>
        </Themes>
        <Rules
          rules={[
            "Say what is missing in a few words, then what fills it. Never just No data.",
            "Offer the action that fills it, one primary at most, and only where the person can take it.",
            "When loading failed, say so in the danger tone and offer Try again; give it role alert if it replaces content that was there.",
            "Use sm inside tables and lists, md in cards, lg as a whole page.",
          ]}
        />
      </Section>

      <Section
        title="Description list"
        note="Facts about one thing, each a label and its value, as a real dl. Horizontal puts the labels in a column that fits the longest; it stacks label over value once the list itself is narrower than 400px, so it works in a side panel as on a phone. Inline keeps short labels beside their values at every width, for a details sheet on a phone. Stacked flows the pairs into columns."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <Demo title="Horizontal">
              <div {...stylex.props(s.card, s.padded)}>
                <FileFacts />
              </div>
            </Demo>
            <Demo title="Horizontal, divided, small">
              <div {...stylex.props(s.card, s.padded)}>
                <FileFacts divided size="sm" />
              </div>
            </Demo>
            <Demo title="Stacked, three columns">
              <div {...stylex.props(s.card, s.padded)}>
                <DescriptionList layout="stacked" columns={3}>
                  <DescriptionItem label="Region">North</DescriptionItem>
                  <DescriptionItem label="Volumes">6</DescriptionItem>
                  <DescriptionItem label="Used">412 GB of 1 TB</DescriptionItem>
                  <DescriptionItem label="Last backup">
                    {ago(140)}
                  </DescriptionItem>
                  <DescriptionItem label="Owner">Mara Quill</DescriptionItem>
                  <DescriptionItem label="Status">
                    <Badge tone="warning" dot>
                      Degraded
                    </Badge>
                  </DescriptionItem>
                </DescriptionList>
              </div>
            </Demo>
            <Demo title="Horizontal in a 300px panel: stacks">
              <div {...stylex.props(s.card, s.padded, s.narrow)}>
                <FileFacts />
              </div>
            </Demo>
            <Demo title="Inline in a 300px panel: stays side by side">
              <div {...stylex.props(s.card, s.padded, s.narrow)}>
                <FileFacts layout="inline" divided size="sm" />
              </div>
            </Demo>
          </div>
        </Themes>
        <Rules
          rules={[
            "Labels are nouns in sentence case, without colons; the layout already pairs them.",
            "A value that is missing says so in words (Not set), rather than leaving a gap.",
            "Facts compared across many records belong in a table; this is one record's facts.",
          ]}
        />
      </Section>

      <Section
        title="Event timeline"
        note="What happened, newest first, grouped by day or by kind. Each event is a mark in its tone, a title, a line of detail and its time, or a control in place of the time. A rail joins a group's marks. An icon from the set takes the tone's subtle fill; an element such as a brand image sits in a ring; no icon leaves a dot."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <Demo title="Grouped by kind and day">
              <div {...stylex.props(s.card, s.padded)}>
                <EventTimeline
                  label="Greenhouse activity"
                  groups={greenhouse}
                />
              </div>
            </Demo>
            <Demo title="Loading, four rows">
              <div {...stylex.props(s.card, s.padded)}>
                <EventTimeline
                  label="Greenhouse activity"
                  groups={[]}
                  loading={4}
                />
              </div>
            </Demo>
            <Demo title="Empty">
              <div {...stylex.props(s.card, s.padded, s.narrow)}>
                <EventTimeline
                  label="Greenhouse activity"
                  groups={[{ label: "Today", events: [] }]}
                  empty={
                    <EmptyState
                      size="sm"
                      title="Nothing happened today"
                      description="Waterings, alerts and late jobs appear here."
                    />
                  }
                />
              </div>
            </Demo>
          </div>
        </Themes>
        <Rules
          rules={[
            "The title says what happened in one line; the description says how it went.",
            "Waiting work goes first in its own group, with a control that opens it.",
            "A log a person searches or sorts is a table, not a timeline.",
          ]}
        />
      </Section>
    </>
  );
}

const greenhouse = [
  {
    label: "Waiting",
    events: [
      {
        key: "vents",
        title: "2 vents need a new motor",
        description: "North house · ordered, not fitted",
        icon: iconClock,
        tone: "warning" as const,
        action: (
          <IconButton
            label="Open the vent order"
            icon={iconArrowUpRight}
            size="sm"
            variant="ghost"
          />
        ),
      },
    ],
  },
  {
    label: "Today",
    events: [
      {
        key: "water",
        title: "Watered the seed trays",
        description: "Mist cycle · 4 min",
        icon: iconCheck,
        tone: "success" as const,
        time: "4:40 PM",
      },
      { key: "note", title: "Note added by Mara Quill", time: "9:05 AM" },
      {
        key: "frost",
        title: "Frost warning · east house",
        description: "Resolved · heater came on at 2:10 AM",
        icon: iconBell,
        time: "2:12 AM",
      },
    ],
  },
];

function FileFacts({
  layout = "horizontal",
  divided = false,
  size = "md",
}: {
  layout?: "horizontal" | "inline";
  divided?: boolean;
  size?: "sm" | "md";
}) {
  return (
    <DescriptionList layout={layout} divided={divided} size={size}>
      <DescriptionItem label="Name">quarterly-report-final.pdf</DescriptionItem>
      <DescriptionItem label="Size">4.2 MB</DescriptionItem>
      <DescriptionItem label="Created">3 March 2026, 9:41</DescriptionItem>
      <DescriptionItem label="Owner">Ruth Calloway</DescriptionItem>
      <DescriptionItem label="Shared with">
        Finance, and 4 people outside the team
      </DescriptionItem>
      <DescriptionItem label="Retention">Not set</DescriptionItem>
    </DescriptionList>
  );
}

function SkeletonDemo() {
  const [loaded, setLoaded] = useState(false);
  const shown = titles.slice(0, 4);
  return (
    <div {...stylex.props(s.stack)}>
      <Switch
        label="Show the content"
        checked={loaded}
        onCheckedChange={setLoaded}
      />
      <Demo title="Posters, 2:3">
        <div {...stylex.props(s.posterGrid)} aria-busy={!loaded}>
          {shown.map((title) =>
            loaded ? (
              <span key={title.id} {...stylex.props(s.gridPoster)}>
                <span
                  {...stylex.props(s.posterArt, s.gridArt)}
                  style={artwork(title.hue)}
                />
                <span {...stylex.props(s.posterTitle)}>{title.title}</span>
                <span {...stylex.props(s.posterMeta)}>{title.year}</span>
              </span>
            ) : (
              <span key={title.id} {...stylex.props(s.gridPoster)}>
                <Skeleton aspectRatio="2 / 3" shape="card" xstyle={s.gridArt} />
                <span {...stylex.props(s.lineBox)}>
                  <Skeleton width="80%" />
                </span>
                <span {...stylex.props(s.metaBox)}>
                  <Skeleton width="35%" height={10} />
                </span>
              </span>
            ),
          )}
        </div>
      </Demo>
      <Fields>
        <Demo title="Still, 16:9">
          {loaded ? (
            <span
              {...stylex.props(s.wideStill)}
              style={artwork(titles[4]?.hue ?? 200)}
            />
          ) : (
            <Skeleton aspectRatio="16 / 9" shape="card" />
          )}
        </Demo>
        <Demo title="Portrait and text">
          <div {...stylex.props(s.person)}>
            {loaded ? (
              <Avatar
                name="Ines Varga"
                tone="accent"
                shape="portrait"
                size={48}
                decorative
              />
            ) : (
              <Skeleton width={48} aspectRatio="2 / 3" shape="card" />
            )}
            <div {...stylex.props(s.lines)}>
              {loaded ? (
                <>
                  <span {...stylex.props(s.personName)}>Ines Varga</span>
                  <span {...stylex.props(s.personMeta)}>Director</span>
                </>
              ) : (
                <>
                  <span {...stylex.props(s.lineBox)}>
                    <Skeleton width={96} />
                  </span>
                  <span {...stylex.props(s.lineBox)}>
                    <Skeleton width={64} height={10} />
                  </span>
                </>
              )}
            </div>
          </div>
        </Demo>
      </Fields>
    </div>
  );
}

function RetryDemo() {
  const [state, setState] = useState<"failed" | "retrying">("failed");
  return (
    <EmptyState
      tone="danger"
      icon={iconCircleAlert}
      titleAs="h3"
      title="Could not load activity"
      description="The server did not answer. Your filters are kept."
      actions={
        <Button
          size="sm"
          variant="secondary"
          loading={state === "retrying"}
          onClick={() => {
            setState("retrying");
            window.setTimeout(() => setState("failed"), 1400);
          }}
        >
          Try again
        </Button>
      }
    />
  );
}

// A stand-in for a photo: a soft gradient in place of a real portrait.
const portrait = `data:image/svg+xml,${encodeURIComponent(
  // oxlint-disable-next-line ivy/color-literal -- fixture artwork, not interface color
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="#c9a27e"/><stop offset="1" stop-color="#7a5236"/></linearGradient></defs><rect width="40" height="40" fill="url(#g)"/><circle cx="20" cy="16" r="7" fill="#f1d6bd"/><path d="M6 40c2-9 8-13 14-13s12 4 14 13z" fill="#f1d6bd"/></svg>',
)}`;

// The same stand-in, framed 2:3 for a portrait.
const tallPortrait = `data:image/svg+xml,${encodeURIComponent(
  // oxlint-disable-next-line ivy/color-literal -- fixture artwork, not interface color
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 60"><defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="#9fb4c9"/><stop offset="1" stop-color="#3d5468"/></linearGradient></defs><rect width="40" height="60" fill="url(#g)"/><circle cx="20" cy="22" r="9" fill="#efd2b6"/><path d="M2 60c2-14 9-20 18-20s16 6 18 20z" fill="#efd2b6"/></svg>',
)}`;

function artwork(hue: number) {
  return {
    // oxlint-disable-next-line ivy/color-literal -- fixture artwork, not interface color
    backgroundImage: `linear-gradient(160deg, oklch(0.62 0.12 ${hue}), oklch(0.28 0.08 ${hue + 40}))`,
  };
}

function Poster({ title }: { title: Title }) {
  return (
    <a href={`#${title.id}`} {...stylex.props(s.poster)}>
      <span {...stylex.props(s.posterArt)} style={artwork(title.hue)}>
        {title.watched != null && (
          <Progress
            label={`${Math.round(title.watched * 100)}% watched`}
            hideLabel
            size="sm"
            value={title.watched * 100}
            xstyle={s.posterProgress}
          />
        )}
      </span>
      <span {...stylex.props(s.posterTitle)}>{title.title}</span>
      <span {...stylex.props(s.posterMeta)}>{title.year}</span>
    </a>
  );
}

function Still({ title }: { title: Title }) {
  const left = Math.round((1 - (title.watched ?? 0)) * 112);
  return (
    <a href={`#${title.id}`} {...stylex.props(s.still)}>
      <span {...stylex.props(s.stillArt)} style={artwork(title.hue)} />
      <span {...stylex.props(s.stillBody)}>
        <span {...stylex.props(s.posterTitle)}>{title.title}</span>
        <span {...stylex.props(s.posterMeta)}>{left} min left</span>
        <Progress
          label={`${title.title}: ${left} minutes left`}
          hideLabel
          size="sm"
          value={(title.watched ?? 0) * 100}
        />
      </span>
    </a>
  );
}

function JobsDemo() {
  const [density, setDensity] = useState<Density>("regular");
  const [selected, setSelected] = useState<ReadonlyArray<string>>([
    "job_19be04",
  ]);
  const [sort, setSort] = useState<Sort | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = () => {
    setLoading(true);
    window.setTimeout(() => setLoading(false), 1200);
  };

  const total = jobs.reduce((sum, job) => sum + job.runs, 0);
  const columns: Array<Column<Job>> = jobColumns.map((column) =>
    column.key === "name"
      ? { ...column, footer: `${jobs.length} jobs` }
      : column.key === "runs"
        ? { ...column, footer: number.format(total) }
        : column,
  );

  return (
    <div {...stylex.props(s.stack)}>
      <div {...stylex.props(s.toolbar)}>
        <Field label="Density" xstyle={s.toolbarField}>
          <Select
            size="sm"
            items={densities}
            value={density}
            onValueChange={(value) => value && setDensity(value)}
          />
        </Field>
        <span {...stylex.props(s.status)} aria-live="polite">
          {selected.length === 0
            ? "None selected"
            : `${selected.length} selected`}
          {sort && ` · sorted by ${sort.key}, ${sort.direction}`}
        </span>
        <Button size="sm" loading={loading} onClick={refresh}>
          Refresh
        </Button>
      </div>
      <div {...stylex.props(s.card)}>
        <DataTable
          aria-label="Jobs"
          columns={columns}
          rows={jobs}
          getRowId={(job) => job.id}
          rowLabel={(job) => job.name}
          density={density}
          selectable
          selected={selected}
          onSelectedChange={setSelected}
          isRowDisabled={(job) => job.status.label === "Paused"}
          sort={sort}
          onSortChange={setSort}
          stickyHeader
          maxHeight={320}
          surface="raised"
          loading={loading}
        />
      </div>
    </div>
  );
}

function DismissDemo() {
  const [open, setOpen] = useState(true);
  return open ? (
    <Callout
      tone="accent"
      title="Saved views are here."
      onDismiss={() => setOpen(false)}
    >
      Keep a set of filters and come back to it from the sidebar.
    </Callout>
  ) : (
    <div {...stylex.props(s.row)}>
      <span {...stylex.props(s.status)}>Dismissed.</span>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
        Show again
      </Button>
    </div>
  );
}

const s = stylex.create({
  stack: { display: "flex", flexDirection: "column", gap: 20, minWidth: 0 },
  progressList: {
    display: "flex",
    flexDirection: "column",
    gap: 16,
    maxWidth: 360,
  },
  rings: { gap: 20 },
  portraits: { alignItems: "flex-start", gap: 16 },
  credit: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    width: 88,
  },
  padded: { padding: 16 },
  narrow: { maxWidth: 300 },
  section: { display: "flex", flexDirection: "column", gap: 8 },
  sectionHeading: {
    margin: 0,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    fontWeight: 600,
    color: color.textPrimary,
  },
  posterGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(min(112px, 100%), 1fr))",
    gap: 16,
    maxWidth: 560,
  },
  gridPoster: { display: "flex", flexDirection: "column", gap: 2, minWidth: 0 },
  gridArt: { marginBlockEnd: 6 },
  // Boxes a line of text would take, so a skeleton line holds its place.
  lineBox: {
    display: "flex",
    alignItems: "center",
    height: text.smallLeading,
  },
  metaBox: {
    display: "flex",
    alignItems: "center",
    height: text.captionLeading,
  },
  lines: { display: "flex", flexDirection: "column", minWidth: 0, flexGrow: 1 },
  wideStill: {
    display: "block",
    aspectRatio: "16 / 9",
    borderRadius: radius.card,
  },
  person: { display: "flex", alignItems: "center", gap: 10 },
  personName: { fontWeight: 500 },
  personMeta: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
  poster: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    width: { default: 132, "@media (max-width: 700px)": 112 },
    color: color.textPrimary,
    textDecoration: "none",
    borderRadius: radius.card,
    outline: { ":focus-visible": `2px solid ${color.focus}` },
    outlineOffset: 2,
  },
  posterArt: {
    position: "relative",
    display: "block",
    aspectRatio: "2 / 3",
    marginBlockEnd: 6,
    borderRadius: radius.card,
    overflow: "hidden",
  },
  posterProgress: {
    position: "absolute",
    insetInline: 8,
    bottom: 8,
  },
  posterTitle: {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    fontWeight: 500,
  },
  posterMeta: {
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
  },
  still: {
    display: "flex",
    flexDirection: "column",
    width: { default: 260, "@media (max-width: 700px)": 220 },
    borderRadius: radius.card,
    overflow: "hidden",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    backgroundColor: color.surfaceRaised,
    color: color.textPrimary,
    textDecoration: "none",
    outline: { ":focus-visible": `2px solid ${color.focus}` },
    outlineOffset: 2,
  },
  stillArt: { display: "block", aspectRatio: "16 / 9" },
  stillBody: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    padding: 12,
  },
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 },
  grid: { borderCollapse: "collapse" },
  colHead: {
    paddingBlock: 4,
    paddingInline: 8,
    textAlign: "start",
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
  },
  rowHead: {
    paddingInlineEnd: 12,
    textAlign: "start",
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    fontWeight: 500,
    color: color.textMuted,
  },
  cell: { paddingBlock: 4, paddingInline: 8 },
  end: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  panel: {
    paddingTop: 12,
    color: color.textSecondary,
  },
  card: {
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    backgroundColor: color.surfaceRaised,
    overflow: "hidden",
    minWidth: 0,
  },
  toolbar: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "flex-end",
    gap: 12,
  },
  toolbarField: { width: 140 },
  status: {
    flexGrow: 1,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
    paddingBlock: 5,
  },
});
