import type { Option, OptionGroup, Tone } from "@dxnter/ui";
import { color } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

// Invented data for the picker demos. No name, label or record here belongs to
// a real person or project.

function Avatar({ name, hue }: { name: string; hue: number }) {
  const initials = name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2);
  return (
    <span
      aria-hidden="true"
      {...stylex.props(s.avatar)}
      style={{
        // oxlint-disable-next-line ivy/color-literal -- fixture avatars are tinted by hue
        backgroundColor: `oklch(0.9 0.05 ${hue})`,
        // oxlint-disable-next-line ivy/color-literal -- fixture avatars are tinted by hue
        color: `oklch(0.35 0.08 ${hue})`,
      }}
    >
      {initials}
    </span>
  );
}

function Dot({ tone }: { tone: "success" | "warning" | "danger" | "neutral" }) {
  return <span aria-hidden="true" {...stylex.props(s.dot, dots[tone])} />;
}

const names = [
  ["mara", "Mara Quill", "Design"],
  ["theo", "Theo Brandt", "Platform"],
  ["ines", "Ines Varga", "Data"],
  ["oren", "Oren Hale", "Support"],
  ["lena", "Lena Ostrow", "Design"],
  ["kofi", "Kofi Asante", "Platform"],
  ["ruth", "Ruth Calloway", "Finance"],
  ["emil", "Émil Sauvage", "Data"],
  ["yara", "Yara Okafor", "Support"],
  ["juno", "Juno Halvorsen", "Platform"],
  ["pia", "Pia Lindqvist", "Design"],
  ["sol", "Sol Marquez", "Finance"],
] as const;

export const people: Array<Option> = names.map(([value, label, team], i) => ({
  value,
  label,
  description: team,
  keywords: [team],
  icon: <Avatar name={label} hue={(i * 47) % 360} />,
}));

/** A slow, fallible stand-in for a people search on a server. */
export async function searchPeople(
  query: string,
  signal: AbortSignal,
): Promise<Array<Option>> {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, 600);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });
  if (query.toLowerCase().includes("offline")) {
    throw new Error("The directory did not answer.");
  }
  const q = query.toLowerCase();
  return people.filter(
    (person) =>
      person.label.toLowerCase().includes(q) ||
      person.description?.toLowerCase().includes(q),
  );
}

export const zones: Array<OptionGroup> = [
  {
    label: "Americas",
    items: [
      {
        value: "ny",
        label: "New York",
        description: "UTC−5",
        keywords: ["Eastern", "EST"],
      },
      {
        value: "chi",
        label: "Chicago",
        description: "UTC−6",
        keywords: ["Central", "CST"],
      },
      {
        value: "den",
        label: "Denver",
        description: "UTC−7",
        keywords: ["Mountain", "MST"],
      },
      {
        value: "la",
        label: "Los Angeles",
        description: "UTC−8",
        keywords: ["Pacific", "PST"],
      },
      {
        value: "sp",
        label: "São Paulo",
        description: "UTC−3",
        keywords: ["Brazil"],
      },
    ],
  },
  {
    label: "Europe",
    items: [
      {
        value: "lon",
        label: "London",
        description: "UTC+0",
        keywords: ["GMT"],
      },
      { value: "par", label: "Paris", description: "UTC+1", keywords: ["CET"] },
      {
        value: "zur",
        label: "Zürich",
        description: "UTC+1",
        keywords: ["CET"],
      },
      {
        value: "rey",
        label: "Reykjavík",
        description: "UTC+0",
        keywords: ["Iceland"],
      },
    ],
  },
  {
    label: "Asia and Pacific",
    items: [
      { value: "tok", label: "Tokyo", description: "UTC+9", keywords: ["JST"] },
      {
        value: "sin",
        label: "Singapore",
        description: "UTC+8",
        keywords: ["SGT"],
      },
      {
        value: "syd",
        label: "Sydney",
        description: "UTC+10",
        keywords: ["AEST"],
      },
      {
        value: "akl",
        label: "Auckland",
        description: "UTC+12",
        keywords: ["NZST"],
        disabled: true,
      },
    ],
  },
];

export const labels: Array<Option> = [
  { value: "bug", label: "Bug" },
  { value: "docs", label: "Docs" },
  { value: "design", label: "Design" },
  { value: "backend", label: "Backend" },
  { value: "frontend", label: "Frontend" },
  { value: "urgent", label: "Urgent" },
  { value: "good-first", label: "Good first issue" },
  { value: "blocked", label: "Blocked" },
];

export const statuses: Array<Option> = [
  { value: "healthy", label: "Healthy", icon: <Dot tone="success" /> },
  { value: "degraded", label: "Degraded", icon: <Dot tone="warning" /> },
  { value: "failed", label: "Failed", icon: <Dot tone="danger" /> },
  {
    value: "paused",
    label: "Paused",
    icon: <Dot tone="neutral" />,
    disabled: true,
  },
];

export const sorts: Array<Option> = [
  { value: "updated", label: "Last updated" },
  { value: "created", label: "Date created" },
  { value: "name", label: "Name" },
  { value: "owner", label: "Owner" },
];

export const regions: Array<Option> = [
  { value: "north", label: "North" },
  { value: "south", label: "South" },
  { value: "east", label: "East" },
  { value: "west", label: "West" },
];

