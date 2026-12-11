import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";
import { isModuleSpecifier } from "../text.ts";

const unableOrCannot = /^\s*(?:Unable to|Cannot)\b/;
const failedTo = /^\s*Failed to\b/;

/**
 * The past participles of the irregular verbs a failure names, which do not
 * end in "-ed". A prefix such as "re" or "un" makes another: "rewritten",
 * "unset". An adjective after "could not be", as in "could not be more
 * different", is not on the list.
 */
const irregularParticiples = [
  "begun",
  "bought",
  "bound",
  "broken",
  "brought",
  "built",
  "caught",
  "chosen",
  "cut",
  "dealt",
  "done",
  "drawn",
  "found",
  "frozen",
  "given",
  "got",
  "gotten",
  "held",
  "hidden",
  "kept",
  "known",
  "laid",
  "left",
  "lost",
  "made",
  "met",
  "paid",
  "put",
  "read",
  "run",
  "said",
  "seen",
  "sent",
  "set",
  "shown",
  "shut",
  "sold",
  "spent",
  "split",
  "taken",
  "taught",
  "thrown",
  "told",
  "torn",
  "understood",
  "won",
  "written",
];
const passive = new RegExp(
  `\\bcould not be (?:\\w+ed|(?:re|un|over|with|mis)?(?:${irregularParticiples.join("|")}))\\b`,
  "i",
);
const failedTitle = /^\s*[A-Z][^.!?]*\sfailed[.!]?\s*$/;

export const couldNot = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "A failure starts with “Could not” and names the action: “Could not load the table”.",
      url: docsUrl("could-not"),
    },
    messages: {
      unableOrCannot:
        "Start a failure with “Could not”, not “Unable to” or “Cannot”.",
      failedTo: "Start a failure with “Could not”, not “Failed to”.",
      passive:
        "Name the action: “Could not load …”, not “… could not be loaded”.",
      failedTitle:
        "Write a failure as “Could not …”, not a title ending in “failed”.",
    },
    schema: [],
  },
  create(context) {
    function check(node: ESTree.Node, text: string, whole: boolean) {
      if (unableOrCannot.test(text)) {
        context.report({ node, messageId: "unableOrCannot" });
      } else if (failedTo.test(text)) {
        context.report({ node, messageId: "failedTo" });
      } else if (passive.test(text)) {
        context.report({ node, messageId: "passive" });
      } else if (whole && failedTitle.test(text)) {
        context.report({ node, messageId: "failedTitle" });
      }
    }

    return {
      JSXText(node) {
        check(node, node.value, true);
      },
      Literal(node) {
        if (typeof node.value === "string" && !isModuleSpecifier(node)) {
          check(node, node.value, true);
        }
      },
      TemplateLiteral(node) {
        const [first] = node.quasis;
        if (first !== undefined) {
          check(node, first.value.cooked ?? first.value.raw, false);
        }
      },
    };
  },
});
