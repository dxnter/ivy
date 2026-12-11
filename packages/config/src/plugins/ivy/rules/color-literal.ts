import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";
import { isModuleSpecifier } from "../text.ts";

/** A hex color, or a CSS color function such as `rgb(` or `oklch(`. */
const colorPattern =
  /(?:^|[\s(,"'])#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;

export const colorLiteral = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Colors come from Ivy's tokens, never from a hex value or a color function in a string.",
      url: docsUrl("ivy", "color-literal"),
    },
    messages: {
      colorLiteral:
        "Use a color token from @dxnter/ui/tokens.stylex, not a literal color.",
    },
    schema: [],
  },
  create(context) {
    function check(node: ESTree.Node, text: string) {
      if (colorPattern.test(text)) {
        context.report({ node, messageId: "colorLiteral" });
      }
    }

    return {
      Literal(node) {
        if (typeof node.value === "string" && !isModuleSpecifier(node)) {
          check(node, node.value);
        }
      },
      TemplateElement(node) {
        check(node, node.value.raw);
      },
    };
  },
});
