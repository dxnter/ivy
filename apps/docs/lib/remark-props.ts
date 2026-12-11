import { readFileSync, readdirSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { replaceSource } from "fumadocs-core/mdx-plugins/stringifier";
import { createGenerator, createProject } from "fumadocs-typescript";
import type { DocEntry } from "fumadocs-typescript";
import {
  isInterfaceDeclaration,
  isPropertySignatureDeclaration,
} from "typescript/unstable/ast/is";
import { SymbolFlags } from "typescript/unstable/sync";

// Turns <Props name="ButtonProps" /> in a page into Markdown tables of the
// props, read from Ivy's source when the site builds. The tables are plain
// Markdown, so the page and its Markdown for agents carry the same props.
//
// <Props name="TrendChartProps" package="charts" /> reads @dxnter/charts.
//
// Ivy's own props come first. Props passed through from Base UI, and the
// HTML attributes of the element beneath, follow in their own tables: on the
// page each is folded into an <InheritedProps> disclosure, and in the
// Markdown each is under its own heading. A type that names one of Ivy's own
// types links to where the site documents it, else to its declaration on
// GitHub.

const packages = {
  ui: "packages/ui",
  charts: "packages/charts",
} as const;

type PackageName = keyof typeof packages;

const root = fileURLToPath(new URL("../../../", import.meta.url));
const content = fileURLToPath(new URL("../content/docs/", import.meta.url));
const repository = "https://github.com/dxnter/ivy/blob/main/";

// Only the Markdown nodes this plugin reads or writes.
interface MdNode {
  type: string;
  value?: string;
  url?: string;
  depth?: number;
  children?: Array<MdNode>;
  name?: string | null;
  attributes?: Array<{ type: string; name?: string; value?: unknown }>;
  align?: Array<null>;
}

interface Row {
  name: string;
  required: boolean;
  type: string;
  /** The type as the source writes it, when it is short enough to show. */
  written: string | null;
  description: string;
  fallback: string | null;
}

/** Where a prop is declared: Ivy, Base UI, or React's DOM types. */
interface Rows {
  own: Array<Row>;
  base: Array<Row>;
  /** Attributes of one element, such as an input's `type` and `value`. */
  html: Array<Row>;
  /** The DOM types every element has, by the interface that declares them. */
  shared: Map<string, Array<Row>>;
  names: Set<string>;
}

const projects = new Map<PackageName, ReturnType<typeof createProject>>();
const generators = new Map<PackageName, ReturnType<typeof createGenerator>>();

function projectFor(name: PackageName) {
  let project = projects.get(name);
  if (project === undefined) {
    project = createProject({
      tsconfigPath: `${root}${packages[name]}/tsconfig.json`,
    });
    projects.set(name, project);
  }
  return project;
}

async function generatorFor(name: PackageName) {
  let generator = generators.get(name);
  if (generator === undefined) {
    generator = createGenerator({ project: await projectFor(name) });
    generators.set(name, generator);
  }
  return generator;
}

const isPackage = (name: string): name is PackageName => name in packages;

/** A path in one of Ivy's packages' source, which TypeScript lowercases. */
const inSource = (path: string) =>
  /\/packages\/(?:ui|charts)\/src\//i.test(path);

// React's DOM types every element shares. A table of them would bury the
// attributes particular to the element, so a sentence names them.
const sharedDom = {
  Attributes: "`key`",
  RefAttributes: "`ref`",
  ClassAttributes: "`ref`",
  HTMLAttributes: "the global HTML attributes",
  SVGAttributes: "the SVG attributes",
  AriaAttributes: "`aria-*` attributes",
  DOMAttributes: "event handlers",
} as const;

type SharedGroup = keyof typeof sharedDom;

const isShared = (group: string): group is SharedGroup =>
  Object.hasOwn(sharedDom, group);

const attributeGroups: Array<SharedGroup> = [
  "HTMLAttributes",
  "SVGAttributes",
  "AriaAttributes",
  "DOMAttributes",
];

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

async function rowsOf(pkg: PackageName, name: string): Promise<Rows> {
  const rows: Rows = {
    own: [],
    base: [],
    html: [],
    shared: new Map(),
    names: new Set(),
  };
  const generator = await generatorFor(pkg);
  const docs = await generator.generateDocumentation(
    { path: `${root}${packages[pkg]}/src/index.ts` },
    name,
    {
      transform(entry, type, symbol) {
        if (entry.deprecated) {
          return;
        }
        rows.names.add(entry.name);
        const declarations = symbol.declarations ?? [];
        const paths = declarations.map((declaration) =>
          String(declaration.path),
        );
        let target: Array<Row> | null = null;
        if (paths.some(inSource)) {
          target = rows.own;
        } else if (paths.some((path) => path.includes("@base-ui"))) {
          target = rows.base;
        } else {
          const react = declarations.find((declaration) =>
            String(declaration.path).includes("@types/react"),
          );
          // The interface that declares it, such as InputHTMLAttributes.
          const owner = react?.resolve(this.program)?.parent;
          const group =
            owner !== undefined && isInterfaceDeclaration(owner)
              ? owner.name.text
              : "";
          if (isShared(group)) {
            target = rows.shared.get(group) ?? [];
            rows.shared.set(group, target);
          } else if (react !== undefined) {
            target = rows.html;
          }
        }
        if (target === null) {
          return;
        }
        // The checker prints an alias of a primitive, such as IsoDate, as
        // the primitive; the source still names it.
        const declared =
          target === rows.own
            ? declarations[0]?.resolve(this.program)
            : undefined;
        const annotation =
          declared !== undefined && isPropertySignatureDeclaration(declared)
            ? declared.type
            : undefined;
        const written =
          annotation === undefined
            ? null
            : plain(annotation.getText().replaceAll(/\s+/g, " "));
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
          written:
            written !== null && written.length <= 64 && !written.includes("{")
              ? written
              : null,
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
  // A few of a group, such as only `aria-label`, are listed rather than
  // summed up as the whole group.
  for (const group of attributeGroups) {
    const few = rows.shared.get(group);
    if (few !== undefined && few.length < 10) {
      rows.html.push(...few);
      rows.shared.delete(group);
    }
  }
  return rows;
}

/** The sentence that names the DOM types every element shares. */
function sharedSentence(rows: Rows) {
  const reactGroups: Array<SharedGroup> = [
    "Attributes",
    "RefAttributes",
    "ClassAttributes",
  ];
  const react = new Set(
    reactGroups.flatMap((group) =>
      rows.shared.has(group) ? [sharedDom[group]] : [],
    ),
  );
  const parts = [
    ...(react.size > 0 ? [`React's ${[...react].join(" and ")}`] : []),
    ...attributeGroups.flatMap((group) => {
      if (!rows.shared.has(group)) {
        return [];
      }
      const missing = ["className", "style"].filter(
        (attribute) => !rows.names.has(attribute),
      );
      return group === "HTMLAttributes" && missing.length > 0
        ? [
            `${sharedDom[group]} other than ${missing.map((attribute) => `\`${attribute}\``).join(" and ")}`,
          ]
        : [sharedDom[group]];
    }),
  ];
  if (parts.length === 0) {
    return null;
  }
  const list =
    parts.length === 1
      ? parts[0]
      : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
  return `It also takes ${list}.`;
}

// Where each of Ivy's types is documented. -----------------------------------

interface Declaration {
  /** The file, from the repository's root: packages/ui/src/date.ts. */
  file: string;
  line: number;
}

const declarations = new Map<PackageName, Promise<Map<string, Declaration>>>();

const typeFlags =
  SymbolFlags.Interface |
  SymbolFlags.TypeAlias |
  SymbolFlags.Class |
  SymbolFlags.Enum;

/** The types a package exports that are declared in Ivy's source. */
function declarationsOf(pkg: PackageName) {
  let found = declarations.get(pkg);
  if (found === undefined) {
    found = (async () => {
      const out = new Map<string, Declaration>();
      const loaded = (await projectFor(pkg)).getSourceFile(
        `${root}${packages[pkg]}/src/index.ts`,
      );
      if (loaded === undefined) {
        return out;
      }
      const { checker } = loaded.project;
      const module = checker.getSymbolAtLocation(loaded.sourceFile);
      for (const exported of module === undefined
        ? []
        : checker.getExportsOfModule(module)) {
        const symbol =
          (exported.flags & SymbolFlags.Alias) === 0
            ? exported
            : checker.getAliasedSymbol(exported);
        const path = symbol.declarations[0]?.path;
        if ((symbol.flags & typeFlags) === 0 || path === undefined) {
          continue;
        }
        const real = realpathSync.native(String(path));
        if (!inSource(real)) {
          continue;
        }
        const line = lineOf(readFileSync(real, "utf8"), exported.name);
        if (line !== null) {
          out.set(exported.name, { file: real.slice(root.length), line });
        }
      }
      return out;
    })();
    declarations.set(pkg, found);
  }
  return found;
}

/** The line that declares a type, counted from 1. */
function lineOf(source: string, name: string) {
  const match = new RegExp(
    String.raw`^[ \t]*(?:export\s+)?(?:declare\s+)?(?:interface|type|(?:abstract\s+)?class|(?:const\s+)?enum)\s+${name}\b`,
    "m",
  ).exec(source);
  return match === null
    ? null
    : source.slice(0, match.index).split("\n").length;
}

// The slugs github-slugger gives headings, as Fumadocs ids them.
function slugger() {
  const seen = new Map<string, number>();
  return (value: string) => {
    const original = value
      .toLowerCase()
      .replaceAll(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, "")
      .replaceAll(" ", "-");
    let slug = original;
    while (seen.has(slug)) {
      const count = (seen.get(original) ?? 0) + 1;
      seen.set(original, count);
      slug = `${original}-${count}`;
    }
    seen.set(slug, 0);
    return slug;
  };
}

/** A heading's text as it reads: no code ticks, links or emphasis. */
const headingText = (text: string) =>
  text
    .replaceAll(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replaceAll(/[`*]/g, "")
    .trim();

interface SiteIndex {
  /** `ui:ToastOptions` to the page and heading its <Props> table is under. */
  tables: Map<string, string>;
  /** A heading that is a type's name, such as `## TrendComparison`. */
  headings: Map<string, string>;
}

/**
 * Where the site documents each type, read from the pages' source: each
 * page is read again for every page built, so a dev server sees new tables.
 */
function siteIndex(): SiteIndex {
  const index: SiteIndex = { tables: new Map(), headings: new Map() };
  const files = readdirSync(content, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".mdx"))
    .toSorted();
  for (const file of files) {
    const page = `/${file.replace(/\.mdx$/, "").replace(/(?:^|\/)index$/, "")}`;
    const slug = slugger();
    let anchor = "";
    let fence: string | null = null;
    for (const line of readFileSync(`${content}${file}`, "utf8").split("\n")) {
      const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
      if (marker !== undefined) {
        if (fence === null) {
          fence = marker;
        } else if (marker.startsWith(fence)) {
          fence = null;
        }
        continue;
      }
      if (fence !== null) {
        continue;
      }
      const heading = /^#{1,6}\s+(.*?)\s*$/.exec(line)?.[1];
      if (heading !== undefined) {
        const custom = /\s*\[#([^\]]+)\]$/.exec(heading);
        const text = headingText(
          custom === null ? heading : heading.slice(0, custom.index),
        );
        anchor = slug(custom?.[1] ?? text);
        if (custom !== null) {
          anchor = custom[1] ?? anchor;
        }
        // A compound name such as TrendComparison: a one-word heading such
        // as "Tone" is a section in sentence case, not a type.
        if (/^[A-Z][a-z\d]*[A-Z]\w*$/.test(text) && !index.headings.has(text)) {
          index.headings.set(text, `${page}#${anchor}`);
        }
        continue;
      }
      for (const props of line.matchAll(/<Props\s+([^>]*?)\/?>/g)) {
        const name = /name="(\w+)"/.exec(props[1] ?? "")?.[1];
        const pkg = /package="(\w+)"/.exec(props[1] ?? "")?.[1] ?? "ui";
        const key = `${pkg}:${name}`;
        if (name !== undefined && !index.tables.has(key)) {
          index.tables.set(key, anchor === "" ? page : `${page}#${anchor}`);
        }
      }
    }
  }
  return index;
}

type Linker = (name: string) => string | undefined;

/** Finds the link for a type's name, preferring the page's own package. */
async function linkerFor(pkg: PackageName, site: SiteIndex): Promise<Linker> {
  const order: Array<PackageName> = [
    pkg,
    ...Object.keys(packages)
      .filter(isPackage)
      .filter((other) => other !== pkg),
  ];
  const found = await Promise.all(
    order.map(async (name) => [name, await declarationsOf(name)] as const),
  );
  return (name) => {
    for (const [owner, types] of found) {
      const declaration = types.get(name);
      if (declaration !== undefined) {
        return (
          site.tables.get(`${owner}:${name}`) ??
          site.headings.get(name) ??
          `${repository}${declaration.file}#L${declaration.line}`
        );
      }
    }
    return undefined;
  };
}

interface Part {
  text: string;
  href?: string;
}

/**
 * A type split at the names of Ivy's types, each with its link. Names in
 * string literals, after a dot, before a dot, or before a colon (a property
 * or a parameter) are left alone.
 */
function typeParts(type: string, link: Linker): Array<Part> {
  const parts: Array<Part> = [];
  let last = 0;
  for (const match of type.matchAll(
    /(["'`])(?:\\.|(?!\1).)*\1|[A-Za-z_$][\w$]*/g,
  )) {
    const name = match[0];
    const start = match.index;
    const end = start + name.length;
    const before = type.slice(0, start).trimEnd().at(-1);
    const after = type.slice(end).trimStart();
    const href =
      /^[A-Za-z_$]/.test(name) && before !== "." && !/^(?:\.|\??:)/.test(after)
        ? link(name)
        : undefined;
    if (href !== undefined) {
      if (start > last) {
        parts.push({ text: type.slice(last, start) });
      }
      parts.push({ text: name, href });
      last = end;
    }
  }
  if (last < type.length) {
    parts.push({ text: type.slice(last) });
  }
  return parts;
}

/**
 * The type to show: as the source writes it when that names more of Ivy's
 * types than the checker's version does, as `IsoDate | null` does against
 * `string | null`.
 */
function shownType(row: Row, link: Linker) {
  const linked = (type: string) =>
    typeParts(type, link).filter((part) => part.href !== undefined).length;
  return row.written !== null && linked(row.written) > linked(row.type)
    ? row.written
    : row.type;
}

// The tables. -----------------------------------------------------------------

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

/** A type as one code span, with links to Ivy's types inside it. */
function typeCell(parts: Array<Part>): MdNode {
  if (parts.every((part) => part.href === undefined)) {
    return {
      type: "inlineCode",
      value: parts.map((part) => part.text).join(""),
    };
  }
  return {
    type: "mdxJsxTextElement",
    name: "TypeCode",
    attributes: [],
    children: parts.map((part) =>
      part.href === undefined
        ? { type: "text", value: part.text }
        : {
            type: "link",
            url: part.href,
            children: [{ type: "text", value: part.text }],
          },
    ),
  };
}

function table(rows: Array<Row>, link: Linker): MdNode {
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
          cell([typeCell(typeParts(shownType(row, link), link))]),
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

/**
 * A type as Markdown: code spans, with each of Ivy's types a link around
 * its own span. Spaces stay outside the spans, which would trim them.
 */
const markdownType = (parts: Array<Part>) =>
  parts
    .map((part) => {
      if (part.href !== undefined) {
        return `[${code(part.text)}](${part.href})`;
      }
      const [, lead = "", core = "", trail = ""] =
        /^(\s*)(.*?)(\s*)$/s.exec(part.text) ?? [];
      return `${lead}${core === "" ? "" : code(core)}${trail}`;
    })
    .join("");

/** The same table as Markdown text, for the page's Markdown for agents. */
function markdownTable(rows: Array<Row>, link: Linker) {
  return [
    "| Prop | Type | Description |",
    "| --- | --- | --- |",
    ...rows.map(
      (row) =>
        `| ${code(row.required ? row.name : `${row.name}?`)} | ${markdownType(typeParts(shownType(row, link), link))} | ${escape(row.description)}${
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

/** A table folded away on the page, open when it is all there is. */
const inherited = (
  summary: string,
  children: Array<MdNode>,
  open: boolean,
): MdNode => ({
  type: "mdxJsxFlowElement",
  name: "InheritedProps",
  attributes: [
    { type: "mdxJsxAttribute", name: "summary", value: summary },
    ...(open
      ? [{ type: "mdxJsxAttribute", name: "defaultOpen", value: null }]
      : []),
  ],
  children,
});

type File = Parameters<typeof replaceSource>[0];

interface Context {
  file: File;
  site: SiteIndex;
  /** The depth of the last heading before the node being read. */
  depth: number;
}

async function replace(node: MdNode, context: Context) {
  const name = attribute(node, "name");
  const pkg = attribute(node, "package") ?? "ui";
  if (name === undefined || !isPackage(pkg)) {
    throw new Error(`<Props> needs a name, and package "ui" or "charts"`);
  }
  const rows = await rowsOf(pkg, name);
  const link = await linkerFor(pkg, context.site);
  const shared = sharedSentence(rows);
  const hasHtml = rows.html.length > 0 || shared !== null;
  const heading = "#".repeat(Math.min(context.depth + 1, 6));
  const baseTitle = "Inherited from Base UI";
  const htmlTitle = "HTML attributes";
  replaceSource(
    context.file,
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- MdNode is the part of mdast's node types this plugin reads; mdast's types are not a dependency.
    node as Parameters<typeof replaceSource>[1],
    [
      ...(rows.own.length > 0 ? [markdownTable(rows.own, link)] : []),
      ...(rows.base.length > 0
        ? [`${heading} ${baseTitle}`, markdownTable(rows.base, link)]
        : []),
      ...(hasHtml
        ? [
            `${heading} ${htmlTitle}`,
            ...(rows.html.length > 0 ? [markdownTable(rows.html, link)] : []),
            ...(shared === null ? [] : [shared]),
          ]
        : []),
    ].join("\n\n"),
  );
  const alone = rows.own.length === 0;
  return [
    ...(rows.own.length > 0 ? [table(rows.own, link)] : []),
    ...(rows.base.length > 0
      ? [inherited(baseTitle, [table(rows.base, link)], alone)]
      : []),
    ...(hasHtml
      ? [
          inherited(
            htmlTitle,
            [
              ...(rows.html.length > 0 ? [table(rows.html, link)] : []),
              ...(shared === null
                ? []
                : [{ type: "paragraph", children: phrasing(shared) }]),
            ],
            alone && rows.base.length === 0,
          ),
        ]
      : []),
  ];
}

async function walk(node: MdNode, context: Context) {
  const children = node.children;
  if (children === undefined) {
    return;
  }
  for (let index = 0; index < children.length; index += 1) {
    const child = children[index];
    if (child === undefined) {
      continue;
    }
    if (child.type === "heading") {
      context.depth = child.depth ?? context.depth;
    } else if (child.type === "mdxJsxFlowElement" && child.name === "Props") {
      const replacement = await replace(child, context);
      children.splice(index, 1, ...replacement);
      index += replacement.length - 1;
    } else {
      await walk(child, context);
    }
  }
}

export function remarkProps() {
  return async (tree: MdNode, file: File) => {
    let site: SiteIndex | undefined;
    const context: Context = {
      file,
      depth: 1,
      get site() {
        site ??= siteIndex();
        return site;
      },
    };
    await walk(tree, context);
  };
}
