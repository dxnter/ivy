import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";

/**
 * The charts of @dxnter/charts that write times of day in a time zone,
 * each with the formatter props that, given together, write every time it
 * shows, so its `timeZone` no longer matters.
 */
const charts = new Map<string, ReadonlyArray<string>>([
  ["TrendChart", ["formatTime", "formatTick"]],
  ["TrendComparison", ["formatTime", "formatTick"]],
  ["SmallMultiples", ["formatTime"]],
]);

/** The name an import specifier imports, written as a name or a string. */
function importedName(specifier: ESTree.ImportSpecifier): string {
  const { imported } = specifier;
  return imported.type === "Identifier"
    ? imported.name
    : String(imported.value);
}

export const chartTimeZone = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "A chart of times names its time zone, so a prerendered page writes the same times the reader sees once it hydrates.",
      url: docsUrl("chart-time-zone"),
    },
    messages: {
      zone: 'This {{chart}} has no timeZone. On a prerendered or server-rendered page it writes its times in UTC, then rewrites them in the reader\'s zone once the page hydrates. Name the zone: timeZone="UTC", a fixed zone such as "Europe/Berlin", or one the server knows, such as the account\'s.',
    },
    schema: [],
  },
  create(context) {
    // The local names the charts go by in this file, and the namespaces
    // @dxnter/charts is imported as.
    const locals = new Map<string, string>();
    const namespaces = new Set<string>();
    return {
      ImportDeclaration(node) {
        if (node.source.value !== "@dxnter/charts") {
          return;
        }
        for (const specifier of node.specifiers) {
          if (specifier.type === "ImportNamespaceSpecifier") {
            namespaces.add(specifier.local.name);
          } else if (specifier.type === "ImportSpecifier") {
            const name = importedName(specifier);
            if (charts.has(name)) {
              locals.set(specifier.local.name, name);
            }
          }
        }
      },
      JSXOpeningElement(node) {
        const { name } = node;
        const chart =
          name.type === "JSXIdentifier"
            ? locals.get(name.name)
            : name.type === "JSXMemberExpression" &&
                name.object.type === "JSXIdentifier" &&
                namespaces.has(name.object.name) &&
                charts.has(name.property.name)
              ? name.property.name
              : undefined;
        const formatters = chart === undefined ? undefined : charts.get(chart);
        if (chart === undefined || formatters === undefined) {
          return;
        }
        const given = new Set<string>();
        for (const attribute of node.attributes) {
          // A spread may carry the time zone.
          if (attribute.type === "JSXSpreadAttribute") {
            return;
          }
          if (attribute.name.type === "JSXIdentifier") {
            given.add(attribute.name.name);
          }
        }
        if (
          given.has("timeZone") ||
          formatters.every((prop) => given.has(prop))
        ) {
          return;
        }
        context.report({ node, messageId: "zone", data: { chart } });
      },
    };
  },
});
