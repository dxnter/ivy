import { replaceSource } from "fumadocs-core/mdx-plugins/stringifier";

// How an <Example> reads in a page's Markdown for agents. An example renders
// components, and Markdown can only carry their source; written as is, every
// expression in it is evaluated, so an icon arrives as a block of JSON.
//
// - An example followed by a code block is left out: the code shows it.
// - An example made only of components the page defines, stateful demos, is
//   written as the source of those components.
// - An example made only of components imported from the site, token
//   specimens, is left out: their source is not Ivy's API, and the prose and
//   tables around them say what they show.
// - Any other example is written as a code block of its JSX, as authored.

interface Estree {
  type: string;
  start?: number;
  end?: number;
  source?: { value?: unknown };
  specifiers?: Array<{ local: { name: string } }>;
  declaration?: Estree | null;
  id?: { name?: string } | null;
  declarations?: Array<{ id: { name?: string } }>;
}

interface MdNode {
  type: string;
  name?: string | null;
  children?: Array<MdNode>;
  position?: { start: { offset?: number }; end: { offset?: number } };
  data?: { estree?: { body: Array<Estree> } };
}

type File = Parameters<typeof replaceSource>[0];

/**
 * Names a page imports from the site's files, and names it defines itself
 * with the source of their definition.
 */
function pageNames(tree: MdNode, source: string) {
  const names = new Map<string, string | null>();
  for (const node of tree.children ?? []) {
    for (const statement of node.data?.estree?.body ?? []) {
      const from = statement.source?.value;
      if (
        statement.type === "ImportDeclaration" &&
        typeof from === "string" &&
        from.startsWith(".")
      ) {
        for (const specifier of statement.specifiers ?? []) {
          names.set(specifier.local.name, null);
        }
      }
      const declared = statement.declaration;
      if (statement.type === "ExportNamedDeclaration" && declared) {
        const text = source.slice(statement.start, statement.end);
        if (declared.id?.name !== undefined) {
          names.set(declared.id.name, text);
        }
        for (const declaration of declared.declarations ?? []) {
          if (declaration.id.name !== undefined) {
            names.set(declaration.id.name, text);
          }
        }
      }
    }
  }
  return names;
}

/** The components an example renders, by the name before any dot. */
function componentsIn(node: MdNode, found = new Set<string>()) {
  for (const child of node.children ?? []) {
    const name = child.name?.split(".")[0];
    if (
      (child.type === "mdxJsxFlowElement" ||
        child.type === "mdxJsxTextElement") &&
      name !== undefined &&
      /^[A-Z]/.test(name)
    ) {
      found.add(name);
    }
    componentsIn(child, found);
  }
  return found;
}

/** The authored source of an element's children, without its indent. */
function innerSource(node: MdNode, source: string) {
  const children = node.children ?? [];
  const start = children[0]?.position?.start.offset;
  const end = children.at(-1)?.position?.end.offset;
  if (start === undefined || end === undefined) {
    return "";
  }
  const lines = source
    .slice(source.lastIndexOf("\n", start) + 1, end)
    .split("\n");
  const indent = Math.min(
    ...lines
      .filter((line) => line.trim() !== "")
      .map((line) => line.length - line.trimStart().length),
  );
  return lines.map((line) => line.slice(indent)).join("\n");
}

const codeBlock = (code: string) => `\`\`\`tsx\n${code}\n\`\`\``;

function markdownOf(
  example: MdNode,
  next: MdNode | undefined,
  source: string,
  local: Map<string, string | null>,
) {
  if (next?.type === "code") {
    return "";
  }
  const names = [...componentsIn(example)];
  if (names.length === 0 || !names.every((name) => local.has(name))) {
    return codeBlock(innerSource(example, source));
  }
  const definitions = names.map((name) => local.get(name));
  return definitions.every((text) => typeof text === "string")
    ? codeBlock([...new Set(definitions)].join("\n\n"))
    : "";
}

function walk(node: MdNode, file: File, local: Map<string, string | null>) {
  const children = node.children ?? [];
  for (const [index, child] of children.entries()) {
    if (child.type !== "mdxJsxFlowElement" || child.name !== "Example") {
      walk(child, file, local);
      continue;
    }
    replaceSource(
      file,
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- MdNode is the part of mdast's node types this plugin reads; mdast's types are not a dependency.
      child as Parameters<typeof replaceSource>[1],
      markdownOf(child, children[index + 1], String(file), local),
    );
  }
}

export function remarkExamples() {
  return (tree: MdNode, file: File) => {
    walk(tree, file, pageNames(tree, String(file)));
  };
}
