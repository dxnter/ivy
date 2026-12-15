import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";
import { keyName } from "../text.ts";

/** Whether a call is `stylex.create(…)`, or `create(…)` imported from StyleX. */
function isCreate(node: ESTree.Node): node is ESTree.CallExpression {
  if (node.type !== "CallExpression") {
    return false;
  }
  const { callee } = node;
  return (
    (callee.type === "MemberExpression" &&
      !callee.computed &&
      callee.property.type === "Identifier" &&
      callee.property.name === "create") ||
    (callee.type === "Identifier" && callee.name === "create")
  );
}

/** The `default: null` of a property's conditional value, if it has one. */
function nullDefault(property: ESTree.Node): ESTree.Node | null {
  if (
    property.type !== "Property" ||
    property.value.type !== "ObjectExpression"
  ) {
    return null;
  }
  const fallback = property.value.properties.find(
    (inner) => keyName(inner) === "default",
  );
  return fallback?.type === "Property" &&
    fallback.value.type === "Literal" &&
    fallback.value.value === null
    ? fallback
    : null;
}

/** The `namespace` of `styles.namespace` or `styles["namespace"]`. */
function memberName(node: ESTree.MemberExpression): string | null {
  const { property } = node;
  if (!node.computed && property.type === "Identifier") {
    return property.name;
  }
  return property.type === "Literal" && typeof property.value === "string"
    ? property.value
    : null;
}

/** Every `styles.namespace` read inside an expression. */
function styleReads(
  node: ESTree.Node | null | undefined,
  reads: Array<ESTree.MemberExpression>,
): Array<ESTree.MemberExpression> {
  if (node == null) {
    return reads;
  }
  switch (node.type) {
    case "MemberExpression": {
      reads.push(node);
      break;
    }
    case "ArrayExpression": {
      for (const element of node.elements) {
        styleReads(element, reads);
      }
      break;
    }
    case "LogicalExpression": {
      styleReads(node.left, reads);
      styleReads(node.right, reads);
      break;
    }
    case "ConditionalExpression": {
      styleReads(node.consequent, reads);
      styleReads(node.alternate, reads);
      break;
    }
    case "JSXExpressionContainer": {
      styleReads(node.expression, reads);
      break;
    }
    default: {
      break;
    }
  }
  return reads;
}

export const xstyleNullDefault = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "A style passed as xstyle gives each property it sets a value at rest, since `default: null` there removes the value the component gave it.",
      url: docsUrl("xstyle-null-default"),
    },
    messages: {
      remove:
        "This style is passed as xstyle, which merges after the component's own styles, so `default: null` removes the component's {{property}} rather than keeping it. Repeat the component's value, or the property's initial value if it sets none.",
    },
    schema: [],
  },
  create(context) {
    // Each `stylex.create` binding's namespaces, with their null defaults.
    const created = new Map<
      string,
      Map<string, Array<{ node: ESTree.Node; property: string }>>
    >();
    const passed: Array<ESTree.MemberExpression> = [];

    return {
      VariableDeclarator(node) {
        if (
          node.id.type !== "Identifier" ||
          node.init == null ||
          !isCreate(node.init)
        ) {
          return;
        }
        const [styles] = node.init.arguments;
        if (styles?.type !== "ObjectExpression") {
          return;
        }
        const namespaces = new Map<
          string,
          Array<{ node: ESTree.Node; property: string }>
        >();
        for (const namespace of styles.properties) {
          const name = keyName(namespace);
          if (
            name == null ||
            namespace.type !== "Property" ||
            namespace.value.type !== "ObjectExpression"
          ) {
            continue;
          }
          const found = namespace.value.properties.flatMap((property) => {
            const fallback = nullDefault(property);
            return fallback == null
              ? []
              : [{ node: fallback, property: keyName(property) ?? "property" }];
          });
          if (found.length > 0) {
            namespaces.set(name, found);
          }
        }
        created.set(node.id.name, namespaces);
      },
      JSXAttribute(node) {
        if (
          node.name.type === "JSXIdentifier" &&
          node.name.name === "xstyle" &&
          node.value != null
        ) {
          styleReads(node.value, passed);
        }
      },
      "Program:exit"() {
        const reported = new Set<ESTree.Node>();
        for (const read of passed) {
          if (read.object.type !== "Identifier") {
            continue;
          }
          const name = memberName(read);
          const found =
            name == null ? undefined : created.get(read.object.name)?.get(name);
          for (const { node, property } of found ?? []) {
            if (!reported.has(node)) {
              reported.add(node);
              context.report({ node, messageId: "remove", data: { property } });
            }
          }
        }
      },
    };
  },
});
