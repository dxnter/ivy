import { fileURLToPath } from "node:url";

import { replaceSource } from "fumadocs-core/mdx-plugins/stringifier";
import { createGenerator } from "fumadocs-typescript";
import type { DocEntry } from "fumadocs-typescript";

// Turns <Props name="ButtonProps" /> in a page into Markdown tables of the
// props, read from Ivy's source when the site builds. The tables are plain
// Markdown, so the page and its Markdown for agents carry the same props.
//
// <Props name="TrendChartProps" package="charts" /> reads @dxnter/charts.

const packages = {
  ui: "packages/ui",
  charts: "packages/charts",
} as const;

type PackageName = keyof typeof packages;

const root = fileURLToPath(new URL("../../../", import.meta.url));

// Only the Markdown nodes this plugin reads or writes.
interface MdNode {
  type: string;
  value?: string;
  children?: Array<MdNode>;
  name?: string | null;
  attributes?: Array<{ type: string; name?: string; value?: unknown }>;
  align?: Array<null>;
}

interface Row {
  name: string;
  required: boolean;
  type: string;
  description: string;
  fallback: string | null;
}

const generators = new Map<PackageName, ReturnType<typeof createGenerator>>();

function generatorFor(name: PackageName) {
  let generator = generators.get(name);
  if (generator === undefined) {
    generator = createGenerator({
      tsconfigPath: `${root}${packages[name]}/tsconfig.json`,
    });
    generators.set(name, generator);
  }
  return generator;
}

const plain = (type: string) => type.replace(/ \| undefined$/, "");

/** The type as written: a short literal union spelled out, else its name. */
function typeOf(entry: DocEntry, expanded: string) {
  const full = plain(expanded);
  return full.length <= 64 && !/[{]|ReactElement|=>.*=>/.test(full)
    ? full
    : plain(entry.type);
}

/** A JSDoc comment as Markdown: `{@link X}` reads as X. */
const prose = (text: string) =>
  text
    .replaceAll(
      /\{@link\s+([^}\s|]+)(?:\s*\|?\s*([^}]+))?\}/g,
      (_, target: string, label?: string) => label ?? target,
    )
    .replaceAll(/\s*\n\s*/g, " ")
    .trim();

async function rowsOf(pkg: PackageName, name: string) {
  const own: Array<Row> = [];
  const base: Array<Row> = [];
  const docs = await generatorFor(pkg).generateDocumentation(
    { path: `${root}${packages[pkg]}/src/index.ts` },
    name,
    {
      transform(entry, type, symbol) {
        const paths: Array<string> = (symbol.declarations ?? []).map(
          (declaration) => String(declaration.path),
        );
        const target = paths.some((path) =>
          path.includes(`/${packages[pkg]}/src/`),
        )
          ? own
          : paths.some((path) => path.includes("@base-ui"))
            ? base
            : null;
        if (target === null || entry.deprecated) {
          return;
        }
        const fallback = entry.tags.find(
          (tag) => tag.name === "default" || tag.name === "defaultValue",
        );
        target.push({
          name: entry.name,
          required: entry.required,
          type: typeOf(
            entry,
            this.checker.typeToString(type, undefined, 1 | 8_388_608),
          ),
          description:
            entry.name === "xstyle" && entry.description === ""
              ? "StyleX styles for the root element, applied after the component's own."
              : prose(entry.description),
          fallback: fallback === undefined ? null : fallback.text.trim(),
        });
      },
    },
  );
  if (docs.length === 0) {
    throw new Error(
      `<Props name="${name}"> found no export named ${name} in ${packages[pkg]}`,
    );
  }
  return { own, base };
}

