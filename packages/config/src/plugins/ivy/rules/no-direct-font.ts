import { defineRule } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";

/** A package that adds `@font-face` rules to the page when imported. */
const facePackage = /^@fontsource(?:-variable)?\//u;

export const noDirectFont = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "Load the interface faces through @dxnter/ui/fonts.",
      url: docsUrl("no-direct-font"),
    },
    messages: {
      font: "Import @dxnter/ui/fonts instead. It pairs each face with a fallback of the same size, so text does not move when the face arrives.",
    },
    schema: [],
  },
  create(context) {
    return {
      ImportDeclaration(node) {
        const source = node.source.value;
        // Only an import for its side effect adds a face to the page; a
        // file imported for its URL or bytes, as an image renderer reads
        // one, does not.
        if (node.specifiers.length === 0 && facePackage.test(source)) {
          context.report({ node: node.source, messageId: "font" });
        }
      },
    };
  },
});
