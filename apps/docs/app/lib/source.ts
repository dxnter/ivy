import { defineDocs } from "fumadocs-mdx/macro";

// The pages as the browser needs them. What only the prerender reads is in
// source.server.ts, so that Fumadocs' loader, and the server renderer it
// imports, stay out of the browser's build.

export const docs = defineDocs({
  dir: "content/docs",
  docs: {
    postprocess: { includeProcessedMarkdown: { output: "string" } },
  },
});

/** The pages' compiled MDX, loaded in the browser when a page needs it. */
export const docsClient = docs.client();
