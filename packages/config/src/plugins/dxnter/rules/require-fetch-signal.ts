import { defineRule } from "@oxlint/plugins";
import type { Context, ESTree } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";
import { binding, literal, member } from "../../syntax.ts";

// Follow one local const. An opaque RequestInit may already pass a signal.
function initializer(context: Context, node: ESTree.Node) {
  if (node.type === "Identifier") {
    const definition = binding(context, node)?.defs[0];
    if (
      definition?.node.type === "VariableDeclarator" &&
      definition.node.id.type === "Identifier" &&
      definition.parent?.type === "VariableDeclaration" &&
      definition.parent.kind === "const"
    ) {
      return definition.node.init ?? node;
    }
  }
  return node;
}

function signal(context: Context, init: ESTree.Node | undefined) {
  if (!init) {
    return "absent";
  }
  const value = initializer(context, init);
  if (value.type !== "ObjectExpression") {
    return "unknown";
  }
  for (const property of value.properties.toReversed()) {
    if (property.type === "SpreadElement") {
      return "unknown";
    }
    const { key } = property;
    if (
      (!property.computed && key.type === "Identifier"
        ? key.name
        : literal(key)) === "signal"
    ) {
      const expression = property.value;
      return (expression.type === "Literal" && expression.value === null) ||
        (expression.type === "Identifier" && expression.name === "undefined")
        ? "cleared"
        : "present";
    }
  }
  return "absent";
}

function carriesSignal(context: Context, input: ESTree.Node) {
  if (input.type === "Identifier") {
    const type = binding(context, input)?.identifiers[0]?.typeAnnotation
      ?.typeAnnotation;
    if (
      type?.type === "TSTypeReference" &&
      type.typeName.type === "Identifier" &&
      type.typeName.name === "Request"
    ) {
      return true;
    }
  }
  const request = initializer(context, input);
  if (
    request.type !== "NewExpression" ||
    request.callee.type !== "Identifier" ||
    request.callee.name !== "Request"
  ) {
    return false;
  }
  const result = signal(context, request.arguments[1]);
  return result === "present" || result === "unknown";
}

export const requireFetchSignal = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "Pass a cancellation signal to outbound fetch calls.",
      url: docsUrl("require-fetch-signal"),
    },
    messages: {
      signal:
        "Pass the caller’s AbortSignal or use AbortSignal.timeout with a deadline.",
    },
    schema: [
      {
        type: "object",
        properties: {
          clients: {
            type: "array",
            items: { type: "string", pattern: "^[^.]+[.]fetch$" },
            uniqueItems: true,
          },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const options = context.options[0];
    const clients =
      options &&
      typeof options === "object" &&
      !Array.isArray(options) &&
      Array.isArray(options.clients)
        ? options.clients
        : [];
    return {
      CallExpression(node) {
        const {
          callee,
          arguments: [input, init],
        } = node;
        if (
          callee.type === "MemberExpression" &&
          callee.object.type === "Identifier" &&
          member(callee) === "fetch"
        ) {
          const receiver = callee.object;
          if (
            !clients.includes(`${receiver.name}.fetch`) &&
            !(
              ["window", "globalThis", "self"].includes(receiver.name) &&
              !binding(context, receiver)
            )
          ) {
            return;
          }
        } else if (
          callee.type !== "Identifier" ||
          callee.name !== "fetch" ||
          binding(context, callee)
        ) {
          return;
        }
        const result = signal(context, init);
        if (
          input &&
          (result === "cleared" ||
            (result === "absent" && !carriesSignal(context, input)))
        ) {
          context.report({ node, messageId: "signal" });
        }
      },
    };
  },
});
