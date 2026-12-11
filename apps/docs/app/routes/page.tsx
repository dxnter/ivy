import {
  Button,
  canAnimateNavigation,
  focusRing,
  Icon,
  PageHeader,
  useRenderLink,
} from "@dxnter/ui";
import { iconCheck, iconCopy, iconPencil } from "@dxnter/ui/icons";
import { media } from "@dxnter/ui/media.stylex";
import { version } from "@dxnter/ui/package.json";
import { color, font, radius, space, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { findNeighbour } from "fumadocs-core/page-tree";
import {
  use,
  useEffect,
  useState,
  useSyncExternalStore,
  ViewTransition,
} from "react";
import type { ReactNode } from "react";

import { DocsShell } from "../components/docs-shell.tsx";
import type { SearchEntry } from "../components/docs-shell.tsx";
import { mdxComponents } from "../components/mdx.tsx";
import { TableOfContents } from "../components/toc.tsx";
import { updatedOn } from "../lib/history.server.ts";
import { sidebarOf } from "../lib/navigation.ts";
import { docsClient, source } from "../lib/source.ts";
import type { Route } from "./+types/page.ts";

const repository = "https://github.com/dxnter/ivy/blob/main";
const editor = "https://github.com/dxnter/ivy/edit/main/apps/docs/content/docs";

// Pages whose source file is not named for the page.
const sourceFiles = new Map([
  ["components/month-picker", "packages/ui/src/month-calendar.tsx"],
  ["components/radio-group", "packages/ui/src/radio.tsx"],
  ["charts/formatting", "packages/charts/src/format.ts"],
  ["config/typescript", "packages/config/tsconfig.json"],
  [
    "config/require-suppression-reason",
    "packages/config/src/plugins/dxnter/rules/require-suppression-reason.ts",
  ],
]);

/** The package a page documents, and the file its subject is defined in. */
function packageOf(slugs: ReadonlyArray<string>) {
  const [folder, name] = slugs;
  const file =
    name === undefined ? null : (sourceFiles.get(`${folder}/${name}`) ?? null);
  if (folder === "components" && name !== undefined) {
    return {
      name: "@dxnter/ui",
      source: file ?? `packages/ui/src/${name}.tsx`,
    };
  }
  if (folder === "charts") {
    return {
      name: "@dxnter/charts",
      source:
        name === undefined ? null : (file ?? `packages/charts/src/${name}.tsx`),
    };
  }
  if (folder === "config") {
    return {
      name: "@dxnter/config",
      source:
        name === undefined
          ? null
          : (file ?? `packages/config/src/plugins/ivy/rules/${name}.ts`),
    };
  }
  return null;
}

export function loader({ params }: Route.LoaderArgs) {
  const slugs = (params["*"] ?? "").split("/").filter((slug) => slug !== "");
  const page = source.getPage(slugs);
  if (page === undefined) {
    // oxlint-disable-next-line typescript/only-throw-error -- React Router renders a thrown Response as the route's error response.
    throw new Response("Not found", { status: 404 });
  }
  const tree = source.getPageTree();
  const { previous, next } = findNeighbour(tree, page.url);
  const link = (item: typeof previous) =>
    item === undefined
      ? null
      : {
          title: typeof item.name === "string" ? item.name : "",
          href: item.url,
        };
  const nav = sidebarOf(tree, page.url);
  const sectionOf = new Map(
    nav.flatMap((section) =>
      section.items.map((entry) => [entry.href, section.label ?? ""]),
    ),
  );
  const search: Array<SearchEntry> = source.getPages().map((entry) => ({
    title: entry.data.title,
    description: entry.data.description ?? null,
    href: entry.url,
    section: sectionOf.get(entry.url) ?? "",
  }));
  return {
    path: page.path,
    title: page.data.title,
    description: page.data.description ?? null,
    markdownUrl: `/llms.mdx${page.url === "/" ? "/index" : page.url}.md`,
    package: packageOf(page.slugs),
    nav,
    previous: link(previous),
    next: link(next),
    search,
    version,
    edit: `${editor}/${page.path}`,
    updated: updatedOn(page.path),
  };
}

/** `2026-12-11` as "December 11, 2026", the same at build and in the browser. */
const longDate = (date: string) =>
  new Intl.DateTimeFormat("en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));

const siteUrl = "https://ivy.foster.sh";

export function meta({ loaderData, location }: Route.MetaArgs) {
  const path = location.pathname.replace(/\/+$/, "");
  // The page's social image, drawn at build time by routes/og.tsx.
  const image = `${siteUrl}/og${path === "" ? "/index" : path}.png`;
  const description =
    loaderData.description === null
      ? []
      : [
          { name: "description", content: loaderData.description },
          { property: "og:description", content: loaderData.description },
          { name: "twitter:description", content: loaderData.description },
        ];
  return [
    { title: `${loaderData.title} · Ivy` },
    ...description,
    { property: "og:site_name", content: "Ivy" },
    { property: "og:type", content: "website" },
    { property: "og:title", content: loaderData.title },
    { property: "og:url", content: `${siteUrl}${path === "" ? "/" : path}` },
    { property: "og:image", content: image },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: loaderData.title },
    { name: "twitter:image", content: image },
  ];
}

/** The page's content and, beside it, its headings. */
function Document({
  path,
  markdownUrl,
  children,
}: {
  path: string;
  markdownUrl: string;
  children: ReactNode;
}) {
  const page = docsClient.getPage(path);
  if (page === undefined) {
    throw new Error(`No page at ${path}`);
  }
  const { toc } = use(page.load());
  const Content = page.body;
  return (
    <div {...stylex.props(s.columns)}>
      <article {...stylex.props(s.article)}>
        {children}
        <Content components={mdxComponents} />
      </article>
      <aside {...stylex.props(s.rail)}>
        <TableOfContents toc={toc} markdownUrl={markdownUrl} />
      </aside>
    </div>
  );
}

function CopyMarkdown({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <Button
      size="sm"
      icon={copied ? iconCheck : iconCopy}
      onClick={() => {
        void fetch(url)
          .then((response) => response.text())
          .then((markdown) => navigator.clipboard.writeText(markdown))
          .then(() => setCopied(true));
      }}
    >
      {copied ? "Copied" : "Copy Markdown"}
    </Button>
  );
}

const noChange = () => () => undefined;

/**
 * Fades the old page's content out and the new one's in as the reader moves
 * between pages, while the shell around it stays put. Nothing moves under
 * reduced motion, or as the page itself changes in place.
 */
function PageFade({ path, children }: { path: string; children: ReactNode }) {
  const animate = useSyncExternalStore(
    noChange,
    canAnimateNavigation,
    () => false,
  );
  const fade = animate ? "auto" : "none";
  return (
    <ViewTransition key={path} enter={fade} exit={fade} default="none">
      {children}
    </ViewTransition>
  );
}

export default function Page({ loaderData }: Route.ComponentProps) {
  const { path, title, description, markdownUrl, nav, previous, next, search } =
    loaderData;
  return (
    <DocsShell nav={nav} search={search} version={loaderData.version}>
      <PageFade path={path}>
        <Document path={path} markdownUrl={markdownUrl}>
          <PageHeader
            title={title}
            description={description}
            actions={<CopyMarkdown url={markdownUrl} />}
          />
          {loaderData.package !== null && (
            <p {...stylex.props(s.facts)}>
              <span>
                Package{" "}
                <code {...stylex.props(s.mono)}>{loaderData.package.name}</code>
              </span>
              {loaderData.package.source !== null && (
                <a
                  href={`${repository}/${loaderData.package.source}`}
                  {...stylex.props(s.factLink, focusRing)}
                >
                  Source
                </a>
              )}
            </p>
          )}
        </Document>
      </PageFade>
      <PageFade path={path}>
        <footer {...stylex.props(s.footer)}>
          <div {...stylex.props(s.pageFacts)}>
            <a
              href={loaderData.edit}
              {...stylex.props(s.factLink, s.edit, focusRing)}
            >
              <Icon icon={iconPencil} size="sm" />
              Edit this page
            </a>
            {loaderData.updated !== null && (
              <span>
                Last updated{" "}
                <time dateTime={loaderData.updated}>
                  {longDate(loaderData.updated)}
                </time>
              </span>
            )}
          </div>
          <div {...stylex.props(s.pager)}>
            {previous !== null && (
              <PagerLink
                href={previous.href}
                label="Previous"
                title={previous.title}
              />
            )}
            {next !== null && (
              <PagerLink
                href={next.href}
                label="Next"
                title={next.title}
                next
              />
            )}
          </div>
        </footer>
      </PageFade>
    </DocsShell>
  );
}

/**
 * A link to the page before or after this one in the sidebar's order. The
 * title wraps, since a rule's name can be wider than a phone.
 */
function PagerLink({
  href,
  label,
  title,
  next = false,
}: {
  href: string;
  label: string;
  title: string;
  next?: boolean;
}) {
  const renderLink = useRenderLink();
  return renderLink({
    href,
    ...stylex.props(s.pagerLink, next && s.pagerNext, focusRing),
    children: (
      <>
        <span {...stylex.props(s.pagerLabel)}>{label}</span>
        <span {...stylex.props(s.pagerTitle)}>
          {next ? `${title} →` : `← ${title}`}
        </span>
      </>
    ),
  });
}

const wide = "@media (min-width: 1180px)";
const narrow = "@media (max-width: 720px)";

const s = stylex.create({
  columns: {
    display: "grid",
    gridTemplateColumns: {
      default: "minmax(0, 1fr)",
      [wide]: "minmax(0, 46rem) 13rem",
    },
    gap: space[12],
    paddingBlockStart: { default: space[8], [narrow]: space[6] },
    paddingInline: { default: space[8], [narrow]: space[4] },
  },
  article: { minWidth: 0 },
  rail: { display: { default: "none", [wide]: "block" } },
  facts: {
    display: "flex",
    flexWrap: "wrap",
    gap: space[6],
    marginBlock: `${space[4]} 0`,
    paddingBlock: space[3],
    borderBlockWidth: 1,
    borderBlockStyle: "solid",
    borderBlockColor: color.strokeSubtle,
    fontSize: text.smallSize,
    color: color.textSecondary,
  },
  mono: { fontFamily: font.mono, color: color.textPrimary },
  factLink: {
    color: {
      default: color.textSecondary,
      ":hover": { default: null, [media.hover]: color.textPrimary },
    },
    textDecorationLine: "underline",
    textUnderlineOffset: "0.2em",
    borderRadius: 2,
  },
  footer: {
    display: "flex",
    flexDirection: "column",
    gap: space[6],
    maxWidth: { default: "none", [wide]: "46rem" },
    marginBlockStart: space[12],
    marginInline: { default: space[8], [narrow]: space[4] },
    marginBlockEnd: space[12],
    paddingBlockStart: space[6],
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.strokeSubtle,
  },
  pageFacts: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: space[3],
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
  },
  edit: {
    display: "inline-flex",
    alignItems: "center",
    gap: space[2],
    textDecorationLine: {
      default: "none",
      ":hover": { default: null, [media.hover]: "underline" },
    },
  },
  pager: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(2, minmax(0, 1fr))",
      [narrow]: "minmax(0, 1fr)",
    },
    gap: space[3],
  },
  pagerLink: {
    display: "flex",
    flexDirection: "column",
    gap: space[1],
    minWidth: 0,
    paddingBlock: space[3],
    paddingInline: space[4],
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: {
      default: color.strokeSubtle,
      ":hover": { default: null, [media.hover]: color.strokeStrong },
    },
    borderRadius: radius.card,
    textDecorationLine: "none",
    color: color.textPrimary,
  },
  pagerNext: { gridColumn: { default: 2, [narrow]: 1 }, textAlign: "end" },
  pagerLabel: { fontSize: text.smallSize, color: color.textMuted },
  pagerTitle: { fontWeight: 600, overflowWrap: "anywhere" },
});
