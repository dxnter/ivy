import { llms, loader } from "fumadocs-core/source";

import type { SearchEntry } from "../components/search-palette.tsx";
import { sidebarOf } from "./navigation.ts";
import { docs } from "./source.ts";

export const source = loader({
  source: docs.toFumadocsSource(),
  baseUrl: "/",
});

/**
 * Every page as Markdown for agents: `/llms.txt` lists them,
 * `/llms-full.txt` holds them all, and each page's `.md` is under
 * `/llms.mdx`.
 */
export const docsLlms = llms(source, {
  renderPage: async (page) =>
    `# ${page.data.title} (${page.url})\n\n${await page.data.getText("processed")}`,
  renderUrl: (item) =>
    /^\/.*\.(?:md|txt)$/.test(item.url) ? `/llms.mdx${item.url}` : item.url,
});

let index: Promise<{ body: string; href: string }> | undefined;

/**
 * The index search reads, one entry per page. It is written once, by
 * `buildEnd` in react-router.config.ts, to a file of its own rather than into
 * every page, and the palette fetches it the first time it is wanted. The
 * file is named for its content, so it is cached as long as the scripts are.
 */
export function searchIndex(): Promise<{ body: string; href: string }> {
  index ??= (async () => {
    const sectionOf = new Map(
      sidebarOf(source.getPageTree(), "").flatMap((section) =>
        section.items.map((entry) => [entry.href, section.label ?? ""]),
      ),
    );
    const entries: Array<SearchEntry> = source.getPages().map((entry) => ({
      title: entry.data.title,
      description: entry.data.description ?? null,
      href: entry.url,
      section: sectionOf.get(entry.url) ?? "",
    }));
    const body = JSON.stringify(entries);
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(body),
    );
    const hash = Buffer.from(digest).toString("base64url").slice(0, 8);
    return { body, href: `/assets/search-${hash}.json` };
  })();
  return index;
}
