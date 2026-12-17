import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";

/**
 * Components that sit beside a Button's label without being a part of their
 * own: a count, or the keys that press it.
 */
const adornments = new Set(["Badge", "Kbd", "ShortcutKeys"]);

export const buttonLabel = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "A Button holds one label: text, with an icon through `icon`. Content of several parts is a Pressable, which lets its parts shrink and clip inside its edge.",
      url: docsUrl("button-label"),
    },
    messages: {
      parts:
        "This Button holds {{count}} parts, but a Button lays out one label on one line and never shrinks, so the parts can run past its edge. Use Pressable from @dxnter/ui and lay the parts out with its xstyle; pass an icon through Button's icon prop.",
    },
    schema: [],
  },
  create(context) {
    // What each name imported from @dxnter/ui is called in this file.
    const imported = new Map<string, string>();

    /**
     * Whether a child is a part of its own: an element that holds content.
     * A self-closing mark, such as a logo or a trailing icon, sits in the
     * label's line, and so does an adornment.
     */
    const isPart = (child: ESTree.JSXChild): boolean => {
      if (child.type === "JSXFragment") {
        return true;
      }
      if (child.type !== "JSXElement" || child.openingElement.selfClosing) {
        return false;
      }
      const { name } = child.openingElement;
      return !(
        name.type === "JSXIdentifier" &&
        adornments.has(imported.get(name.name) ?? "")
      );
    };

    return {
      ImportDeclaration(node) {
        if (node.source.value !== "@dxnter/ui") {
          return;
        }
        for (const specifier of node.specifiers) {
          if (
            specifier.type === "ImportSpecifier" &&
            specifier.imported.type === "Identifier"
          ) {
            imported.set(specifier.local.name, specifier.imported.name);
          }
        }
      },
      JSXElement(node) {
        const { name } = node.openingElement;
        if (
          name.type !== "JSXIdentifier" ||
          imported.get(name.name) !== "Button"
        ) {
          return;
        }
        const count = node.children.filter(isPart).length;
        if (count >= 2) {
          context.report({
            node: node.openingElement,
            messageId: "parts",
            data: { count: String(count) },
          });
        }
      },
    };
  },
});
