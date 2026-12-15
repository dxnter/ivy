// Writes src/icon-set.ts, Ivy's icon set: the glyphs below, taken from Lucide
// (ISC, devDependency only) and drawn by Icon on one 24px grid with round caps
// and joins. Each is exported on its own, named after Lucide's name (trash-2
// is iconTrash2), so an app's bundle carries only the icons it imports. The
// set covers what the apps reach for, grouped the way the workbench shows it.
// Run `pnpm --filter @dxnter/ui icons` after changing it.
//
// Left out on purpose: sparkles and wands, since AI content gets no magic
// symbol (docs/design/notes.md), and brand logos, which an app adds with
// defineIcon using the brand's real mark.

import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { icons } from "lucide";

const categories = {
  Actions: [
    "check",
    "check-check",
    "x",
    "plus",
    "minus",
    "search",
    "search-x",
    "pencil",
    "copy",
    "clipboard",
    "clipboard-check",
    "trash-2",
    "save",
    "download",
    "upload",
    "share",
    "send",
    "printer",
    "refresh-cw",
    "rotate-ccw",
    "rotate-cw",
    "undo-2",
    "redo-2",
    "history",
    "external-link",
    "link",
    "unlink",
    "paperclip",
    "scissors",
    "pin",
    "zoom-in",
    "zoom-out",
    "maximize-2",
    "minimize-2",
    "log-in",
    "log-out",
    "power",
  ],
  Interface: [
    "menu",
    "ellipsis",
    "ellipsis-vertical",
    "grip-vertical",
    "settings",
    "sliders-horizontal",
    "list-filter",
    "funnel",
    "arrow-up-down",
    "eye",
    "eye-off",
    "lock",
    "lock-open",
    "key-round",
    "layout-dashboard",
    "layout-grid",
    "list",
    "list-checks",
    "rows-3",
    "columns-3",
    "table-2",
    "layers",
    "panel-left",
    "panel-right",
    "command",
    "sun",
    "moon",
  ],
  Arrows: [
    "arrow-up",
    "arrow-down",
    "arrow-left",
    "arrow-right",
    "arrow-up-right",
    "arrow-down-right",
    "arrow-down-left",
    "arrow-left-right",
    "chevron-up",
    "chevron-down",
    "chevron-left",
    "chevron-right",
    "chevrons-up-down",
    "chevrons-left",
    "chevrons-right",
    "corner-down-left",
    "trending-up",
    "trending-down",
    "repeat",
  ],
  Status: [
    "info",
    "circle-check",
    "circle-alert",
    "triangle-alert",
    "circle-x",
    "circle-help",
    "ban",
    "shield-check",
    "shield-alert",
    "badge-check",
    "loader-circle",
    "circle",
    "circle-dot",
    "circle-dashed",
    "hourglass",
    "timer",
    "activity",
    "bell",
    "bell-ring",
    "bell-off",
    "flag",
    "bookmark",
    "star",
    "star-half",
    "heart",
    "megaphone",
    "lightbulb",
  ],
  "People and places": [
    "user",
    "user-round",
    "users",
    "user-plus",
    "user-minus",
    "house",
    "building-2",
    "store",
    "map-pin",
    "map",
    "globe",
    "compass",
    "truck",
    "plane",
  ],
  "Files and messages": [
    "folder",
    "folder-open",
    "file",
    "file-text",
    "image",
    "images",
    "inbox",
    "archive",
    "archive-restore",
    "mail",
    "message-square-text",
    "message-circle-question",
    "phone",
    "scroll-text",
    "book-open",
  ],
  Time: [
    "calendar",
    "calendar-days",
    "calendar-range",
    "calendar-clock",
    "calendar-check",
    "calendar-plus",
    "clock",
    "sunset",
  ],
  Commerce: [
    "tag",
    "tags",
    "gift",
    "package",
    "package-check",
    "package-open",
    "package-plus",
    "package-x",
    "box",
    "shopping-bag",
    "shopping-cart",
    "receipt",
    "receipt-text",
    "ticket",
    "scale",
    "percent",
  ],
  Money: [
    "wallet",
    "credit-card",
    "banknote",
    "landmark",
    "piggy-bank",
    "hand-coins",
    "circle-dollar-sign",
    "sigma",
    "chart-column",
    "chart-line",
    "chart-pie",
    "chart-spline",
  ],
  "Devices and systems": [
    "monitor",
    "laptop",
    "smartphone",
    "tablet",
    "tv",
    "server",
    "database",
    "hard-drive",
    "cpu",
    "cloud",
    "wifi",
    "network",
    "workflow",
    "git-branch",
    "code",
    "terminal",
    "bot",
    "qr-code",
    "fingerprint",
    "zap",
  ],
  Media: [
    "play",
    "pause",
    "square",
    "volume-1",
    "volume-2",
    "volume-x",
    "camera",
    "video",
    "film",
    "headphones",
    "cast",
    "airplay",
    "picture-in-picture-2",
    "captions",
    "list-video",
    "maximize",
    "minimize",
  ],
  // Glyphs for sorting a catalog by theme or genre.
  Topics: [
    "flame",
    "rocket",
    "castle",
    "ghost",
    "drama",
    "laugh",
    "rabbit",
    "hat-glasses",
    "swords",
    "cctv",
    "armchair",
  ],
  Work: ["briefcase", "graduation-cap", "flask-conical", "wrench"],
  // Glyphs for formatting text, such as a toolbar's toggles.
  Text: [
    "bold",
    "italic",
    "underline",
    "text-align-start",
    "text-align-center",
    "text-align-end",
  ],
} satisfies Record<string, ReadonlyArray<string>>;

