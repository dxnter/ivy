import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";
import { member } from "../../syntax.ts";
import { keyName } from "../text.ts";

/** The name of `<Name>` or the last part of `<ui.Name>`. */
function elementName(name: ESTree.JSXOpeningElement["name"]): string | null {
  if (name.type === "JSXIdentifier") {
    return name.name;
  }
  return name.type === "JSXMemberExpression" ? name.property.name : null;
}

function hasAttribute(element: ESTree.JSXOpeningElement, names: Array<string>) {
  return element.attributes.some(
    (attribute) =>
      attribute.type === "JSXAttribute" &&
      attribute.name.type === "JSXIdentifier" &&
      names.includes(attribute.name.name),
  );
}

/**
 * Whether an element is drawn inside a frame that sizes it: a child or a
 * prop of a `*Media` component, such as CardMedia or OverlayMedia, or the
 * `media` of a component, as Dialog and Sheet draw it in OverlayMedia.
 */
function inMediaFrame(element: ESTree.JSXElement): boolean {
  for (
    let node: ESTree.Node | null = element.parent;
    node;
    node = node.parent
  ) {
    switch (node.type) {
      case "JSXAttribute":
        if (
          node.name.type === "JSXIdentifier" &&
          node.name.name === "media" &&
          node.parent.type === "JSXOpeningElement" &&
          /^[A-Z]/.test(elementName(node.parent.name) ?? "")
        ) {
          return true;
        }
        continue;
      case "JSXExpressionContainer":
      case "ConditionalExpression":
      case "LogicalExpression":
      case "ParenthesizedExpression":
      case "JSXFragment":
        continue;
      case "JSXOpeningElement":
      case "JSXElement": {
        const opening = node.type === "JSXElement" ? node.openingElement : node;
        return elementName(opening.name)?.endsWith("Media") ?? false;
      }
      default:
        return false;
    }
  }
  return false;
}

/** Whether a call is `stylex.<method>(…)`. */
function isStylex(node: ESTree.Node | null | undefined, method: string) {
  return (
    node?.type === "CallExpression" &&
    node.callee.type === "MemberExpression" &&
    node.callee.object.type === "Identifier" &&
    node.callee.object.name === "stylex" &&
    member(node.callee) === method
  );
}

/**
 * The `stylex.props(…)` calls an element spreads, or null when it spreads
 * anything else, which may pass the picture's size. `stylex.props` passes
 * only a class name and a style.
 */
function styleSpreads(
  element: ESTree.JSXOpeningElement,
): Array<ESTree.CallExpression> | null {
  const calls: Array<ESTree.CallExpression> = [];
  for (const attribute of element.attributes) {
    if (attribute.type !== "JSXSpreadAttribute") {
      continue;
    }
    const { argument } = attribute;
    if (argument.type !== "CallExpression" || !isStylex(argument, "props")) {
      return null;
    }
    calls.push(argument);
  }
  return calls;
}

/** Every `styles.name` and `styles.name(…)` a `stylex.props` call is given. */
function styleReads(
  node: ESTree.Node | null | undefined,
  reads: Array<{ styles: string; name: string }>,
) {
  switch (node?.type) {
    case "MemberExpression": {
      const name = member(node);
      if (node.object.type === "Identifier" && name !== undefined) {
        reads.push({ styles: node.object.name, name });
      }
      break;
    }
    case "CallExpression":
      styleReads(node.callee, reads);
      break;
    case "ArrayExpression":
      for (const element of node.elements) {
        styleReads(element, reads);
      }
      break;
    case "LogicalExpression":
      styleReads(node.right, reads);
      break;
    case "ConditionalExpression":
      styleReads(node.consequent, reads);
      styleReads(node.alternate, reads);
      break;
    default:
      break;
  }
  return reads;
}

/** The properties a namespace of `stylex.create` sets. */
function styleKeys(value: ESTree.Node): Set<string> {
  const style = value.type === "ArrowFunctionExpression" ? value.body : value;
  const keys = new Set<string>();
  if (style.type === "ObjectExpression") {
    for (const property of style.properties) {
      const key = keyName(property);
      if (key !== null) {
        keys.add(key);
      }
    }
  }
  return keys;
}

