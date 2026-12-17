// Measures what an app on Ivy ships. It builds @dxnter/ui and @dxnter/charts,
// packs them as npm would publish them, and builds each app in scenarios/
// against the packed packages with @dxnter/ui/vite, as an app installs them:
//
//   pnpm bench                  print each scenario's JavaScript and CSS
//   pnpm bench button dialog    only the scenarios named
//   pnpm bench --check          fail when a scenario is over its budget in
//                               budgets.ts, its JavaScript or CSS uses a
//                               StyleX class or keyframes its CSS does not
//                               define, or its CSS differs from that of a
//                               scenario in sameCss below
//   pnpm bench --update         rewrite budgets.ts a little above the sizes
//                               measured
//   pnpm bench --from <dir>     measure the tarballs in <dir> instead, such
//                               as those `npm pack @dxnter/ui@0.20.0` writes
//   pnpm bench --exports        the cost of each export of the two packages
//                               alone, over `setup`, largest first
//
// JS is what a page loads before it renders: the entry chunk and the chunks
// it imports. Lazy is the chunks loaded later through import(). Sizes are
// KiB, minified and gzipped at level 9. Fonts are left out.
//
// The packed packages' own dependencies resolve from this app's, which name
// the same versions; the run stops if they drift apart.
import { execFileSync, execFile } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { availableParallelism } from "node:os";
import { basename, dirname, join } from "node:path";
import { promisify } from "node:util";
import { gzipSync } from "node:zlib";

import { budgets } from "./budgets.ts";
import type { Budget } from "./budgets.ts";

const budgetOf = new Map<string, Budget>(Object.entries(budgets));

/**
 * Scenarios that render the same components as another, imported another
 * way, and must ship the same CSS. A namespace import or an app's
 * `export *` uses every export of @dxnter/ui, so a stylesheet that held the
 * rules of every module the build compiled would hold all of Ivy's.
 */
const sameCss = new Map([
  ["button-namespace", "button"],
  ["button-reexport", "button"],
]);

const run = promisify(execFile);
const here = import.meta.dirname;
const repo = join(here, "..", "..");
const work = join(here, ".work");
const app = join(work, "app");
const packages = ["ui", "charts"] as const;

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const fromIndex = args.indexOf("--from");
const from = fromIndex === -1 ? undefined : args[fromIndex + 1];
const named = args.filter(
  (arg, index) => !arg.startsWith("--") && index !== fromIndex + 1,
);

interface Size {
  js: number;
  jsGz: number;
  lazyGz: number;
  css: number;
  cssGz: number;
  /**
   * StyleX classes the JavaScript names, and StyleX keyframes the
   * JavaScript or CSS names, that the CSS does not define.
   */
  missing: Array<string>;
  /** The stylesheets' text, in file name order. */
  cssText: string;
}

const print = (line: string) => process.stdout.write(`${line}\n`);

const kib = (bytes: number) => Math.round((bytes / 1024) * 10) / 10;
const gz = (bytes: Buffer) => gzipSync(bytes, { level: 9 }).length;

/** Writes the tarballs of both packages to `into`, built from the workspace. */
function pack(into: string) {
  execFileSync(
    "pnpm",
    ["--filter", "@dxnter/ui", "--filter", "@dxnter/charts", "build"],
    { cwd: repo, stdio: ["ignore", "ignore", "inherit"] },
  );
  for (const name of packages) {
    execFileSync("pnpm", ["pack", "--pack-destination", into], {
      cwd: join(repo, "packages", name),
      stdio: ["ignore", "ignore", "inherit"],
    });
  }
}

/** Unpacks each package into the apps' node_modules, as an install would. */
function unpack(tarballs: string) {
  const files = readdirSync(tarballs);
  for (const name of packages) {
    const file = files.find((entry) =>
      new RegExp(`^dxnter-${name}-.*\\.tgz$`).test(entry),
    );
    if (file === undefined) {
      throw new Error(`No dxnter-${name}-*.tgz in ${tarballs}`);
    }
    const into = join(work, "unpack", name);
    mkdirSync(into, { recursive: true });
    execFileSync("tar", ["-xzf", join(tarballs, file), "-C", into]);
    const target = join(app, "node_modules", "@dxnter", name);
    mkdirSync(dirname(target), { recursive: true });
    renameSync(join(into, "package"), target);
  }
}

