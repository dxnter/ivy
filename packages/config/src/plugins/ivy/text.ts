import type { ESTree } from "@oxlint/plugins";

/** JSX attributes whose value a person reads or hears. */
const spokenAttributes = new Set([
  "alt",
  "aria-description",
  "aria-label",
  "aria-placeholder",
  "aria-roledescription",
  "aria-valuetext",
  "description",
  "label",
  "placeholder",
  "title",
]);

/** Object keys whose string value is a label shown in the interface. */
const labelKeys = new Set(["description", "label", "placeholder", "title"]);

/**
 * The text a string or template literal starts with: a string's whole value,
 * or a template's text before its first `${…}`. Null for anything else.
 */
export function leadingText(node: ESTree.Node): string | null {
  if (node.type === "Literal" && typeof node.value === "string") {
    return node.value;
  }
  if (node.type === "TemplateLiteral") {
    const first = node.quasis[0];
    return first === undefined ? null : (first.value.cooked ?? first.value.raw);
  }
  return null;
}

/** The name of a property key written as an identifier or a string. */
export function keyName(property: ESTree.Node): string | null {
  if (property.type !== "Property") {
    return null;
  }
  const { key } = property;
  if (key.type === "Identifier" && !property.computed) {
    return key.name;
  }
  if (key.type === "Literal" && typeof key.value === "string") {
    return key.value;
  }
  return null;
}

/** Whether a JSX attribute names something a person reads or hears. */
export function isSpokenAttribute(attribute: ESTree.JSXAttribute): boolean {
  const { name } = attribute;
  return name.type === "JSXIdentifier" && spokenAttributes.has(name.name);
}

/** Whether an object property holds a label shown in the interface. */
export function isLabelProperty(property: ESTree.Node): boolean {
  const name = keyName(property);
  return name !== null && labelKeys.has(name);
}

/**
 * The string an import, export or `require` names: a module path, never
 * text a person reads.
 */
export function isModuleSpecifier(node: ESTree.Node): boolean {
  const { parent } = node;
  if (parent === null) {
    return false;
  }
  switch (parent.type) {
    case "ImportDeclaration":
    case "ExportAllDeclaration":
    case "ExportNamedDeclaration":
    case "ImportExpression":
      return true;
    case "CallExpression":
      return (
        parent.callee.type === "Identifier" && parent.callee.name === "require"
      );
    default:
      return false;
  }
}