// Glyphs that point along the reading direction, mirrored in right-to-left.
const directional = new Set([
  "arrow-left",
  "arrow-right",
  "arrow-up-right",
  "arrow-down-right",
  "arrow-down-left",
  "chevron-left",
  "chevron-right",
  "chevrons-left",
  "chevrons-right",
  "corner-down-left",
  "log-in",
  "log-out",
  "undo-2",
  "redo-2",
  "send",
  "text-align-start",
  "text-align-end",
]);

const pascal = (name: string) =>
  name.replaceAll(/(^|-)([a-z0-9])/g, (_, __, c: string) => c.toUpperCase());

const library = new Map(Object.entries(icons));

// Each name once, in the order first listed.
const names = [...new Set(Object.values(categories).flat())];

const glyph = (name: string) => {
  const nodes = library.get(pascal(name));
  if (nodes === undefined) {
    throw new Error(`Lucide has no icon "${name}"`);
  }
  return nodes
    .map(([tag, attrs]) => {
      const pairs = Object.entries(attrs)
        .filter(([key]) => key !== "key")
        .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
        .join(", ");
      return `["${tag}", { ${pairs} }]`;
    })
    .join(", ");
};

// Each icon is its own export holding a plain object, so a bundler keeps only
// the icons an app imports.
const exportName = (name: string) => `icon${pascal(name)}`;

const source = `// Generated by scripts/icons.ts from Lucide. Do not edit.
//
// The glyphs are Lucide's (https://lucide.dev), ISC License, Copyright (c)
// Lucide Icons and Contributors; those Lucide derived from Feather are MIT,
// Copyright (c) 2013-present Cole Bemis. The full notices are in
// THIRD_PARTY_NOTICES.md.

import type { IconDefinition } from "./icon.tsx";

${names
  .map(
    (name) =>
      `export const ${exportName(name)}: IconDefinition = { name: "${name}", grid: 24, filled: false, directional: ${directional.has(name)}, nodes: [${glyph(name)}] };`,
  )
  .join("\n")}

/**
 * The set grouped for browsing. Importing it brings in every icon, so it is
 * for catalogs and pickers, not for drawing a few icons.
 */
export const iconCategories = {
${Object.entries(categories)
  .map(
    ([group, members]) =>
      `  ${JSON.stringify(group)}: [${members.map(exportName).join(", ")}],`,
  )
  .join("\n")}
} satisfies Readonly<Record<string, ReadonlyArray<IconDefinition>>>;
`;

for (const name of directional) {
  if (!names.includes(name)) {
    throw new Error(`${name} is not in the set`);
  }
}

const out = fileURLToPath(new URL("../src/icon-set.ts", import.meta.url));
writeFileSync(out, source);
// Oxfmt lays the file out as it would any other, so a regenerated set diffs
// cleanly against the last.
execFileSync("oxfmt", [out], { stdio: "inherit" });
process.stdout.write(`Wrote ${names.length} icons.\n`);
