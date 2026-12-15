import { AppShell, IconTile, TableOfContents } from "@dxnter/ui";
import type { TableOfContentsItem } from "@dxnter/ui";
import { iconBookOpen, iconCompass, iconHouse } from "@dxnter/ui/icons";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useRef } from "react";

// TableOfContents's examples live here, not in its page: the article and
// the column beside it are laid out with StyleX, which compiles TypeScript
// modules and not MDX.

interface Section {
  id: string;
  title: string;
  level: 2 | 3;
  body: string;
}

const sections: ReadonlyArray<Section> = [
  {
    id: "before-you-start",
    title: "Before you start",
    level: 2,
    body: "You need an owner's role in the workspace and the email addresses of the people you are inviting. Setting up takes about ten minutes.",
  },
  {
    id: "invite-your-team",
    title: "Invite your team",
    level: 2,
    body: "Open Members and choose Invite. Each person gets an email with a link that stays valid for seven days.",
  },
  {
    id: "roles",
    title: "Roles",
    level: 3,
    body: "Owners manage billing and members. Editors change projects. Viewers read everything and change nothing.",
  },
  {
    id: "pending-invitations",
    title: "Pending invitations",
    level: 3,
    body: "An invitation nobody has accepted shows as Invited. Send it again, or cancel it to free the seat.",
  },
  {
    id: "connect-a-calendar",
    title: "Connect a calendar",
    level: 2,
    body: "Project deadlines appear in a connected calendar within a few minutes. Each person connects their own.",
  },
  {
    id: "billing",
    title: "Billing",
    level: 2,
    body: "The workspace is billed monthly for each member with an editor's role. Viewers are free.",
  },
  {
    id: "invoices",
    title: "Invoices",
    level: 3,
    body: "Invoices arrive on the first of the month, such as invoice #1042 for $86.40, and stay under Billing for two years.",
  },
  {
    id: "leaving-a-workspace",
    title: "Leaving a workspace",
    level: 2,
    body: "A member can leave at any time. An owner hands the role to someone else first, so the workspace always has one.",
  },
];

/**
 * A help article with its headings in a column beside it. With `phone` it
 * sits in an app's shell at a phone's width, where the column folds into a
 * disclosure above the article. Each instance prefixes its heading ids, so
 * two on one page do not share them.
 */
export function HelpArticle({
  prefix,
  phone = false,
  from = "items",
}: {
  prefix: string;
  phone?: boolean;
  from?: "items" | "container";
}) {
  const article = useRef<HTMLElement>(null);
  const items: Array<TableOfContentsItem> = sections.map((section) => ({
    id: `${prefix}-${section.id}`,
    label: section.title,
    level: section.level,
  }));
  const page = (
    <div {...stylex.props(s.scroller)}>
      <div {...stylex.props(s.columns)}>
        <div {...stylex.props(s.rail)}>
          {from === "items" ? (
            <TableOfContents items={items} />
          ) : (
            <TableOfContents container={article} />
          )}
        </div>
        <article ref={article} {...stylex.props(s.article)}>
          <h1 {...stylex.props(s.title)}>Setting up a workspace</h1>
          {sections.map((section) => {
            const Heading = section.level === 2 ? "h2" : "h3";
            return (
              <section key={section.id} {...stylex.props(s.section)}>
                <Heading
                  id={`${prefix}-${section.id}`}
                  {...stylex.props(
                    section.level === 2 ? s.heading : s.subheading,
                  )}
                >
                  {section.title}
                </Heading>
                <p {...stylex.props(s.body)}>{section.body}</p>
              </section>
            );
          })}
        </article>
      </div>
    </div>
  );
  if (!phone) {
    return <div {...stylex.props(s.frame)}>{page}</div>;
  }
  return (
    <div {...stylex.props(s.frame, s.phone)}>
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
          { label: "Home", href: "/home", icon: iconHouse },
          { label: "Help", href: "/help", icon: iconBookOpen, current: true },
        ]}
      >
        {page}
      </AppShell>
    </div>
  );
}

// The page's layout follows the same width the table of contents does: the
// window's, or an AppShell's own.
const narrowWindow = "@media (max-width: 639px)";
const narrowShell = "@container ivy-shell (max-width: 639px)";

const s = stylex.create({
  frame: {
    width: "100%",
    overflow: "hidden",
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
  },
  phone: { maxWidth: 390, marginInline: "auto" },
  // The article scrolls inside the shell, as a page does in an app.
  scroller: { height: 420, overflowY: "auto" },
  columns: {
    display: "grid",
    gridTemplateColumns: {
      default: "minmax(0, 1fr) 12rem",
      [narrowWindow]: "minmax(0, 1fr)",
      [narrowShell]: "minmax(0, 1fr)",
    },
    gridTemplateAreas: {
      default: '"article rail"',
      [narrowWindow]: '"rail" "article"',
      [narrowShell]: '"rail" "article"',
    },
    gap: { default: 32, [narrowWindow]: 16, [narrowShell]: 16 },
    padding: { default: 24, [narrowWindow]: 16, [narrowShell]: 16 },
  },
  // Beside the article it stays in view as the article scrolls.
  rail: {
    gridArea: "rail",
    alignSelf: "start",
    position: {
      default: "sticky",
      [narrowWindow]: "static",
      [narrowShell]: "static",
    },
    insetBlockStart: 0,
  },
  article: {
    gridArea: "article",
    display: "flex",
    flexDirection: "column",
    gap: 24,
    // Room under the last section, so its heading can reach the top.
    paddingBlockEnd: 240,
  },
  title: {
    margin: 0,
    fontSize: text.headingSize,
    lineHeight: text.headingLeading,
    fontWeight: 600,
  },
  section: { display: "flex", flexDirection: "column", gap: 8 },
  heading: {
    margin: 0,
    fontSize: text.titleSize,
    lineHeight: text.titleLeading,
    fontWeight: 600,
    scrollMarginTop: 16,
  },
  subheading: {
    margin: 0,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    fontWeight: 600,
    scrollMarginTop: 16,
  },
  body: {
    margin: 0,
    maxWidth: "60ch",
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    color: color.textSecondary,
  },
});
