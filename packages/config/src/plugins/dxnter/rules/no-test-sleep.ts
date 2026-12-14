import { defineRule } from "@oxlint/plugins";
import type { Context, ESTree } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";
import { binding, member } from "../../syntax.ts";

function promiseTimer(context: Context, callee: ESTree.Node) {
  const id =
    callee.type === "MemberExpression" && member(callee) === "setTimeout"
      ? callee.object
      : callee;
  if (id.type !== "Identifier") {
    return false;
  }
  const definition = binding(context, id)?.defs[0];
  if (
    definition?.parent?.type !== "ImportDeclaration" ||
    !["node:timers/promises", "timers/promises"].includes(
      definition.parent.source.value,
    )
  ) {
    return false;
  }
  const { node } = definition;
  return id === callee
    ? node.type === "ImportSpecifier" &&
        node.imported.type === "Identifier" &&
        node.imported.name === "setTimeout"
    : node.type === "ImportNamespaceSpecifier" ||
        node.type === "ImportDefaultSpecifier";
}

export const noTestSleep = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Wait for an observable result or advance a controlled clock in tests.",
      url: docsUrl("no-test-sleep"),
    },
    messages: {
      sleep: "Wait for the expected state or advance the test clock.",
    },
    schema: [
      {
        type: "object",
        properties: { timers: { type: "boolean" } },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const options = context.options[0];
    const timers =
      !options ||
      typeof options !== "object" ||
      Array.isArray(options) ||
      options.timers !== false;
    return {
      CallExpression(node) {
        const { callee } = node;
        if (
          (callee.type === "MemberExpression" &&
            member(callee) === "waitForTimeout" &&
            node.arguments.length === 1) ||
          (timers && promiseTimer(context, callee))
        ) {
          context.report({ node, messageId: "sleep" });
        }
      },
      NewExpression(node) {
        const executor = node.arguments[0];
        if (
          !timers ||
          node.callee.type !== "Identifier" ||
          node.callee.name !== "Promise" ||
          (executor?.type !== "ArrowFunctionExpression" &&
            executor?.type !== "FunctionExpression") ||
          binding(context, node.callee)
        ) {
          return;
        }
        const done = executor.params[0];
        const first =
          executor.body?.type === "BlockStatement"
            ? executor.body.body[0]
            : executor.body;
        const call =
          first?.type === "ExpressionStatement" ? first.expression : first;
        if (
          done?.type === "Identifier" &&
          call?.type === "CallExpression" &&
          call.callee.type === "Identifier" &&
          call.callee.name === "setTimeout" &&
          call.arguments[0]?.type === "Identifier" &&
          call.arguments[0].name === done.name &&
          !binding(context, call.callee)
        ) {
          context.report({ node, messageId: "sleep" });
        }
      },
    };
  },
});
