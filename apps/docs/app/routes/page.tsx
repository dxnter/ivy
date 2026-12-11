import { AppShell, PageHeader } from "@dxnter/ui";
import { space } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { use } from "react";

import { mdxComponents } from "../components/mdx.tsx";
import { sidebarOf } from "../lib/navigation.ts";
import { docsClient, source } from "../lib/source.ts";
import type { Route } from "./+types/page.ts";

export function loader({ params }: Route.LoaderArgs) {
  const slugs = (params["*"] ?? "").split("/").filter((slug) => slug !== "");
  const page = source.getPage(slugs);
  if (page === undefined) {
    // oxlint-disable-next-line typescript/only-throw-error -- React Router renders a thrown Response as the route's error response.
    throw new Response("Not found", { status: 404 });
  }
  return {
    path: page.path,
    title: page.data.title,
    description: page.data.description ?? null,
    markdownUrl: `/llms.mdx${page.url === "/" ? "/index" : page.url}.md`,
    nav: sidebarOf(source.getPageTree(), page.url),
  };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return [
    { title: `${loaderData.title} · Ivy` },
    ...(loaderData.description === null
      ? []
      : [{ name: "description", content: loaderData.description }]),
  ];
}

function Body({ path }: { path: string }) {
  const page = docsClient.getPage(path);
  if (page === undefined) {
    throw new Error(`No page at ${path}`);
  }
  use(page.load());
  const Content = page.body;
  return <Content components={mdxComponents} />;
}

export default function Page({ loaderData }: Route.ComponentProps) {
  const { path, title, description, markdownUrl, nav } = loaderData;
  return (
    <AppShell
      brand={{
        mark: <img src="/mark.svg" alt="" width={24} height={24} />,
        name: "Ivy",
      }}
      nav={nav}
      layout="sidebar"
      navLabel="Documentation"
    >
      <article {...stylex.props(s.article)}>
        <PageHeader
          title={title}
          description={description}
          actions={<a href={markdownUrl}>Markdown</a>}
        />
        <Body path={path} />
      </article>
    </AppShell>
  );
}

const s = stylex.create({
  article: {
    maxWidth: "46rem",
    paddingBlock: space[8],
    paddingInline: space[6],
  },
});
