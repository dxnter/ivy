import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

import { docsUrl } from "../../docs.ts";
import { isModuleSpecifier, keyName } from "../text.ts";

/**
 * A `#` and three, four, six or eight hex digits standing alone as a CSS
 * value: at the start, after a space, a comma or an opening parenthesis, and
 * not followed by more of a name, as in the selector `#add-row`. An SVG
 * fragment, `url(#fade)`, names an element, not a color.
 */
const hexPattern =
  /(?<=^|[\s(,"'])(?<!url\()#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})(?![\w-])/gi;

/**
 * A CSS color function opening onto what a color takes: a number, `var()`,
 * `calc()`, `none`, the relative `from`, or, for `color()`, a color space.
 * Prose such as "Pick a color(s)" opens onto a word. The function's text
 * ends where a template's `${…}` supplies the value.
 */
const functionPattern =
  /(?<=^|[\s(,:"'])(?:(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*(?:$|[-+.\d]|var\(|calc\(|none\b|from\b)|color\(\s*(?:$|var\(|from\b|srgb|display-p3|a98-rgb|prophoto-rgb|rec2020|xyz))/i;

/** CSS around a color: a function such as `linear-gradient(`, or a length. */
const cssAround = /[a-z-]\(|\d(?:%|(?:px|r?em|ch|vh|vw|pt|deg)\b)/i;

/** A property or attribute whose value is a color, such as `fill`. */
const colorName = /color|fill|stroke|background|border|outline|shadow/i;

/**
 * Whether the hex digits could as well be a word, `#add`, or a number,
 * `#1042`. Digits mixed with the letters a to f are only ever a color.
 */
function isAmbiguous(digits: string): boolean {
  return /^(?:[a-f]+|\d+)$/i.test(digits);
}

/** Whether the hex is a gray, its red, green and blue all equal: `#fff`. */
function isGray(digits: string): boolean {
  const size = digits.length > 4 ? 2 : 1;
  const lower = digits.toLowerCase();
  const red = lower.slice(0, size);
  return (
    lower.slice(size, size * 2) === red &&
    lower.slice(size * 2, size * 3) === red
  );
}

/**
 * Whether a string is the value of a property or JSX attribute named for a
 * color, directly or through StyleX conditions such as
 * `{ color: { default: "#fec" } }`.
 */
function inColorPosition(node: ESTree.Node): boolean {
  let child: ESTree.Node = node;
  let { parent } = node;
  while (parent !== null) {
    switch (parent.type) {
      case "TemplateLiteral":
      case "JSXExpressionContainer":
      case "ObjectExpression":
        break;
      case "Property": {
        if (parent.value !== child) {
          return false;
        }
        const name = keyName(parent);
        if (name !== null && colorName.test(name)) {
          return true;
        }
        break;
      }
      case "JSXAttribute": {
        const { name } = parent;
        return colorName.test(
          name.type === "JSXIdentifier" ? name.name : name.name.name,
        );
      }
      default:
        return false;
    }
    child = parent;
    parent = parent.parent;
  }
  return false;
}

/**
 * Whether a string holds a literal color. A hex of letters only can spell a
 * link target, `#cafe`, and one of digits only can be a number, `#1042`, so
 * either counts as a color only when it is a gray, when CSS surrounds it, or
 * when it is the value of a color property.
 */
function holdsColor(node: ESTree.Node, text: string): boolean {
  if (functionPattern.test(text)) {
    return true;
  }
  for (const match of text.matchAll(hexPattern)) {
    const digits = match[1] ?? "";
    if (!isAmbiguous(digits) || isGray(digits)) {
      return true;
    }
    const rest =
      text.slice(0, match.index) + text.slice(match.index + match[0].length);
    if (cssAround.test(rest) || inColorPosition(node)) {
      return true;
    }
  }
  return false;
}

export const colorLiteral = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Colors come from Ivy's tokens, never from a hex value or a color function in a string.",
      url: docsUrl("color-literal"),
    },
    messages: {
      colorLiteral:
        "Use a color token from @dxnter/ui/tokens.stylex, not a literal color.",
    },
    schema: [],
  },
  create(context) {
    function check(node: ESTree.Node, text: string) {
      if (holdsColor(node, text)) {
        context.report({ node, messageId: "colorLiteral" });
      }
    }

    return {
      Literal(node) {
        if (typeof node.value === "string" && !isModuleSpecifier(node)) {
          check(node, node.value);
        }
      },
      TemplateElement(node) {
        check(node, node.value.raw);
      },
    };
  },
});
