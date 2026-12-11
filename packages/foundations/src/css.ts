import type { Tokens } from "./semantic.ts";

const declarations = (tokens: Tokens, indent: string): string =>
  Object.entries(tokens)
    .map(([name, value]) => `${indent}--ivy-${name}: ${value};`)
    .join("\n");

/**
 * Tokens as `--ivy-*` custom properties. Light is the default and dark follows
 * the OS; `data-theme="light"` or `"dark"` overrides either, on the root or on
 * any subtree.
 */
export function stylesheet(light: Tokens, dark: Tokens): string {
  return `${[
    `:root,\n[data-theme="light"] {\n  color-scheme: light;\n${declarations(light, "  ")}\n}`,
    `@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {\n    color-scheme: dark;\n${declarations(dark, "    ")}\n  }\n}`,
    `[data-theme="dark"] {\n  color-scheme: dark;\n${declarations(dark, "  ")}\n}`,
  ].join("\n\n")}\n`;
}
