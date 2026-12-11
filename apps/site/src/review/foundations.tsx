import {
  Badge,
  Button,
  Callout,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  CardLink,
  CardMedia,
  Checkbox,
  IconButton,
  IconTile,
  Link,
  Menu,
  MenuItem,
  Section,
  Separator,
  Skeleton,
} from "@dxnter/ui";
import {
  iconArrowRight,
  iconBookOpen,
  iconDownload,
  iconEllipsis,
  iconFlaskConical,
  iconPencil,
  iconShare,
  iconTrash2,
} from "@dxnter/ui/icons";
import { color, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";

import { Artwork } from "./art.tsx";
import { Demo, Demos } from "./frame.tsx";
import type { ReviewEntry } from "./frame.tsx";

// Group 1: Link, Separator, Section and Card. Every name here is invented.

function LinkDemo() {
  return (
    <Demos min={280}>
      <Demo title="Inline, in a sentence">
        <p {...stylex.props(s.prose)}>
          Read the <Link href="/guides/watering">watering guide</Link> before
          the first frost, then{" "}
          <Link href="https://example.org/soil" target="_blank">
            compare soil mixes
          </Link>{" "}
          for the north beds. Every inline link stays underlined, since it
          shares the text’s color.
        </p>
      </Demo>
      <Demo title="Tones">
        <p {...stylex.props(s.prose)}>
          <Link href="/beds/east">Ink</Link>, the default.{" "}
          <Link href="/beds/east" tone="muted">
            Muted
          </Link>
          , for meta and footers.
        </p>
        <Callout tone="warning" title="Frost expected on Friday.">
          Two trays are still outside.{" "}
          <Link href="/trays" tone="inherit">
            Review the trays
          </Link>{" "}
          takes the callout’s color.
        </Callout>
      </Demo>
      <Demo title="Standalone">
        <div {...stylex.props(s.column)}>
          <Link href="/seedlings" variant="standalone" iconEnd={iconArrowRight}>
            View all seedlings
          </Link>
          <Link href="/handbook" variant="standalone" icon={iconBookOpen}>
            Open the handbook
          </Link>
          <Link
            href="/beds"
            variant="standalone"
            size="sm"
            tone="muted"
            iconEnd={iconArrowRight}
          >
            Small and muted
          </Link>
        </div>
      </Demo>
      <Demo title="States">
        <div {...stylex.props(s.column)}>
          <Link href="/review" variant="standalone" current>
            Current page
          </Link>
          <Link href="/archive" variant="standalone" disabled>
            Disabled: no address, not focusable
          </Link>
          <Link
            href="https://example.org/almanac"
            variant="standalone"
            target="_blank"
          >
            Opens in a new tab
          </Link>
          <p {...stylex.props(s.prose)}>
            A{" "}
            <Link href="/archive" disabled>
              disabled inline link
            </Link>{" "}
            keeps its underline so it still reads as a link.
          </p>
        </div>
      </Demo>
    </Demos>
  );
}

function SeparatorDemo() {
  return (
    <Demos min={280}>
      <Demo title="Between groups">
        <div {...stylex.props(s.column, s.noGap)}>
          <span>Watering schedule</span>
          <Separator />
          <span>Feeding schedule</span>
          <Separator strength="default" />
          <span>Harvest log</span>
          <Separator strength="strong" />
          <span>Subtle, default and strong</span>
        </div>
      </Demo>
      <Demo title="Labeled">
        <div {...stylex.props(s.column, s.noGap)}>
          <Button variant="primary">Continue with a passkey</Button>
          <Separator label="or" spacing="lg" />
          <Button>Continue with email</Button>
        </div>
      </Demo>
      <Demo title="Vertical, in a toolbar">
        <div {...stylex.props(s.toolbar)}>
          <IconButton label="Edit" icon={iconPencil} />
          <IconButton label="Share" icon={iconShare} />
          <Separator orientation="vertical" spacing="sm" />
          <IconButton label="Download" icon={iconDownload} />
          <Separator orientation="vertical" spacing="sm" decorative />
          <IconButton label="Delete" icon={iconTrash2} />
        </div>
      </Demo>
      <Demo title="Inset past icons">
        <div {...stylex.props(s.column, s.noGap)}>
          <div {...stylex.props(s.row)}>
            <IconTile icon={iconFlaskConical} />
            <span>Soil tests</span>
          </div>
          <Separator inset={{ start: 44 }} spacing="sm" />
          <div {...stylex.props(s.row)}>
            <IconTile icon={iconBookOpen} />
            <span>Field notes</span>
          </div>
        </div>
      </Demo>
    </Demos>
  );
}

function SectionDemo() {
  return (
    <div {...stylex.props(s.column, s.bigGap)}>
      <Section
        title="Greenhouse"
        description="Temperature and humidity for the three bays."
        actions={
          <>
            <Button size="sm">Export</Button>
            <Button size="sm" variant="primary">
              Add a bay
            </Button>
          </>
        }
        landmark
      >
        <div {...stylex.props(s.placeholder)}>Section content</div>
      </Section>
      <Section title="Seed library" level={2} divider>
        <div {...stylex.props(s.placeholder)}>
          A divider sets it apart from the section above.
        </div>
      </Section>
      <Card>
        <CardBody>
          <Section
            title="Notifications"
            level={3}
            size="sm"
            gap="sm"
            description="A small section inside a card."
          >
            <Checkbox label="Frost warnings" defaultChecked />
            <Checkbox label="Weekly harvest summary" />
          </Section>
        </CardBody>
      </Card>
    </div>
  );
}

const beds = [
  { id: "north", name: "North bed", note: "Tomatoes and basil", art: 0 },
  {
    id: "terrace",
    name: "Terrace planters",
    note: "Herbs, four kinds",
    art: 1,
  },
  { id: "orchard", name: "Old orchard", note: "Pears and quince", art: 3 },
];

function CardActions({ name }: { name: string }) {
  return (
    <Menu
      trigger={
        <IconButton
          label={`Actions for ${name}`}
          icon={iconEllipsis}
          size="sm"
        />
      }
      align="end"
    >
      <MenuItem icon={iconPencil}>Rename</MenuItem>
      <MenuItem icon={iconShare}>Share</MenuItem>
      <MenuItem icon={iconTrash2} tone="danger">
        Delete
      </MenuItem>
    </Menu>
  );
}

function CardDemo() {
  const [chosen, setChosen] = useState<Array<string>>(["terrace"]);
  return (
    <Demos min={260}>
      <Demo title="Linked, with media and actions">
        <Card as="article">
          <CardMedia>
            <Artwork index={0} />
          </CardMedia>
          <CardHeader
            title={<CardLink href="/beds/north">North bed</CardLink>}
            description="Tomatoes and basil · 14 plants"
            actions={<CardActions name="North bed" />}
          />
          <CardFooter justify="between">
            <Badge tone="success" dot>
              Healthy
            </Badge>
            <span {...stylex.props(s.meta)}>Watered 2 hours ago</span>
          </CardFooter>
        </Card>
      </Demo>
      <Demo title="Static, with a footer">
        <Card>
          <CardHeader
            title="Soil test"
            description="Sent to the lab on 3 March"
            leading={<IconTile icon={iconFlaskConical} />}
          />
          <CardBody>
            Results usually arrive within ten days. We will add them to the
            north bed’s history.
          </CardBody>
          <CardFooter divider>
            <Button size="sm" variant="ghost">
              Cancel test
            </Button>
            <Button size="sm">View request</Button>
          </CardFooter>
        </Card>
      </Demo>
      <Demo title="Variants">
        <div {...stylex.props(s.column)}>
          <Card variant="outline" padding="sm">
            <CardHeader title="Outline" description="The default" />
          </Card>
          <Card variant="raised" padding="sm">
            <CardHeader title="Raised" description="Lifted with a shadow" />
          </Card>
          <Card variant="sunken" padding="sm">
            <CardHeader title="Sunken" description="Set into the page" />
          </Card>
        </div>
      </Demo>
      <Demo title="Horizontal, in a list">
        <ul {...stylex.props(s.list)}>
          {beds.map((bed) => (
            <Card key={bed.id} as="li" orientation="horizontal" padding="sm">
              <CardMedia width={72}>
                <Artwork index={bed.art} />
              </CardMedia>
              <CardHeader
                title={<CardLink href={`/beds/${bed.id}`}>{bed.name}</CardLink>}
                description={bed.note}
                level={3}
              />
            </Card>
          ))}
        </ul>
      </Demo>
      <Demo title="Selectable">
        <div {...stylex.props(s.column)}>
          {beds.map((bed) => {
            const selected = chosen.includes(bed.id);
            return (
              <Card key={bed.id} selected={selected} padding="sm">
                <CardBody>
                  <Checkbox
                    label={bed.name}
                    description={bed.note}
                    checked={selected}
                    onCheckedChange={(on) =>
                      setChosen((ids) =>
                        on
                          ? [...ids, bed.id]
                          : ids.filter((id) => id !== bed.id),
                      )
                    }
                  />
                </CardBody>
              </Card>
            );
          })}
        </div>
      </Demo>
      <Demo title="Disabled, loading and inset media">
        <div {...stylex.props(s.column)}>
          <Card disabled>
            <CardHeader
              title={<CardLink href="/beds/winter">Winter bed</CardLink>}
              description="Closed until spring"
            />
          </Card>
          <Card aria-busy="true">
            <CardBody xstyle={s.skeletons}>
              <Skeleton width="50%" height={14} />
              <Skeleton width="80%" />
            </CardBody>
          </Card>
          <Card padding="md">
            <CardMedia inset aspectRatio="21 / 9">
              <Artwork index={4} />
            </CardMedia>
            <CardHeader title="Inset media" description="Inside the padding" />
          </Card>
        </div>
      </Demo>
      <Demo title="Edge to edge on a phone" wide>
        <Card bleed padding="lg">
          <CardHeader
            title="Season summary"
            description="Under 640px wide this card squares its corners and drops its side edges, for a page with no gutter."
          />
        </Card>
      </Demo>
    </Demos>
  );
}

export const foundations: ReadonlyArray<ReviewEntry> = [
  {
    id: "link",
    title: "Link",
    note: "Inline links sit in a sentence and stay underlined; standalone links stand alone and underline under the pointer. A new-tab link says so to a screen reader and shows an icon.",
    tryList: [
      "Click any link: the demo router shows where it would go. Cmd- or Ctrl-click opens a real new tab instead.",
      "Tab through: the disabled link is skipped.",
      "On a phone, a standalone link's target reaches 44px tall.",
    ],
    render: () => <LinkDemo />,
  },
  {
    id: "separator",
    title: "Separator",
    note: "A line between groups, horizontal or vertical, with an optional label. The labeled line reads its words as text and leaves the lines unannounced.",
    render: () => <SeparatorDemo />,
  },
  {
    id: "section",
    title: "Section",
    note: "A titled part of a page under its PageHeader, with a description and its own actions. The first is a landmark; the others are not.",
    render: () => <SectionDemo />,
  },
  {
    id: "card",
    title: "Card",
    note: "A surface with a header, media, body and footer that share one padding. A CardLink's area covers the card while the menu and footer stay pressable.",
    tryList: [
      "Click anywhere on a linked card, including its picture: it opens. Click its ⋯ button: only the menu opens.",
      "Tab to a linked card: the ring goes around the whole card, not the title.",
      "Check a selectable card: the accent border follows the checkbox.",
    ],
    phoneHeight: 900,
    render: () => <CardDemo />,
  },
];

const s = stylex.create({
  prose: { maxWidth: 520, color: color.textSecondary },
  column: { display: "flex", flexDirection: "column", gap: 12 },
  noGap: { gap: 0 },
  skeletons: { display: "flex", flexDirection: "column", gap: 8 },
  bigGap: { gap: 32 },
  row: { display: "flex", alignItems: "center", gap: 12, paddingBlock: 4 },
  toolbar: { display: "flex", alignItems: "center", gap: 4 },
  placeholder: {
    padding: 24,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: color.strokeDefault,
    color: color.textMuted,
    fontSize: text.smallSize,
  },
  meta: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
  list: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },
});
