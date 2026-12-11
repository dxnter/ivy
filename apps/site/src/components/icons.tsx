import {
  Badge,
  Button,
  defineIcon,
  Icon,
  IconTile,
  Input,
  iconSizes,
  Spinner,
  strokeFor,
  useToast,
} from "@dxnter/ui";
import type {
  IconDefinition,
  IconSize,
  IconTileProps,
  IconTileSize,
  IconWeight,
  Tone,
} from "@dxnter/ui";
import {
  iconArrowLeft,
  iconArrowUpRight,
  iconCalendarClock,
  iconCalendarDays,
  iconCategories,
  iconChevronRight,
  iconCircleAlert,
  iconCircleCheck,
  iconClock,
  iconDownload,
  iconFlaskConical,
  iconFolder,
  iconHistory,
  iconHourglass,
  iconLightbulb,
  iconLink,
  iconLock,
  iconLogOut,
  iconPackageCheck,
  iconPlus,
  iconRefreshCw,
  iconSearch,
  iconSend,
  iconServer,
  iconSettings,
  iconShieldAlert,
  iconTriangleAlert,
  iconUserRound,
  iconWallet,
} from "@dxnter/ui/icons";
import { media } from "@dxnter/ui/media.stylex";
import { color, font, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useDeferredValue, useState } from "react";

import { Section } from "../workbench.tsx";
import { Demo, Rules, Themes } from "./frame.tsx";

// Ivy's icon set, the Icon component's sizes, weights and tones, IconTile,
// and glyphs an app defines for itself. The marks below are invented.

const sizes: ReadonlyArray<IconSize> = ["xs", "sm", "md", "lg", "xl"];
const weights: ReadonlyArray<IconWeight> = ["light", "regular", "bold"];
const samples: ReadonlyArray<IconDefinition> = [
  iconSearch,
  iconCalendarDays,
  iconWallet,
  iconTriangleAlert,
  iconSettings,
  iconChevronRight,
];
const tones: ReadonlyArray<Tone | "muted"> = [
  "neutral",
  "muted",
  "accent",
  "info",
  "success",
  "warning",
  "danger",
];
const tileSizes: ReadonlyArray<IconTileSize> = ["sm", "md", "lg", "xl"];
const tileVariants: ReadonlyArray<NonNullable<IconTileProps["variant"]>> = [
  "subtle",
  "solid",
  "outline",
];

// An app's own glyphs. The first is stroked on Ivy's grid, so it sits in the
// set unnoticed; the second is a filled mark, as a brand's logo would be.
const sprout = defineIcon({
  name: "sprout",
  nodes: [
    ["path", { d: "M12 21v-8" }],
    ["path", { d: "M12 13c0-4 3-7 8-7 0 4-3 7-8 7Z" }],
    ["path", { d: "M12 15c0-3-2.5-5.5-7-5.5 0 3 2.5 5.5 7 5.5Z" }],
  ],
});
const northwind = defineIcon({
  name: "northwind",
  filled: true,
  path: "M12 1.5 21.5 21 12 16.5 2.5 21Z",
});

