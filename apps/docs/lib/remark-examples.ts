import { replaceSource } from "fumadocs-core/mdx-plugins/stringifier";

// How an <Example> reads in a page's Markdown for agents, and a <DoDont>
// pair as each verdict's caption and code. An example renders
// components, and Markdown can only carry their source; written as is, every
// expression in it is evaluated, so an icon arrives as a block of JSON.
//
// Each example's code also moves into it, as an <ExampleCode> child, for the
// example's Code tab.
//
// - An example followed by a code block is left out: the code shows it.
// - An example made only of components the page defines, stateful demos, is
//   written as the source of those components.
// - An example made only of components imported from the site, token
//   specimens, is left out and has no Code tab: their source is not Ivy's API, and the prose and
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
  lang?: string | null;
  meta?: string | null;
  value?: string;
  attributes?: Array<{ name?: string; value?: unknown }>;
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

/**
 * The definitions of `names`, with every page definition they use, each
 * once and in the page's order, so the code reads whole: a table's columns
 * and rows come with the component that shows them.
 */
function withDependencies(
  names: ReadonlyArray<string>,
  local: Map<string, string | null>,
) {
  const texts = new Set<string | null>();
  const pending = [...names];
  const seen = new Set<string>();
  while (pending.length > 0) {
    const name = pending.pop() ?? "";
    if (seen.has(name)) {
      continue;
    }
    seen.add(name);
    const text = local.get(name);
    texts.add(text ?? null);
    if (typeof text !== "string") {
      continue;
    }
    for (const [other, definition] of local) {
      if (
        typeof definition === "string" &&
        !seen.has(other) &&
        new RegExp(`\\b${other}\\b`).test(text)
      ) {
        pending.push(other);
      }
    }
  }
  const order = [...local.values()];
  return [...texts].toSorted((a, b) => order.indexOf(a) - order.indexOf(b));
}

const codeBlock = (code: string) => `\`\`\`tsx\n${code}\n\`\`\``;

interface ExampleCode {
  markdown: string;
  node: MdNode | null;
}

/**
 * What an example shows as code, as Markdown and as the code node its Code
 * tab renders: the code block after it, the source of the components the
 * page defines, or its JSX. Specimens of the site's own components have none.
 */
function codeOf(
  example: MdNode,
  next: MdNode | undefined,
  source: string,
  local: Map<string, string | null>,
): ExampleCode {
  // The Markdown keeps the code block where it was written, though the
  // page moves it into the example: it is written from the source text.
  if (next?.type === "code") {
    return { markdown: "", node: next };
  }
  const names = [...componentsIn(example)];
  let code: string | null;
  if (names.length === 0 || !names.every((name) => local.has(name))) {
    code = innerSource(example, source);
  } else {
    const definitions = withDependencies(names, local);
    code = definitions.every((text) => typeof text === "string")
      ? definitions.join("\n\n")
      : null;
  }
  return code === null
    ? { markdown: "", node: null }
    : {
        markdown: codeBlock(code),
        node: { type: "code", lang: "tsx", value: code },
      };
}

const verdicts = new Map([
  ["Do", "Do"],
  ["Dont", "Don’t"],
]);

/** The caption an element was given as a plain string attribute. */
function captionOf(node: MdNode) {
  const caption = node.attributes?.find((a) => a.name === "caption")?.value;
  return typeof caption === "string" ? caption : "";
}

/**
 * A do-and-don't pair in Markdown: each verdict, its caption and its JSX,
 * then the source of any component the page defines for it.
 */
function pairMarkdown(
  pair: MdNode,
  source: string,
  local: Map<string, string | null>,
) {
  const defined = withDependencies(
    [...componentsIn(pair)].filter(
      (name) => typeof local.get(name) === "string",
    ),
    local,
  ).filter((text) => typeof text === "string");
  const verdictsMarkdown = (pair.children ?? [])
    .filter((child) => verdicts.has(child.name ?? ""))
    .map(
      (child) =>
        `**${verdicts.get(child.name ?? "")}:** ${captionOf(child)}\n\n${codeBlock(innerSource(child, source))}`,
    )
    .join("\n\n");
  return defined.length === 0
    ? verdictsMarkdown
    : `${verdictsMarkdown}\n\n${codeBlock(defined.join("\n\n"))}`;
}

// Shiki's line marks, such as `// [!code ++]`, mean nothing in Markdown.
const notation =
  /[ \t]*(?:\/\/|#|\/\*|<!--)[ \t]*\[!code [^\]]*\][ \t]*(?:\*\/|-->)?$/gm;

/** Writes a code block's Markdown without its line marks. */
function dropNotation(code: MdNode, file: File) {
  if (code.value === undefined || !notation.test(code.value)) {
    return;
  }
  notation.lastIndex = 0;
  const fence = `\`\`\`${[code.lang, code.meta].filter(Boolean).join(" ")}`;
  replaceSource(
    file,
    asNode(code),
    `${fence}\n${code.value.replaceAll(notation, "")}\n\`\`\``,
  );
}

function walk(node: MdNode, file: File, local: Map<string, string | null>) {
  const children = node.children ?? [];
  const source = String(file);
  for (let index = 0; index < children.length; index++) {
    const child = children[index];
    if (child?.type === "code") {
      dropNotation(child, file);
      continue;
    }
    if (child?.type !== "mdxJsxFlowElement") {
      if (child !== undefined) {
        walk(child, file, local);
      }
      continue;
    }
    if (child.name === "DoDont") {
      replaceSource(file, asNode(child), pairMarkdown(child, source, local));
      continue;
    }
    if (child.name !== "Example") {
      walk(child, file, local);
      continue;
    }
    const next = children[index + 1];
    const { markdown, node: code } = codeOf(child, next, source, local);
    replaceSource(file, asNode(child), markdown);
    if (code === null) {
      continue;
    }
    // The code moves into the example, for its Code tab.
    if (code === next) {
      dropNotation(next, file);
      children.splice(index + 1, 1);
    }
    child.children = [
      ...(child.children ?? []),
      {
        type: "mdxJsxFlowElement",
        name: "ExampleCode",
        attributes: [],
        children: [code],
      },
    ];
  }
}

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- MdNode is the part of mdast's node types this plugin reads; mdast's types are not a dependency.
const asNode = (node: MdNode) => node as Parameters<typeof replaceSource>[1];

export function remarkExamples() {
  return (tree: MdNode, file: File) => {
    walk(tree, file, pageNames(tree, String(file)));
  };
}

// Workbench pages render just the live examples with their imports and
// local state, without the article, prop tables or highlighted source.
export function remarkOnlyExamples() {
  return (tree: MdNode) => {
    tree.children = (tree.children ?? []).filter(
      (node) =>
        node.type === "mdxjsEsm" ||
        (node.type === "mdxJsxFlowElement" && node.name === "Example"),
    );
  };
}
