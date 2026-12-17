// Checks what the built docs pages make the browser load before they run,
// after `pnpm build` in apps/docs:
//
//   node scripts/budget.ts
//
// For every prerendered page it reads the scripts the HTML modulepreloads,
// and fails when:
// - the scripts every page preloads, together, pass sharedBudget;
// - one page's scripts pass pageBudget;
// - the scripts every page preloads hold the icon catalog, Recharts or
//   Shiki, which belong only to the pages that draw them.
// Sizes are gzip, close to what the browser downloads. It exits 1 on any
// problem.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const root = resolve(import.meta.dirname, "../build/client");

// The budgets sit a little above what the site loads now, so that a change
// that adds to every page, or makes one page much heavier, is a choice.
/** The most the scripts all pages share may weigh, in gzip bytes. */
const sharedBudget = 250 * 1024;
/** The most one page's scripts may weigh, in gzip bytes. */
const pageBudget = 405 * 1024;

/** Code that must stay out of the scripts every page loads. */
const forbidden = [
  // The set is one module, so every icon some page draws is in the shared
  // scripts; the catalog's grouping of all of them must not be.
  {
    name: "the icon catalog",
    count: (code: string) => code.match(/Actions:\[/g)?.length ?? 0,
    limit: 0,
  },
  // Each icon is an object with these keys; the set holds 234.
  {
    name: "the whole icon set",
    count: (code: string) => code.match(/directional:/g)?.length ?? 0,
    limit: 200,
  },
  {
    name: "Recharts",
    count: (code: string) => code.match(/recharts-surface/g)?.length ?? 0,
    limit: 0,
  },
  {
    name: "Shiki",
    count: (code: string) =>
      code.match(/shiki|tokenizeWithTheme/g)?.length ?? 0,
    limit: 0,
  },
];

/** Every prerendered page's HTML, by its address. */
function listPages(directory = root): Array<string> {
  return readdirSync(directory).flatMap((name) => {
    const file = join(directory, name);
    if (statSync(file).isDirectory()) {
      return name === "assets" || name === "og" || name === "llms.mdx"
        ? []
        : listPages(file);
    }
    return name === "index.html" ? [file] : [];
  });
}

const sizes = new Map<string, number>();
function gzipSize(href: string): number {
  let size = sizes.get(href);
  if (size === undefined) {
    size = gzipSync(readFileSync(join(root, href))).length;
    sizes.set(href, size);
  }
  return size;
}

const kb = (bytes: number) => `${(bytes / 1024).toFixed(0)} KB`;

function main(): number {
  if (!existsSync(join(root, "index.html"))) {
    console.error(
      "No build at build/client. Run pnpm build in apps/docs first.",
    );
    return 1;
  }
  const pages = listPages().map((file) => {
    const html = readFileSync(file, "utf8");
    const hrefs = [
      ...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g),
    ].map((match) => match[1] ?? "");
    const page = `/${relative(root, file).replace(/\/?index\.html$/, "")}`;
    return { page, hrefs };
  });
  const problems: Array<string> = [];

  const shared = new Set(
    pages[0]?.hrefs.filter((href) =>
      pages.every(({ hrefs }) => hrefs.includes(href)),
    ),
  );
  const sharedSize = [...shared].reduce((sum, href) => sum + gzipSize(href), 0);
  if (sharedSize > sharedBudget) {
    problems.push(
      `The ${shared.size} scripts every page preloads weigh ${kb(sharedSize)}, over ${kb(sharedBudget)}.`,
    );
  }
  const sharedCode = [...shared]
    .map((href) => readFileSync(join(root, href), "utf8"))
    .join("\n");
  for (const { name, count, limit } of forbidden) {
    const found = count(sharedCode);
    if (found > limit) {
      problems.push(`The scripts every page preloads hold ${name}.`);
    }
  }

  let heaviest = { page: "", size: 0 };
  for (const { page, hrefs } of pages) {
    const size = hrefs.reduce((sum, href) => sum + gzipSize(href), 0);
    if (size > heaviest.size) {
      heaviest = { page, size };
    }
    if (size > pageBudget) {
      problems.push(
        `${page} preloads ${hrefs.length} scripts weighing ${kb(size)}, over ${kb(pageBudget)}.`,
      );
    }
  }

  for (const problem of problems) {
    console.log(`✗ ${problem}`);
  }
  console.log(
    `${pages.length} pages share ${shared.size} preloaded scripts of ${kb(sharedSize)} (budget ${kb(sharedBudget)}); ` +
      `the heaviest, ${heaviest.page}, preloads ${kb(heaviest.size)} (budget ${kb(pageBudget)}). Sizes are gzip.`,
  );
  return problems.length > 0 ? 1 : 0;
}

if (import.meta.main) {
  process.exitCode = main();
}
