import { defineRule } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";
import { keyName, leadingText } from "../text.ts";

const transitionKeys = new Set(["transition", "transitionProperty"]);

export const transitionAll = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "A transition names the properties it animates, so nothing else moves by accident.",
      url: docsUrl("ivy", "transition-all"),
    },
    messages: {
      transitionAll: "Name the properties to animate, not “all”.",
    },
    schema: [],
  },
  create(context) {
    return {
      Property(node) {
        const key = keyName(node);
        if (key === null || !transitionKeys.has(key)) {
          return;
        }
        const value = leadingText(node.value);
        if (value !== null && /^\s*all\b/.test(value)) {
          context.report({ node, messageId: "transitionAll" });
        }
      },
    };
  },
});