export function IconSections() {
  return (
    <>
      <Section
        title="Icon set"
        note="Every icon Ivy ships, at md. Each is its own export from @dxnter/ui/icons, so an app's bundle carries only the icons it imports. Names follow Lucide's, so moving an app from lucide-react is mechanical: Trash2 becomes iconTrash2. Pick one to copy its JSX."
      >
        <Gallery />
      </Section>

      <Section
        title="Sizes and weights"
        note="The stroke is set in pixels for the size, not scaled with it: 1.25px at 12, 1.5 at 16, 2 at 24 for regular. Light and bold scale that by three quarters and four thirds. Regular is the default; compare it with the others here."
      >
        <Themes>
          <table {...stylex.props(s.matrix)}>
            <thead>
              <tr>
                <th />
                {sizes.map((size) => (
                  <th key={size} {...stylex.props(s.colHead)}>
                    {size} · {iconSizes[size]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weights.map((weight) => (
                <tr key={weight}>
                  <th {...stylex.props(s.rowHead)}>{weight}</th>
                  {sizes.map((size) => (
                    <td key={size} {...stylex.props(s.matrixCell)}>
                      <span {...stylex.props(s.samples)}>
                        {samples.slice(0, 3).map((icon) => (
                          <Icon
                            key={icon.name}
                            icon={icon}
                            size={size}
                            weight={weight}
                          />
                        ))}
                      </span>
                      <span {...stylex.props(s.stroke)}>
                        {round(strokeFor(iconSizes[size], weight))}px
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Themes>
      </Section>

      <Section
        title="Beside text"
        note="Components take an icon from the set and draw it at their own size: 12px in a badge, 14px on a small button, 16px elsewhere. Inline in text, an icon sits on the middle of the line."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <Demo title="Buttons">
              <div {...stylex.props(s.row)}>
                <Button size="sm" icon={iconPlus}>
                  New
                </Button>
                <Button icon={iconDownload}>Export</Button>
                <Button size="lg" variant="primary" icon={iconSend}>
                  Send invite
                </Button>
              </div>
            </Demo>
            <Demo title="Badges">
              <div {...stylex.props(s.row)}>
                <Badge icon={iconLock} variant="outline">
                  Private
                </Badge>
                <Badge icon={iconClock} tone="info">
                  Scheduled
                </Badge>
                <Badge icon={iconCircleCheck} tone="success">
                  Paid
                </Badge>
              </div>
            </Demo>
            <Demo title="Inline">
              <p {...stylex.props(s.prose)}>
                Drafts save every minute <Icon icon={iconHistory} size="sm" />{" "}
                and stay for 30 days. Shared links{" "}
                <Icon icon={iconLink} size="sm" /> open read-only.
              </p>
            </Demo>
          </div>
        </Themes>
      </Section>

      <Section
        title="Tones and motion"
        note="An icon takes the text color around it unless given a tone. Status tones use the text colors held to 4.5:1. Arrows and chevrons that point along the reading direction mirror in right-to-left text on their own."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <Demo title="Tones">
              <div {...stylex.props(s.row)}>
                {tones.map((tone) => (
                  <span key={tone} {...stylex.props(s.labeled)}>
                    <Icon icon={iconCircleAlert} tone={tone} size="lg" />
                    <span {...stylex.props(s.caption)}>{tone}</span>
                  </span>
                ))}
              </div>
            </Demo>
            <Demo title="Turned and flipped">
              <div {...stylex.props(s.row)}>
                <Icon icon={iconArrowUpRight} size="lg" />
                <Icon icon={iconArrowUpRight} size="lg" rotate={90} />
                <Icon icon={iconArrowUpRight} size="lg" rotate={180} />
                <Icon icon={iconArrowUpRight} size="lg" flip="horizontal" />
                <span {...stylex.props(s.divider)} />
                <Icon icon={iconRefreshCw} size="lg" spin label="Syncing" />
                <Spinner size="lg" label="Loading" />
                <Spinner size="lg" tone="accent" />
              </div>
            </Demo>
            <Demo title="Right to left">
              <div {...stylex.props(s.row)}>
                <span {...stylex.props(s.labeled)}>
                  <span {...stylex.props(s.row)}>
                    <Icon icon={iconArrowLeft} />
                    <Icon icon={iconChevronRight} />
                    <Icon icon={iconLogOut} />
                  </span>
                  <span {...stylex.props(s.caption)}>ltr</span>
                </span>
                <span dir="rtl" {...stylex.props(s.labeled)}>
                  <span {...stylex.props(s.row)}>
                    <Icon icon={iconArrowLeft} />
                    <Icon icon={iconChevronRight} />
                    <Icon icon={iconLogOut} />
                  </span>
                  <span {...stylex.props(s.caption)}>rtl</span>
                </span>
              </div>
            </Demo>
          </div>
        </Themes>
      </Section>

      <Section
        title="Icon tile"
        note="An icon on a tile that gives marks of every shape one size: what a record, a service or a metric is at a glance. It takes an image in place of an icon for an app's or a brand's own mark."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            {tileVariants.map((variant) => (
              <Demo key={variant} title={variant}>
                <div {...stylex.props(s.row)}>
                  {(
                    [
                      ["neutral", iconServer],
                      ["accent", iconWallet],
                      ["info", iconCalendarClock],
                      ["success", iconPackageCheck],
                      ["warning", iconHourglass],
                      ["danger", iconShieldAlert],
                    ] as const
                  ).map(([tone, icon]) => (
                    <IconTile
                      key={tone}
                      icon={icon}
                      tone={tone}
                      variant={variant}
                    />
                  ))}
                </div>
              </Demo>
            ))}
            <Demo title="Sizes, round, and a mark of its own">
              <div {...stylex.props(s.row)}>
                {tileSizes.map((size) => (
                  <IconTile key={size} icon={iconFolder} size={size} />
                ))}
                <span {...stylex.props(s.divider)} />
                <IconTile icon={iconUserRound} shape="circle" size="lg" />
                <IconTile size="lg" variant="outline">
                  <span {...stylex.props(s.markImage)}>N</span>
                </IconTile>
              </div>
            </Demo>
          </div>
        </Themes>
      </Section>

      <Section
        title="Your own icons"
        note="defineIcon gives an app's glyph the same API as the set's: sizes, weights, tones, labels and slots. Draw a stroked glyph on the 24 grid and it sits in the set; mark a brand's logo filled and its own colors survive."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <Demo title="Stroked, on Ivy's grid">
              <div {...stylex.props(s.row)}>
                {sizes.map((size) => (
                  <Icon key={size} icon={sprout} size={size} />
                ))}
                <span {...stylex.props(s.divider)} />
                <Icon icon={iconLightbulb} size="lg" />
                <Icon icon={sprout} size="lg" />
                <Icon icon={iconFlaskConical} size="lg" />
                <Button icon={sprout}>Plant</Button>
              </div>
            </Demo>
            <Demo title="Filled mark">
              <div {...stylex.props(s.row)}>
                <Icon icon={northwind} size="lg" />
                <Icon icon={northwind} size="lg" tone="accent" />
                <IconTile icon={northwind} tone="accent" variant="solid" />
              </div>
            </Demo>
            <pre {...stylex.props(s.code)}>
              {`const sprout = defineIcon({
  name: "sprout",
  nodes: [
    ["path", { d: "M12 21v-8" }],
    ["path", { d: "M12 13c0-4 3-7 8-7 0 4-3 7-8 7Z" }],
  ],
});

<Icon icon={sprout} size="lg" tone="success" />
<Button icon={sprout}>Plant</Button>`}
            </pre>
          </div>
        </Themes>
        <Rules
          rules={[
            "Use an icon from the set before drawing one; a new one is drawn on the 24 grid with round caps and joins, and no fill.",
            "A brand's mark is its real logo, defined filled with its own colors, never redrawn.",
            "An icon beside a text label, or inside a named button, stays unlabeled. Label one that stands alone and means something.",
            "No sparkle or star symbols for AI content; the set leaves them out.",
          ]}
        />
      </Section>
    </>
  );
}

function Gallery() {
  const [query, setQuery] = useState("");
  const search = useDeferredValue(query.trim().toLowerCase());
  const toast = useToast();
  const groups = Object.entries(iconCategories)
    .map(([group, icons]): [string, Array<IconDefinition>] => [
      group,
      icons.filter((icon) => matches(icon.name, search)),
    ])
    .filter(([, icons]) => icons.length > 0);
  const total = new Set(groups.flatMap(([, icons]) => icons)).size;

  const copy = async (icon: IconDefinition) => {
    const jsx = `<Icon icon={${exportName(icon.name)}} />`;
    try {
      await navigator.clipboard.writeText(jsx);
      toast.add({ title: "Copied", description: jsx, tone: "success" });
    } catch {
      toast.add({ title: "Could not copy", description: jsx, tone: "danger" });
    }
  };

  return (
    <div {...stylex.props(s.stack)}>
      <div {...stylex.props(s.toolbar)}>
        <Input
          aria-label="Search icons"
          placeholder="Search icons"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          xstyle={s.search}
        />
        <span {...stylex.props(s.count)} aria-live="polite">
          {total} {total === 1 ? "icon" : "icons"}
        </span>
      </div>
      <Themes>
        <div {...stylex.props(s.stack)}>
          {groups.map(([group, icons]) => (
            <Demo key={group} title={group}>
              <div {...stylex.props(s.gallery)}>
                {icons.map((icon) => (
                  <button
                    key={icon.name}
                    type="button"
                    title={exportName(icon.name)}
                    onClick={() => copy(icon)}
                    {...stylex.props(s.cell)}
                  >
                    <Icon icon={icon} />
                    <span {...stylex.props(s.name)}>{icon.name}</span>
                  </button>
                ))}
              </div>
            </Demo>
          ))}
          {groups.length === 0 && (
            <p {...stylex.props(s.empty)}>No icon matches “{query}”.</p>
          )}
        </div>
      </Themes>
    </div>
  );
}

// A name matches when it, or one of its hyphenated words, starts with the
// query: "cal" finds the calendars, not "vertical".
const matches = (name: string, query: string) =>
  query === "" ||
  name.startsWith(query) ||
  name.split("-").some((word) => word.startsWith(query));

// trash-2 is exported as iconTrash2.
const exportName = (name: string) =>
  `icon${name.replaceAll(/(^|-)([a-z0-9])/g, (_, __, c: string) => c.toUpperCase())}`;

const round = (n: number) => Math.round(n * 100) / 100;

const s = stylex.create({
  stack: { display: "flex", flexDirection: "column", gap: 20, minWidth: 0 },
  row: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 16,
  },
  toolbar: { display: "flex", alignItems: "center", gap: 12 },
  search: { maxWidth: 320 },
  count: {
    fontSize: text.smallSize,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
  gallery: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(88px, 1fr))",
    gap: 2,
  },
  cell: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 8,
    minWidth: 0,
    paddingBlock: 12,
    paddingInline: 4,
    borderWidth: 0,
    borderRadius: radius.control,
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, [media.hover]: color.surfaceHover },
    },
    color: color.textPrimary,
    fontFamily: "inherit",
    cursor: "pointer",
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: color.focus,
    outlineOffset: -2,
  },
  name: {
    maxWidth: "100%",
    textAlign: "center",
    overflowWrap: "anywhere",
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
    color: color.textMuted,
  },
  empty: { margin: 0, color: color.textMuted },
  matrix: { borderCollapse: "collapse" },
  colHead: {
    paddingBlock: 6,
    paddingInline: 12,
    fontSize: text.captionSize,
    fontWeight: 500,
    color: color.textMuted,
    textAlign: "start",
    whiteSpace: "nowrap",
  },
  rowHead: {
    paddingInlineEnd: 12,
    fontSize: text.smallSize,
    fontWeight: 500,
    color: color.textSecondary,
    textAlign: "start",
  },
  matrixCell: { paddingBlock: 10, paddingInline: 12, verticalAlign: "middle" },
  samples: { display: "flex", alignItems: "center", gap: 8 },
  stroke: {
    display: "block",
    marginTop: 6,
    fontFamily: font.mono,
    fontSize: text.captionSize,
    color: color.textMuted,
  },
  prose: {
    margin: 0,
    maxWidth: 420,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    color: color.textSecondary,
  },
  labeled: {
    display: "inline-flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 6,
  },
  caption: { fontSize: text.captionSize, color: color.textMuted },
  divider: {
    alignSelf: "stretch",
    width: 1,
    backgroundColor: color.strokeSubtle,
  },
  markImage: {
    display: "grid",
    placeItems: "center",
    width: "100%",
    height: "100%",
    backgroundColor: color.accentSolid,
    color: color.accentOnSolid,
    fontWeight: 600,
  },
  code: {
    margin: 0,
    padding: 12,
    overflowX: "auto",
    borderRadius: radius.control,
    backgroundColor: color.surfaceSunken,
    fontFamily: font.mono,
    fontSize: text.captionSize,
    lineHeight: 1.6,
    color: color.textSecondary,
  },
});
