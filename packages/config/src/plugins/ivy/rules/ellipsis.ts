import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";
import { isModuleSpecifier } from "../text.ts";

// Three periods, unless they start spread or rest syntax (`...rows`,
// `...[a]`, `...{ a }`, `...(a)`), which a string holding code keeps.
const threePeriods = /\.\.\.(?![\w[({]|\$(?!\{))/g;

export const ellipsis = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description: "An ellipsis is one character, not three periods.",
      url: docsUrl("ellipsis"),
    },
    fixable: "code",
    messages: {
      ellipsis: "Write … (U+2026), not three periods.",
    },
    schema: [],
  },
  create(context) {
    function check(node: ESTree.Node) {
      const text = context.sourceCode.getText(node);
      if (!new RegExp(threePeriods.source).test(text)) {
        return;
      }
      context.report({
        node,
        messageId: "ellipsis",
        fix: (fixer) =>
          fixer.replaceText(node, text.replaceAll(threePeriods, "…")),
      });
    }

    return {
      JSXText: check,
      TemplateElement: check,
      Literal(node) {
        if (typeof node.value === "string" && !isModuleSpecifier(node)) {
          check(node);
        }
      },
    };
  },
});
