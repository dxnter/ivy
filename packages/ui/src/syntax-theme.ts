/**
 * A TextMate theme, the format Shiki and VS Code read, that colors code from
 * Ivy's syntax tokens. Its colors are custom properties, so one highlight
 * follows the theme: pass it to Shiki as `theme` and show the result in a
 * `CodeBlock`.
 *
 * Keywords take `--ivy-syntax-keyword`; strings, functions, constants,
 * types and properties their own tokens; comments and punctuation
 * `--ivy-text-muted`; names `--ivy-text-primary`. The tokens are custom
 * properties rather than StyleX constants because the theme is read outside
 * StyleX, by the highlighter.
 */
export const syntaxTheme = {
  name: "ivy",
  type: "light" as const,
  colors: {
    "editor.foreground": "var(--ivy-text-primary)",
    "editor.background": "var(--ivy-surface-sunken)",
  },
  tokenColors: [
    {
      scope: ["comment", "punctuation.definition.comment"],
      settings: { foreground: "var(--ivy-text-muted)" },
    },
    {
      scope: [
        "punctuation",
        "meta.brace",
        "keyword.operator",
        "punctuation.definition.tag",
      ],
      settings: { foreground: "var(--ivy-text-muted)" },
    },
    {
      scope: [
        "keyword",
        "storage",
        "storage.type",
        "storage.modifier",
        "keyword.control",
        "keyword.operator.new",
        "keyword.operator.expression",
        "keyword.operator.typeof",
      ],
      settings: { foreground: "var(--ivy-syntax-keyword)" },
    },
    {
      scope: ["string", "string.template", "punctuation.definition.string"],
      settings: { foreground: "var(--ivy-syntax-string)" },
    },
    {
      scope: [
        "constant",
        "constant.numeric",
        "constant.language",
        "support.constant",
        "variable.other.constant.property",
      ],
      settings: { foreground: "var(--ivy-syntax-constant)" },
    },
    {
      scope: ["entity.name.function", "support.function"],
      settings: { foreground: "var(--ivy-syntax-function)" },
    },
    {
      scope: [
        "entity.name.tag",
        "support.class.component",
        "entity.name.type",
        "entity.name.class",
        "support.type.primitive",
        "support.class",
      ],
      settings: { foreground: "var(--ivy-syntax-type)" },
    },
    {
      scope: [
        "entity.other.attribute-name",
        "meta.object-literal.key",
        "support.type.property-name",
        "variable.other.property",
      ],
      settings: { foreground: "var(--ivy-syntax-property)" },
    },
    {
      scope: ["variable", "variable.other.readwrite", "meta.jsx.children"],
      settings: { foreground: "var(--ivy-text-primary)" },
    },
    {
      scope: ["markup.heading", "markup.bold"],
      settings: { fontStyle: "bold" },
    },
    {
      scope: ["markup.italic"],
      settings: { fontStyle: "italic" },
    },
  ],
};
