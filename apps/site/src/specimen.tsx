import {
  AlertDialog,
  AppShell,
  Button,
  Callout,
  Checkbox,
  DataTable,
  Field,
  Icon,
  IconButton,
  Input,
  Menu,
  MenuItem,
  MetricCard,
  PageHeader,
  Select,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Tooltip,
} from "@dxnter/ui";
import type { MetricCardProps } from "@dxnter/ui";
import {
  iconChartColumn,
  iconDownload,
  iconFolder,
  iconHouse,
  iconListFilter,
  iconPlus,
  iconSearch,
} from "@dxnter/ui/icons";
import { media } from "@dxnter/ui/media.stylex";
import { color, font, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { jobColumns } from "./components/display.tsx";
import { jobs } from "./components/fixtures.tsx";
import { Brand } from "./components/overlays.tsx";

// A small invented app screen, so a color, type or shape choice is judged in
// use rather than as swatches. Every part is an Ivy component; only the
// layout between them is the page's own. Everything shown is a fixture.
// Orange appears on the primary action, the selected tab and focus; status
// color appears only on status.

const rows = jobs.slice(0, 5);

const owners = rows.map((row) => ({ value: row.owner, label: row.owner }));

const tiles: Array<MetricCardProps> = [
  {
    label: "Open tasks",
    value: "128",
    change: { label: "+12", direction: "up", sentiment: "neutral" },
    note: "Since last week",
  },
  {
    label: "Completed",
    value: "1,904",
    change: { label: "+8%", direction: "up" },
    note: "This month",
  },
  {
    label: "Response time",
    value: "182",
    unit: "ms",
    change: { label: "−14 ms", direction: "down", sentiment: "positive" },
    note: "Median, last hour",
  },
  { label: "Storage", value: "61%", note: "Of 2 TB" },
];

const nav = [
  {
    label: "Overview",
    href: "#overview",
    icon: <Icon icon={iconHouse} />,
    current: true,
  },
  { label: "Projects", href: "#projects", icon: <Icon icon={iconFolder} /> },
  { label: "Reports", href: "#reports", icon: <Icon icon={iconChartColumn} /> },
];

export function Specimen({ title }: { title: string }) {
  return (
    <AppShell
      brand={<Brand />}
      nav={nav}
      navLabel={`Main, ${title.toLowerCase()}`}
      fullHeight={false}
      xstyle={s.frame}
      actions={
        <>
          <span {...stylex.props(s.themeLabel)}>{title}</span>
          <Tooltip content="Search" shortcut={["⌘", "K"]}>
            <IconButton label="Search" icon={iconSearch} />
          </Tooltip>
        </>
      }
    >
      <div {...stylex.props(s.body)}>
        <PageHeader
          level={3}
          title="Overview"
          description="Updated 4 minutes ago"
          actions={
            <>
              <Button variant="ghost">Cancel</Button>
              <Menu
                trigger={<Button icon={iconDownload}>Export</Button>}
                align="end"
              >
                <MenuItem>As CSV</MenuItem>
                <MenuItem>As JSON</MenuItem>
              </Menu>
              <Button variant="primary" icon={iconPlus}>
                New project
              </Button>
            </>
          }
        />

        <div {...stylex.props(s.tiles)}>
          {tiles.map((tile) => (
            <MetricCard key={String(tile.label)} {...tile} />
          ))}
        </div>

        <section {...stylex.props(s.card)}>
          <Tabs defaultValue="active">
            <div {...stylex.props(s.cardHead)}>
              <TabList aria-label="Jobs" xstyle={s.flatTabs}>
                <Tab value="active" count={rows.length}>
                  Active
                </Tab>
                <Tab value="archived">Archived</Tab>
              </TabList>
              <div {...stylex.props(s.headActions)}>
                <a href="#activity" {...stylex.props(s.link)}>
                  View all activity
                </a>
                <Button variant="secondary" size="sm" icon={iconListFilter}>
                  Filter
                </Button>
              </div>
            </div>
            <TabPanel value="active">
              <DataTable
                aria-label="Active jobs"
                columns={jobColumns}
                rows={rows}
                getRowId={(job) => job.id}
                rowLabel={(job) => job.name}
                selectable
                defaultSelected={["job_19be04"]}
                surface="raised"
              />
            </TabPanel>
            <TabPanel value="archived">
              <DataTable
                aria-label="Archived jobs"
                columns={jobColumns}
                rows={[]}
                getRowId={(job) => job.id}
                empty="Nothing archived yet."
                surface="raised"
              />
            </TabPanel>
          </Tabs>
        </section>

        <div {...stylex.props(s.split)}>
          <section {...stylex.props(s.card, s.form)}>
            <h4 {...stylex.props(s.cardTitle)}>New project</h4>
            <Field label="Project name">
              <Input placeholder="e.g. Quarterly report" />
            </Field>
            <Field
              label="Owner"
              description="Gets the alerts for this project."
            >
              <Select items={owners} defaultValue="Mara Quill" />
            </Field>
            <Checkbox label="Notify the owner" defaultChecked />
            <div {...stylex.props(s.actions)}>
              <AlertDialog
                trigger={<Button variant="danger">Delete</Button>}
                title="Delete this project?"
                description="Its runs and logs go too. This cannot be undone."
                confirmLabel="Delete"
                tone="danger"
              />
              <Button variant="secondary" disabled>
                Archive
              </Button>
            </div>
          </section>
          <div {...stylex.props(s.stack)}>
            <Callout
              tone="warning"
              title="Two builds are waiting for approval."
            >
              They stay queued until someone reviews them.
            </Callout>
            <Callout tone="info" title="Maintenance on Sunday.">
              Exports pause between 2 and 3 am.
            </Callout>
            <Callout tone="success" title="Backup finished.">
              All 14 volumes were copied.
            </Callout>
            <Callout tone="danger" title="Could not run the billing export.">
              The destination refused the upload.
            </Callout>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

const v = {
  canvas: color.surfaceCanvas,
  raised: color.surfaceRaised,
  hover: color.surfaceHover,
  selected: color.surfaceSelected,
  primary: color.textPrimary,
  secondary: color.textSecondary,
  muted: color.textMuted,
  subtle: color.strokeSubtle,
  stroke: color.strokeDefault,
  strong: color.strokeStrong,
} as const;

const s = stylex.create({
  frame: {
    backgroundColor: v.canvas,
    color: v.primary,
    fontFamily: font.sans,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: v.stroke,
    borderRadius: radius.frame,
    overflow: "hidden",
    minWidth: 0,
  },
  themeLabel: {
    marginInlineStart: "auto",
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: v.muted,
  },
  body: {
    display: "flex",
    flexDirection: "column",
    gap: 16,
    padding: 16,
    backgroundColor: v.canvas,
  },
  cardTitle: {
    margin: 0,
    fontSize: text.titleSize,
    lineHeight: text.titleLeading,
    fontWeight: 600,
  },
  actions: { display: "flex", gap: 8, flexWrap: "wrap" },
  tiles: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
    gap: 12,
  },
  card: {
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: v.subtle,
    backgroundColor: v.raised,
    overflow: "hidden",
  },
  cardHead: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    justifyContent: "space-between",
    columnGap: 12,
    paddingInline: 12,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: v.subtle,
  },
  // The card head draws the rule under the tabs.
  flatTabs: { boxShadow: "none" },
  // On a narrow card the actions drop below the tabs rather than squeeze them.
  headActions: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    marginInlineStart: "auto",
    paddingBlock: 4,
    whiteSpace: "nowrap",
  },
  link: {
    color: v.primary,
    textDecorationLine: "underline",
    textDecorationColor: {
      default: v.strong,
      ":hover": { default: null, [media.hover]: v.primary },
    },
    textUnderlineOffset: 3,
  },
  split: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 12,
  },
  form: { display: "flex", flexDirection: "column", gap: 12, padding: 12 },
  stack: { display: "flex", flexDirection: "column", gap: 8 },
});
