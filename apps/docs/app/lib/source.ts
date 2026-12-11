import { llms, loader } from "fumadocs-core/source";
import { defineDocs } from "fumadocs-mdx/macro";

const docs = defineDocs({
  dir: "content/docs",
  docs: {
    postprocess: { includeProcessedMarkdown: { output: "string" } },
  },
});

/** The pages' compiled MDX, loaded in the browser when a page needs it. */
export const docsClient = docs.client();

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