interface Manifest {
  version: string;
  exports?: Record<string, string | Record<string, string>>;
  dependencies?: Record<string, string>;
}

const manifest = (dir: string): Manifest =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a package.json that pnpm pack wrote, read for the fields above.
  JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as Manifest;

interface Chunk {
  file: string;
  isEntry?: boolean;
  imports?: Array<string>;
}

/**
 * Stops when a packed package depends on a version this app does not
 * install, since the build would then measure a different dependency.
 */
function checkDependencies() {
  const own = manifest(here).dependencies ?? {};
  const drift: Array<string> = [];
  for (const name of packages) {
    const packed = manifest(join(app, "node_modules", "@dxnter", name));
    for (const [dependency, version] of Object.entries(
      packed.dependencies ?? {},
    )) {
      if (dependency.startsWith("@dxnter/")) {
        continue;
      }
      if (own[dependency] !== version) {
        drift.push(`${dependency}@${version} (for @dxnter/${name})`);
      }
    }
  }
  if (drift.length > 0) {
    throw new Error(
      `Set these in apps/bench/package.json's dependencies: ${drift.join(", ")}`,
    );
  }
}

const viteBin = join(
  dirname(createRequire(import.meta.url).resolve("vite/package.json")),
  "bin",
  "vite.js",
);

/** Writes an app's page and builds it in its own process. */
async function build(name: string, helper: boolean): Promise<Size> {
  writeFileSync(
    join(app, `${name}.html`),
    `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>${name}</title></head>` +
      `<body><div id="root"></div><script type="module" src="./scenarios/${name}.tsx"></script></body></html>\n`,
  );
  const out = join(work, "dist", name);
  await run(
    process.execPath,
    [viteBin, "build", "--bypass-lock", "--configLoader", "native"],
    {
      cwd: app,
      env: {
        ...process.env,
        BENCH_SCENARIO: name,
        BENCH_OUT: out,
        BENCH_HELPER: helper ? "1" : "0",
      },
    },
  );
  return measure(out);
}

/** StyleX's keyframes names, which end in -B. */
const keyframesName = /\b(x[a-z0-9]{4,9}-B)\b/g;

