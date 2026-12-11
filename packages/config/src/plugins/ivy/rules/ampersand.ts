import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";
import { isLabelProperty, isSpokenAttribute } from "../text.ts";

/** An ampersand standing as a word: "Metrics & logs", not "Q&A" or "&nbsp;". */
const standalone = /(^|\s)&(?:amp;)?(?=\s|$)/g;

export const ampersand = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Visible text, accessible names and labels say “and”, not “&”.",
      url: docsUrl("ivy", "ampersand"),
    },
    fixable: "code",
    messages: {
      ampersand: "Write “and”, not “&”.",
    },
    schema: [],
  },
  create(context) {
    /** Reports `node` when the text inside its quotes uses "&" as a word. */
    function check(node: ESTree.Node) {
      const text = context.sourceCode.getText(node);
      const inner = /^[`'"]/.test(text) ? text.slice(1, -1) : text;
      if (!new RegExp(standalone.source).test(inner)) {
        return;
      }
      context.report({
        node,
        messageId: "ampersand",
        fix: (fixer) =>
          fixer.replaceText(node, text.replaceAll(standalone, "$1and")),
      });
    }

    /** The string node a spoken attribute or a label property holds. */
    function checkValue(value: ESTree.Node | null) {
      if (value === null) {
        return;
      }
      if (value.type === "JSXExpressionContainer") {
        checkValue(value.expression);
      } else if (value.type === "Literal" && typeof value.value === "string") {
        check(value);
      } else if (value.type === "TemplateLiteral") {
        for (const quasi of value.quasis) {
          check(quasi);
        }
      }
    }

    return {
      JSXText: check,
      JSXAttribute(node) {
        if (isSpokenAttribute(node)) {
          checkValue(node.value);
        }
      },
      Property(node) {
        if (isLabelProperty(node)) {
          checkValue(node.value);
        }
      },
    };
  },
});
