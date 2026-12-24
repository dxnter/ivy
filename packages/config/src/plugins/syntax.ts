import type { Context, ESTree, Scope, Variable } from "@oxlint/plugins";

/** A quoted name or a template without substitutions. */
export function literal(node: ESTree.Node | undefined): string | undefined {
  if (node?.type === "Literal" && typeof node.value === "string") {
    return node.value;
  }
  if (node?.type === "TemplateLiteral" && node.expressions.length === 0) {
    return node.quasis[0]?.value.cooked ?? undefined;
  }
  return undefined;
}

export function member(node: ESTree.MemberExpression) {
  return !node.computed && node.property.type === "Identifier"
    ? node.property.name
    : literal(node.property);
}

/** The nearest local definition. Ambient globals have no definition. */
export function binding(
  context: Context,
  node: Extract<ESTree.Node, { type: "Identifier" | "JSXIdentifier" }>,
): Variable | undefined {
  for (
    let scope: Scope | null = context.sourceCode.getScope(node);
    scope;
    scope = scope.upper
  ) {
    const variable = scope.set.get(node.name);
    if (variable) {
      return variable.defs.length ? variable : undefined;
    }
  }
  return undefined;
}