/** StyleX's atomic class and keyframes names in a file's string literals. */
function classNames(text: string): Set<string> {
  const names = new Set<string>();
  for (const [, literal = ""] of text.matchAll(/["'`]([^"'`]*)["'`]/g)) {
    for (const token of literal.split(/\s+/)) {
      if (/^x[a-z0-9]{4,9}(?:-B)?$/.test(token)) {
        names.add(token);
      }
    }
  }
  return names;
}

/** Words in React and its peers that look like class names but are not. */
let notClasses = new Set<string>();

function measure(out: string): Size {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the build manifest Vite just wrote, read for the fields of Chunk.
  const entries = JSON.parse(
    readFileSync(join(out, ".vite", "manifest.json"), "utf8"),
  ) as Record<string, Chunk>;
  const initial = new Set<string>();
  const visit = (key: string) => {
    const chunk = entries[key];
    if (chunk && !initial.has(chunk.file)) {
      initial.add(chunk.file);
      chunk.imports?.forEach(visit);
    }
  };
  for (const [key, chunk] of Object.entries(entries)) {
    if (chunk.isEntry) {
      visit(key);
    }
  }
  const size: Size = {
    js: 0,
    jsGz: 0,
    lazyGz: 0,
    css: 0,
    cssGz: 0,
    missing: [],
    cssText: "",
  };
  const used = new Set<string>();
  const defined = new Set<string>();
  const assets = join(out, "assets");
  for (const file of readdirSync(assets).toSorted()) {
    const bytes = readFileSync(join(assets, file));
    if (file.endsWith(".js")) {
      if (initial.has(`assets/${file}`)) {
        size.js += bytes.length;
        size.jsGz += gz(bytes);
      } else {
        size.lazyGz += gz(bytes);
      }
      for (const name of classNames(bytes.toString())) {
        used.add(name);
      }
    } else if (file.endsWith(".css")) {
      size.css += bytes.length;
      size.cssGz += gz(bytes);
      const text = bytes.toString();
      size.cssText += text;
      for (const [, name = ""] of text.matchAll(/\.(x[a-z0-9]{4,9})\b/g)) {
        defined.add(name);
      }
      for (const [, name = ""] of text.matchAll(keyframesName)) {
        used.add(name);
      }
      for (const [, name = ""] of text.matchAll(
        /@keyframes\s+(x[a-z0-9]{4,9}-B)\b/g,
      )) {
        defined.add(name);
      }
    }
  }
  size.missing = [...used].filter(
    (name) => !defined.has(name) && !notClasses.has(name),
  );
  return size;
}

/** Runs `task` over `items`, a few at a time. */
async function pool<T, R>(
  items: ReadonlyArray<T>,
  task: (item: T) => Promise<R>,
): Promise<Array<R>> {
  const results: Array<R> = [];
  // Every worker takes its next item from the one iterator.
  const queue = items.entries();
  const worker = async () => {
    for (const [index, item] of queue) {
      results[index] = await task(item);
    }
  };
  const width = Math.max(2, Math.floor(availableParallelism() / 2));
  await Promise.all(Array.from({ length: width }, worker));
  return results;
}

/** The runtime exports of a packed package, from its built index. */
function runtimeExports(name: string): Array<string> {
  const index = readFileSync(
    join(app, "node_modules", "@dxnter", name, "dist", "index.js"),
    "utf8",
  );
  const found: Array<string> = [];
  for (const [, list = ""] of index.matchAll(/export\s*\{([^}]*)\}\s*from/g)) {
    for (const item of list.split(",").map((part) => part.trim())) {
      if (item !== "" && !item.startsWith("type ")) {
        found.push(item.split(/\s+as\s+/).at(-1) ?? item);
      }
    }
  }
  return found;
}

function row(cells: ReadonlyArray<string | number>, widths: Array<number>) {
  return cells
    .map((cell, index) =>
      index === 0
        ? String(cell).padEnd(widths[index] ?? 0)
        : String(cell).padStart(widths[index] ?? 0),
    )
    .join("  ");
}

/** A budget a little above a measurement: 2 percent and 0.2 KiB. */
const headroom = (bytes: number) =>
  Math.ceil(((bytes / 1024) * 1.02 + 0.2) * 10) / 10;

/** Rewrites budgets.ts for the scenarios measured, keeping the others. */
function writeBudgets(sizes: Map<string, Size>) {
  const file = join(here, "budgets.ts");
  const source = readFileSync(file, "utf8");
  const head = source.slice(0, source.indexOf("export const budgets"));
  const next = new Map(budgetOf);
  for (const [name, size] of sizes) {
    next.set(name, {
      js: headroom(size.jsGz),
      lazy: headroom(size.lazyGz),
      css: headroom(size.cssGz),
    });
  }
  const lines = [...next].map(
    ([name, budget]) =>
      `  ${JSON.stringify(name)}: { js: ${budget.js}, lazy: ${budget.lazy}, css: ${budget.css} },`,
  );
  writeFileSync(
    file,
    `${head}export const budgets = {\n${lines.join("\n")}\n} satisfies Record<string, Budget>;\n`,
  );
  execFileSync("pnpm", ["exec", "oxfmt", file], { cwd: repo });
}

async function main() {
  rmSync(work, { recursive: true, force: true });
  mkdirSync(join(app, "node_modules"), { recursive: true });
  const tarballs = from ?? join(work, "tarballs");
  if (from === undefined) {
    pack(tarballs);
  }
  unpack(tarballs);
  checkDependencies();
  cpSync(join(here, "scenarios"), join(app, "scenarios"), { recursive: true });
  cpSync(join(here, "consumer.config.ts"), join(app, "vite.config.ts"));
  const ui = manifest(join(app, "node_modules", "@dxnter", "ui"));
  const helper = ui.exports?.["./vite"] !== undefined;
  print(
    `@dxnter/ui ${ui.version} from ${from === undefined ? "the workspace" : basename(from)}, ` +
      (helper
        ? "built with @dxnter/ui/vite"
        : "built with its README's settings"),
  );

  // React alone has no StyleX classes, so what looks like one in it is not.
  const empty = await build("empty", helper);
  notClasses = new Set(empty.missing);
  empty.missing = [];

  if (flag("--exports")) {
    const base = await build("setup", helper);
    const jobs = packages.flatMap((name) =>
      runtimeExports(name).map((exported) => ({ name, exported })),
    );
    const results = await pool(jobs, async ({ name, exported }) => {
      const id = `export-${name}-${exported}`;
      writeFileSync(
        join(app, "scenarios", `${id}.tsx`),
        `import { ${exported} } from "@dxnter/${name}";\nimport { mount } from "./mount.tsx";\nmount(String(typeof ${exported}));\n`,
      );
      return { name, exported, size: await build(id, helper) };
    });
    results.sort((a, b) => b.size.jsGz - a.size.jsGz);
    const widths = [36, 8, 8, 8];
    print(row(["Export", "+JS gz", "+Lazy gz", "+CSS gz"], widths));
    for (const { name, exported, size } of results) {
      print(
        row(
          [
            `${name === "ui" ? "" : "charts/"}${exported}`,
            kib(size.jsGz - base.jsGz),
            kib(size.lazyGz - base.lazyGz),
            kib(size.cssGz - base.cssGz),
          ],
          widths,
        ),
      );
    }
    return;
  }

  // A scenario is a .tsx file at the top of scenarios/; the modules some of
  // them import live in folders beside them.
  const all = readdirSync(join(here, "scenarios"))
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => file.replace(/\.tsx$/, ""))
    .filter((name) => name !== "mount");
  const order = [...budgetOf.keys()];
  all.sort(
    (a, b) =>
      (order.includes(a) ? order.indexOf(a) : order.length) -
        (order.includes(b) ? order.indexOf(b) : order.length) ||
      a.localeCompare(b),
  );
  const unknown = named.filter((name) => !all.includes(name));
  if (unknown.length > 0) {
    throw new Error(`No scenario named ${unknown.join(", ")}`);
  }
  const chosen = named.length > 0 ? named : all;
  const results = await pool(chosen, async (name) => ({
    name,
    size: name === "empty" ? empty : await build(name, helper),
  }));
  const sizes = new Map(results.map(({ name, size }) => [name, size]));

  const problems: Array<string> = [];
  const widths = [16, 8, 8, 8, 8, 8, 10];
  print(
    row(
      ["Scenario", "JS", "JS gz", "Lazy gz", "CSS", "CSS gz", "Budget"],
      widths,
    ),
  );
  for (const [name, size] of sizes) {
    const budget: Budget | undefined = budgetOf.get(name);
    const over =
      budget === undefined
        ? []
        : [
            kib(size.jsGz) > budget.js
              ? `JS ${kib(size.jsGz)} > ${budget.js}`
              : "",
            kib(size.lazyGz) > budget.lazy
              ? `lazy JS ${kib(size.lazyGz)} > ${budget.lazy}`
              : "",
            kib(size.cssGz) > budget.css
              ? `CSS ${kib(size.cssGz)} > ${budget.css}`
              : "",
          ].filter(Boolean);
    if (over.length > 0) {
      problems.push(`${name}: over budget, ${over.join(", ")} KiB gzipped`);
    }
    if (size.missing.length > 0) {
      problems.push(
        `${name}: its CSS lacks ${size.missing.length} StyleX names its JS or CSS uses: ${size.missing.slice(0, 8).join(" ")}`,
      );
    }
    const twin = sameCss.get(name);
    const twinSize = twin === undefined ? undefined : sizes.get(twin);
    if (twinSize !== undefined && twinSize.cssText !== size.cssText) {
      problems.push(
        `${name}: its CSS differs from ${String(twin)}'s, which renders the same components (${kib(size.cssGz)} against ${kib(twinSize.cssGz)} KiB gzipped)`,
      );
    }
    print(
      row(
        [
          name,
          kib(size.js),
          kib(size.jsGz),
          kib(size.lazyGz),
          kib(size.css),
          kib(size.cssGz),
          budget === undefined ? "none" : over.length > 0 ? "over" : "ok",
        ],
        widths,
      ),
    );
  }

  if (flag("--update")) {
    writeBudgets(sizes);
    print("Wrote apps/bench/budgets.ts");
  }
  if (flag("--check")) {
    const unbudgeted = [...sizes.keys()].filter(
      (name) => budgetOf.get(name) === undefined,
    );
    if (unbudgeted.length > 0) {
      problems.push(
        `No budget for ${unbudgeted.join(", ")}; run pnpm bench --update`,
      );
    }
    if (problems.length > 0) {
      process.stderr.write(`\n${problems.join("\n")}\n`);
      process.exitCode = 1;
    }
  }
}

await main();
