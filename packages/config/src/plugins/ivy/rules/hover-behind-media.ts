import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";
import { keyName } from "../text.ts";

/** A `:hover` key: `":hover"`, or a condition on it such as `stylex.when.ancestor(":hover")`. */
function isHoverKey(property: ESTree.Node): boolean {
  if (property.type !== "Property") {
    return false;
  }
  if (keyName(property) === ":hover") {
    return true;
  }
  const { key } = property;
  return (
    property.computed &&
    key.type === "CallExpression" &&
    key.arguments.some(
      (argument) => argument.type === "Literal" && argument.value === ":hover",
    )
  );
}

/** A `[media.hover]` key, whatever the media constants were imported as. */
function isHoverMediaKey(property: ESTree.Node): boolean {
  if (property.type !== "Property" || !property.computed) {
    return false;
  }
  const { key } = property;
  return (
    key.type === "MemberExpression" &&
    !key.computed &&
    key.property.type === "Identifier" &&
    key.property.name === "hover"
  );
}

/** Whether a style object puts a `[media.hover]` condition anywhere inside it. */
function guardsHover(node: ESTree.ObjectExpression): boolean {
  return node.properties.some(
    (property) =>
      isHoverMediaKey(property) ||
      (property.type === "Property" &&
        property.value.type === "ObjectExpression" &&
        guardsHover(property.value)),
  );
}

export const hoverBehindMedia = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "A hover style sits behind `media.hover`, so a phone, which fakes hover on the element last tapped, never shows it.",
      url: docsUrl("ivy", "hover-behind-media"),
    },
    messages: {
      object:
        'Put the hover style behind media.hover: ":hover": { default: null, [media.hover]: … }.',
      value:
        "Put the hover style behind media.hover from @dxnter/ui/media.stylex, or repeat its default to cancel a hover.",
    },
    schema: [],
  },
  create(context) {
    return {
      Property(node) {
        if (node.parent.type !== "ObjectExpression" || !isHoverKey(node)) {
          return;
        }
        const { value } = node;

        if (value.type === "ObjectExpression") {
          if (!guardsHover(value)) {
            context.report({ node, messageId: "object" });
          }
          return;
        }

        const styles = node.parent;
        if (isHoverMediaKey(styles.parent)) {
          return;
        }
        const fallback = styles.properties.find(
          (property) => keyName(property) === "default",
        );
        const text = context.sourceCode.getText(value);
        if (
          fallback?.type === "Property" &&
          context.sourceCode.getText(fallback.value) === text
        ) {
          return;
        }
        context.report({ node, messageId: "value" });
      },
    };
  },
});