/** Enough options that the list scrolls. */
export const years: Array<Option> = Array.from({ length: 30 }, (_, i) => {
  const year = String(2026 - i);
  return { value: year, label: year };
});

export const projects: Array<Option> = [
  "Atlas migration",
  "Search index",
  "Image cache",
  "Billing export",
  "Weekly digest",
  "Audit trail",
  "Access review",
  "Archive cleanup",
].map((label) => ({ value: label, label }));

export const recentSearches: Array<OptionGroup> = [
  {
    label: "Recent",
    items: [
      { value: "r1", label: "failed exports" },
      { value: "r2", label: "owner:mara" },
    ],
  },
  {
    label: "Projects",
    items: projects,
  },
];

export interface Job {
  id: string;
  name: string;
  status: { tone: Tone; label: string };
  owner: string;
  runs: number;
  /** Minutes since the last run. */
  lastRun: number;
  /** Median duration in seconds. */
  duration: number;
}

const running = { tone: "info", label: "Running" } as const;
const healthy = { tone: "success", label: "Healthy" } as const;
const degraded = { tone: "warning", label: "Degraded" } as const;
const failed = { tone: "danger", label: "Failed" } as const;
const paused = { tone: "neutral", label: "Paused" } as const;

/** Invented background jobs for the table demos and the specimen. */
export const jobs: Array<Job> = [
  {
    id: "job_7f3a2c",
    name: "Atlas migration",
    status: running,
    owner: "Mara Quill",
    runs: 1204,
    lastRun: 2,
    duration: 412,
  },
  {
    id: "job_19be04",
    name: "Search index",
    status: healthy,
    owner: "Theo Brandt",
    runs: 18_330,
    lastRun: 1,
    duration: 38,
  },
  {
    id: "job_c4410d",
    name: "Image cache",
    status: degraded,
    owner: "Ines Varga",
    runs: 642,
    lastRun: 14,
    duration: 95,
  },
  {
    id: "job_0a9e71",
    name: "Billing export",
    status: failed,
    owner: "Oren Hale",
    runs: 97,
    lastRun: 63,
    duration: 1310,
  },
  {
    id: "job_5d23f8",
    name: "Weekly digest",
    status: paused,
    owner: "Lena Ostrow",
    runs: 52,
    lastRun: 4320,
    duration: 21,
  },
  {
    id: "job_e81b90",
    name: "Thumbnail sweep",
    status: healthy,
    owner: "Kofi Asante",
    runs: 7311,
    lastRun: 6,
    duration: 64,
  },
  {
    id: "job_3c07aa",
    name: "Ledger rollup",
    status: healthy,
    owner: "Ruth Calloway",
    runs: 365,
    lastRun: 720,
    duration: 288,
  },
  {
    id: "job_9f12d4",
    name: "Event replay",
    status: running,
    owner: "Émil Sauvage",
    runs: 23,
    lastRun: 0,
    duration: 1902,
  },
  {
    id: "job_b6e5c1",
    name: "Inbox triage",
    status: degraded,
    owner: "Yara Okafor",
    runs: 2208,
    lastRun: 31,
    duration: 12,
  },
  {
    id: "job_44fd02",
    name: "Cert renewal",
    status: healthy,
    owner: "Juno Halvorsen",
    runs: 12,
    lastRun: 10_080,
    duration: 7,
  },
  {
    id: "job_d0a3e7",
    name: "Asset prune",
    status: failed,
    owner: "Pia Lindqvist",
    runs: 418,
    lastRun: 180,
    duration: 540,
  },
  {
    id: "job_6a8c5b",
    name: "Payout sync",
    status: healthy,
    owner: "Sol Marquez",
    runs: 2920,
    lastRun: 15,
    duration: 77,
  },
];

/** Invented titles for the rail demos, each with a hue for its artwork. */
export interface Title {
  id: string;
  title: string;
  year: number;
  hue: number;
  /** How far through it the viewer is, from 0 to 1. */
  watched?: number;
}

export const titles: Array<Title> = [
  { id: "t1", title: "The Salt Orchard", year: 2024, hue: 28, watched: 0.62 },
  { id: "t2", title: "Lanterns of Vey", year: 2019, hue: 200 },
  { id: "t3", title: "Quiet Hours", year: 2022, hue: 320, watched: 0.18 },
  { id: "t4", title: "Northbound", year: 2021, hue: 150 },
  { id: "t5", title: "A Map of Small Rooms", year: 2023, hue: 260 },
  { id: "t6", title: "Ferro", year: 2018, hue: 60, watched: 0.9 },
  { id: "t7", title: "The Long Tide", year: 2020, hue: 230 },
  { id: "t8", title: "Glasshouse", year: 2025, hue: 110 },
  { id: "t9", title: "Paper Kings", year: 2017, hue: 350 },
  { id: "t10", title: "Undertow", year: 2024, hue: 190 },
];

const s = stylex.create({
  avatar: {
    display: "grid",
    placeItems: "center",
    width: 20,
    height: 20,
    borderRadius: 999,
    fontSize: 10,
    fontWeight: 600,
    lineHeight: 1,
  },
  dot: { width: 8, height: 8, borderRadius: 999 },
});

const dots = stylex.create({
  success: { backgroundColor: color.successSolid },
  warning: { backgroundColor: color.warningSolid },
  danger: { backgroundColor: color.dangerSolid },
  neutral: { backgroundColor: color.strokeStrong },
});
