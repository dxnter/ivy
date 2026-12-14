import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";
import { binding, literal } from "../../syntax.ts";

export const restrictedRuntimeImports = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep selected modules behind an adapter while allowing type imports.",
      url: docsUrl("restricted-runtime-imports"),
    },
    messages: {
      restricted: "Restricted import of {{name}}. {{reason}}",
    },
    schema: [
      {
        type: "object",
        properties: {
          modules: {
            type: "object",
            minProperties: 1,
            additionalProperties: { type: "string", minLength: 1 },
          },
          allowTypeImports: { type: "boolean" },
        },
        required: ["modules"],
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const options = context.options[0];
    if (!options || typeof options !== "object" || Array.isArray(options)) {
      return {};
    }
    const { modules, allowTypeImports = true } = options;
    if (!modules || typeof modules !== "object" || Array.isArray(modules)) {
      return {};
    }
    const check = (node: ESTree.Node) => {
      const name = literal(node);
      if (name !== undefined && Object.hasOwn(modules, name)) {
        const reason = modules[name];
        if (typeof reason === "string") {
          context.report({
            node,
            messageId: "restricted",
            data: { name, reason },
          });
        }
      }
    };
    return {
      ImportDeclaration(node) {
        if (
          !allowTypeImports ||
          (node.importKind !== "type" &&
            (!node.specifiers.length ||
              node.specifiers.some(
                (item) =>
                  item.type !== "ImportSpecifier" || item.importKind !== "type",
              )))
        ) {
          check(node.source);
        }
      },
      ExportNamedDeclaration(node) {
        if (
          node.source &&
          (!allowTypeImports ||
            (node.exportKind !== "type" &&
              (!node.specifiers.length ||
                node.specifiers.some((item) => item.exportKind !== "type"))))
        ) {
          check(node.source);
        }
      },
      ExportAllDeclaration(node) {
        if (!allowTypeImports || node.exportKind !== "type") {
          check(node.source);
        }
      },
      ImportExpression(node) {
        check(node.source);
      },
      CallExpression(node) {
        const {
          callee,
          arguments: [source],
        } = node;
        if (
          callee.type === "Identifier" &&
          callee.name === "require" &&
          source &&
          !binding(context, callee)
        ) {
          check(source);
        }
      },
    };
  },
});