/** Text with `code` spans as inline code. */
function phrasing(text: string): Array<MdNode> {
  return text
    .split(/(`[^`]+`)/)
    .filter((part) => part !== "")
    .map((part) =>
      part.startsWith("`") && part.endsWith("`")
        ? { type: "inlineCode", value: part.slice(1, -1) }
        : { type: "text", value: part },
    );
}

const cell = (children: Array<MdNode>): MdNode => ({
  type: "tableCell",
  children,
});

function table(rows: Array<Row>): MdNode {
  const header = {
    type: "tableRow",
    children: ["Prop", "Type", "Description"].map((label) =>
      cell([{ type: "text", value: label }]),
    ),
  };
  return {
    type: "table",
    align: [null, null, null],
    children: [
      header,
      ...rows.map((row) => ({
        type: "tableRow",
        children: [
          cell([
            {
              type: "inlineCode",
              value: row.required ? row.name : `${row.name}?`,
            },
          ]),
          cell([{ type: "inlineCode", value: row.type }]),
          cell([
            ...phrasing(row.description),
            ...(row.fallback === null
              ? []
              : [
                  {
                    type: "text",
                    value:
                      row.description === "" ? "Defaults to " : " Defaults to ",
                  },
                  { type: "inlineCode", value: unquote(row.fallback) },
                  { type: "text", value: stop(unquote(row.fallback)) },
                ]),
          ]),
        ],
      })),
    ],
  };
}

/** A string default as it reads, without its quotes. */
const unquote = (value: string) => value.replace(/^['"](.*)['"]$/, "$1");

/** The period after a default, unless the default ends a sentence itself. */
const stop = (value: string) => (/[.!?]$/.test(value) ? "" : ".");

const escape = (text: string) => text.replaceAll("|", String.raw`\|`);

// A type such as `${number} / ${number}` holds backticks, so its code span
// is fenced with one more backtick than the longest run inside it.
function code(text: string) {
  const longest = Math.max(
    0,
    ...[...text.matchAll(/`+/g)].map(([run]) => run.length),
  );
  const fence = "`".repeat(longest + 1);
  const padding = longest > 0 ? " " : "";
  return `${fence}${padding}${escape(text)}${padding}${fence}`;
}

/** The same table as Markdown text, for the page's Markdown for agents. */
function markdownTable(rows: Array<Row>) {
  return [
    "| Prop | Type | Description |",
    "| --- | --- | --- |",
    ...rows.map(
      (row) =>
        `| ${code(row.required ? row.name : `${row.name}?`)} | ${code(row.type)} | ${escape(row.description)}${
          row.fallback === null
            ? ""
            : `${row.description === "" ? "" : " "}Defaults to ${code(unquote(row.fallback))}${stop(unquote(row.fallback))}`
        } |`,
    ),
  ].join("\n");
}

function attribute(node: MdNode, name: string) {
  const found = node.attributes?.find(
    (item) => item.type === "mdxJsxAttribute" && item.name === name,
  );
  return typeof found?.value === "string" ? found.value : undefined;
}

type File = Parameters<typeof replaceSource>[0];

const isPackage = (name: string): name is PackageName => name in packages;

async function replace(node: MdNode, file: File): Promise<Array<MdNode>> {
  const name = attribute(node, "name");
  const pkg = attribute(node, "package") ?? "ui";
  if (name === undefined || !isPackage(pkg)) {
    throw new Error(`<Props> needs a name, and package "ui" or "charts"`);
  }
  const { own, base } = await rowsOf(pkg, name);
  const baseIntro = "It also takes these props of the Base UI part beneath it:";
  replaceSource(
    file,
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- MdNode is the part of mdast's node types this plugin reads; mdast's types are not a dependency.
    node as Parameters<typeof replaceSource>[1],
    [
      ...(own.length > 0 ? [markdownTable(own)] : []),
      ...(base.length > 0 ? [baseIntro, markdownTable(base)] : []),
    ].join("\n\n"),
  );
  return [
    ...(own.length > 0 ? [table(own)] : []),
    ...(base.length > 0
      ? [
          { type: "paragraph", children: [{ type: "text", value: baseIntro }] },
          table(base),
        ]
      : []),
  ];
}

async function walk(node: MdNode, file: File) {
  const children = node.children;
  if (children === undefined) {
    return;
  }
  for (let index = 0; index < children.length; index += 1) {
    const child = children[index];
    if (child === undefined) {
      continue;
    }
    if (child.type === "mdxJsxFlowElement" && child.name === "Props") {
      const replacement = await replace(child, file);
      children.splice(index, 1, ...replacement);
      index += replacement.length - 1;
    } else {
      await walk(child, file);
    }
  }
}

export function remarkProps() {
  return async (tree: MdNode, file: File) => {
    await walk(tree, file);
  };
}