/** Whether the properties a style sets size a picture before it loads. */
function sizes(keys: Set<string>) {
  const width = keys.has("width") || keys.has("inlineSize");
  const height = keys.has("height") || keys.has("blockSize");
  return (width && height) || (keys.has("aspectRatio") && (width || height));
}

/** Whether an element is what an Image's `renderImage` callback returns. */
function inRenderImage(element: ESTree.JSXElement): boolean {
  for (
    let node: ESTree.Node | null = element.parent;
    node;
    node = node.parent
  ) {
    if (
      node.type === "ArrowFunctionExpression" ||
      node.type === "FunctionExpression"
    ) {
      const container = node.parent;
      const attribute = container?.parent;
      return (
        container?.type === "JSXExpressionContainer" &&
        attribute?.type === "JSXAttribute" &&
        attribute.name.type === "JSXIdentifier" &&
        attribute.name.name === "renderImage"
      );
    }
  }
  return false;
}

export const imageSize = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "A picture holds its size before it arrives, so the content around it does not move when it loads.",
      url: docsUrl("image-size"),
    },
    messages: {
      image:
        "This Image has no height or aspectRatio, so its frame takes no height until the picture arrives and the content below it shifts when it loads. Give it an aspectRatio, or a height.",
      img: "This <img> has no {{missing}}, so it takes no room until the picture arrives and the content around it shifts when it loads. Give it width and height, or use Image from @dxnter/ui with an aspectRatio.",
    },
    schema: [],
  },
  create(context) {
    // The local names `Image` from @dxnter/ui goes by in this file.
    const images = new Set<string>();
    // Each `stylex.create` binding's namespaces, with the properties each
    // sets, and the pictures whose size may come from them.
    const created = new Map<string, Map<string, Set<string>>>();
    const unsized: Array<{
      node: ESTree.JSXOpeningElement;
      missing: Array<string>;
      spreads: Array<ESTree.CallExpression>;
    }> = [];
    return {
      VariableDeclarator(node) {
        if (
          node.id.type !== "Identifier" ||
          !isStylex(node.init, "create") ||
          node.init?.type !== "CallExpression" ||
          node.init.arguments[0]?.type !== "ObjectExpression"
        ) {
          return;
        }
        const namespaces = new Map<string, Set<string>>();
        for (const property of node.init.arguments[0].properties) {
          const name = keyName(property);
          if (name !== null && property.type === "Property") {
            namespaces.set(name, styleKeys(property.value));
          }
        }
        created.set(node.id.name, namespaces);
      },
      ImportDeclaration(node) {
        if (node.source.value !== "@dxnter/ui") {
          return;
        }
        for (const specifier of node.specifiers) {
          if (
            specifier.type === "ImportSpecifier" &&
            specifier.imported.type === "Identifier" &&
            specifier.imported.name === "Image"
          ) {
            images.add(specifier.local.name);
          }
        }
      },
      JSXElement(node) {
        const opening = node.openingElement;
        const spreads = styleSpreads(opening);
        if (opening.name.type !== "JSXIdentifier" || spreads === null) {
          return;
        }
        const name = opening.name.name;
        if (images.has(name)) {
          if (
            !hasAttribute(opening, ["height", "aspectRatio"]) &&
            !inMediaFrame(node)
          ) {
            context.report({ node: opening, messageId: "image" });
          }
          return;
        }
        if (name !== "img" || inMediaFrame(node) || inRenderImage(node)) {
          return;
        }
        const missing = ["width", "height"].filter(
          (attribute) => !hasAttribute(opening, [attribute]),
        );
        if (missing.length > 0) {
          unsized.push({ node: opening, missing, spreads });
        }
      },
      "Program:exit"() {
        for (const { node, missing, spreads } of unsized) {
          // The attributes it has, and what its StyleX styles set.
          const keys = new Set(
            ["width", "height"].filter((key) => !missing.includes(key)),
          );
          const reads = spreads.flatMap((call) =>
            call.arguments.flatMap((argument) => styleReads(argument, [])),
          );
          for (const read of reads) {
            for (const key of created.get(read.styles)?.get(read.name) ?? []) {
              keys.add(key);
            }
          }
          if (!sizes(keys)) {
            context.report({
              node,
              messageId: "img",
              data: { missing: missing.join(" or ") },
            });
          }
        }
      },
    };
  },
});
