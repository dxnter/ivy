import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";

/** Elements @dxnter/ui replaces, and the component that replaces each. */
const replacements = new Map([
  ["a", "Link"],
  ["button", "Button or Pressable"],
  ["details", "Disclosure"],
  ["dialog", "Dialog"],
  ["form", "Form"],
  ["hr", "Separator"],
  ["kbd", "Kbd"],
  ["progress", "Progress"],
  ["select", "Select"],
  ["table", "Table"],
  ["textarea", "Textarea"],
]);

/** An `<input>`'s replacement, by its `type`. */
const inputs = new Map([
  ["checkbox", "Checkbox"],
  ["file", "FileInput"],
  ["number", "NumberField"],
  ["radio", "Radio"],
  ["range", "Slider"],
  ["search", "SearchField"],
]);

/** The literal value of a JSX attribute, or null when it is computed. */
function attributeText(
  element: ESTree.JSXOpeningElement,
  name: string,
): string | null {
  for (const attribute of element.attributes) {
    if (
      attribute.type === "JSXAttribute" &&
      attribute.name.type === "JSXIdentifier" &&
      attribute.name.name === name &&
      attribute.value?.type === "Literal" &&
      typeof attribute.value.value === "string"
    ) {
      return attribute.value.value;
    }
  }
  return null;
}

export const noRawElement = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "An element @dxnter/ui has a component for is written as that component, which carries Ivy's styles, states and accessibility.",
      url: docsUrl("no-raw-element"),
    },
    messages: {
      raw: "Use {{component}} from @dxnter/ui rather than <{{element}}>.",
    },
    schema: [],
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (node.name.type !== "JSXIdentifier") {
          return;
        }
        const element = node.name.name;
        if (element === "input") {
          const type = attributeText(node, "type");
          if (type === "hidden") {
            return;
          }
          context.report({
            node,
            messageId: "raw",
            data: {
              element,
              component:
                (type === null ? undefined : inputs.get(type)) ?? "Input",
            },
          });
          return;
        }
        const component = replacements.get(element);
        if (component !== undefined) {
          context.report({
            node,
            messageId: "raw",
            data: { element, component },
          });
        }
      },
    };
  },
});
