import { defineRule } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";
import { binding, member } from "../../syntax.ts";

export const noDirectViewTransition = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "Route page changes through Ivy’s startNavigation.",
      url: docsUrl("no-direct-view-transition"),
    },
    messages: {
      navigation:
        "Use startNavigation from @dxnter/ui so page changes respect reduced motion and interrupted transitions.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const { callee } = node;
        if (callee.type !== "MemberExpression") {
          return;
        }
        const method = member(callee);
        const target =
          method === "bind" || method === "call" || method === "apply"
            ? callee.object
            : callee;
        if (
          target.type !== "MemberExpression" ||
          member(target) !== "startViewTransition"
        ) {
          return;
        }
        const owner = target.object;
        if (
          (owner.type === "Identifier" &&
            owner.name === "document" &&
            !binding(context, owner)) ||
          (owner.type === "MemberExpression" &&
            member(owner) === "document" &&
            owner.object.type === "Identifier" &&
            ["window", "globalThis"].includes(owner.object.name) &&
            !binding(context, owner.object))
        ) {
          context.report({ node: target, messageId: "navigation" });
        }
      },
    };
  },
});
