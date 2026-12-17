import { defineRule } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";

/** Ivy's entry points, which a bundler loads one export at a time. */
const entries = new Set(["@dxnter/ui", "@dxnter/charts"]);

export const noExportAll = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Re-export the parts of Ivy an app uses by name, so the bundle keeps only their styles.",
      url: docsUrl("no-export-all"),
    },
    messages: {
      all: "`export *` from {{source}} makes the bundler load every module of it, with every component's styles, where the app imports one. Re-export the components by name, or import them from {{source}} where they are used.",
    },
    schema: [],
  },
  create(context) {
    return {
      ExportAllDeclaration(node) {
        const source = node.source.value;
        if (entries.has(source)) {
          context.report({ node, messageId: "all", data: { source } });
        }
      },
    };
  },
});
