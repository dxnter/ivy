import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";
import { keyName } from "../text.ts";

const transitionKeys = new Set(["transition", "transitionProperty"]);

/** Stands in for a template's `${…}`, whose value the rule cannot see. */
const unknown = "\u0000";

/**
 * The text of a string, or of a template with each `${…}` as `unknown`.
 * Null for anything else.
 */
function valueText(node: ESTree.Node): string | null {
  if (node.type === "Literal" && typeof node.value === "string") {
    return node.value;
  }
  if (node.type === "TemplateLiteral") {
    return node.quasis
      .map((quasi) => quasi.value.cooked ?? quasi.value.raw)
      .join(unknown);
  }
  return null;
}

/**
 * The entries of a comma-separated CSS list, keeping the commas inside a
 * function such as `cubic-bezier(0.2, 0, 0, 1)` within their entry.
 */
function listEntries(value: string): Array<string> {
  const entries: Array<string> = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < value.length; index++) {
    const char = value[index];
    if (char === "(") {
      depth++;
    } else if (char === ")") {
      depth = Math.max(0, depth - 1);
    } else if (char === "," && depth === 0) {
      entries.push(value.slice(start, index));
      start = index + 1;
    }
  }
  entries.push(value.slice(start));
  return entries;
}

export const transitionAll = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "A transition names the properties it animates, so nothing else moves by accident.",
      url: docsUrl("transition-all"),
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
        const value = valueText(node.value);
        if (
          value !== null &&
          listEntries(value).some((entry) => /^\s*all\b/.test(entry))
        ) {
          context.report({ node, messageId: "transitionAll" });
        }
      },
    };
  },
});
